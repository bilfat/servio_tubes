<?php

namespace App\Support;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class DevErrorLogger
{
    /** @var array<int, bool> */
    private static array $reported = [];

    public static function report(Throwable $e, string $serviceId, string $serviceName): void
    {
        try {
            $oid = spl_object_id($e);
            if (isset(self::$reported[$oid])) {
                return;
            }
            self::$reported[$oid] = true;

            // Skip routine validation / auth / 4xx client errors from backend exception logs
            if ($e instanceof ValidationException || $e instanceof AuthenticationException) {
                return;
            }

            $httpStatus = 500;
            $level = 'ERROR';
            if ($e instanceof HttpExceptionInterface) {
                $httpStatus = $e->getStatusCode();
                if ($httpStatus < 500) {
                    return;
                }
            }

            $request = app()->bound('request') ? request() : null;
            $method = $request ? strtoupper($request->method()) : null;
            $endpoint = $request ? '/' . ltrim($request->path(), '/') : null;
            $requestId = $request ? ($request->header('X-Request-ID') ?: $request->header('x-request-id')) : null;
            $correlationId = $request ? ($request->header('X-Correlation-ID') ?: $request->header('x-correlation-id')) : null;
            $pageRoute = $request ? $request->header('X-Client-Route') : null;
            $actorRole = $request ? ($request->header('X-Client-Role') ?: $request->header('X-Actor-Role')) : null;
            $actorId = $request ? $request->header('X-Actor-User-Id') : null;

            $rawFile = str_replace('\\', '/', $e->getFile());
            if (preg_match('#(?:^|/)((?:app|routes|config|database|bootstrap)/.+)$#', $rawFile, $m)) {
                $cleanFile = $m[1];
            } else {
                $cleanFile = basename($rawFile);
            }
            $fileLocation = $cleanFile . ':' . $e->getLine();

            $message = self::redact(mb_substr($e->getMessage() ?: get_class($e), 0, 1000));
            $stack = self::redact(mb_substr($e->getTraceAsString(), 0, 5000));
            $contextJson = json_encode([
                'exception' => get_class($e),
                'code' => $e->getCode(),
            ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

            DB::insert(
                'INSERT INTO dev_error_logs (event_uid, source, service_id, service_name, level, kind, http_status, error_code, request_id, correlation_id, method, endpoint, page_route, actor_id, actor_role, file_location, message, stack_trace, context_json, environment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    'be-' . Str::uuid()->toString(),
                    'BACKEND',
                    $serviceId,
                    $serviceName,
                    $level,
                    'EXCEPTION',
                    $httpStatus,
                    mb_substr(class_basename($e), 0, 100),
                    $requestId ? mb_substr($requestId, 0, 100) : null,
                    $correlationId ? mb_substr($correlationId, 0, 100) : null,
                    $method ? mb_substr($method, 0, 16) : null,
                    $endpoint ? mb_substr($endpoint, 0, 500) : null,
                    $pageRoute ? mb_substr($pageRoute, 0, 255) : null,
                    $actorId ? mb_substr($actorId, 0, 64) : null,
                    $actorRole ? mb_substr($actorRole, 0, 64) : null,
                    mb_substr($fileLocation, 0, 500),
                    $message,
                    $stack,
                    $contextJson ?: null,
                    mb_substr((string) config('app.env', 'production'), 0, 32),
                    now()->toDateTimeString(),
                ]
            );
        } catch (Throwable) {
            // Telemetry must never break service error handling or API responses.
        }
    }

    private static function redact(string $text): string
    {
        $text = preg_replace('/(Bearer\s+)[A-Za-z0-9._\-]+/i', '$1[REDACTED]', $text) ?? $text;
        $text = preg_replace('/("(?:password|token|secret|api_key|authorization)"\s*:\s*)"[^"]*"/i', '$1"[REDACTED]"', $text) ?? $text;
        return $text;
    }
}
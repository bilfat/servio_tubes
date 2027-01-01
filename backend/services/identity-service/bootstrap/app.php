<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use App\Support\ApiResponse;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function () {
            Route::group([], __DIR__.'/../routes/internal.php');
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prepend(\App\Http\Middleware\CorrelationTraceMiddleware::class);

        $middleware->alias([
            'identity.auth' => \App\Http\Middleware\AuthenticateIdentitySession::class,
            'identity.perm' => \App\Http\Middleware\RequirePermission::class,
            'identity.internal' => \App\Http\Middleware\RequireInternalServiceKey::class,
        ]);

        $middleware->statefulApi();

        $middleware->encryptCookies(except: [
            'servio_session',
            'servio_token',
            'servio_active_role',
            'servio_guest',
        ]);

        $middleware->validateCsrfTokens(except: [
            'internal/*',
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->report(function (\Throwable $e) {
            \App\Support\DevErrorLogger::report($e, 'identity', 'Identity');
        });

        $exceptions->shouldRenderJsonWhen(function ($request, \Throwable $e) {
            return $request->is('api/*') || $request->is('internal/*') || $request->expectsJson();
        });
        $exceptions->render(function (ValidationException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                return ApiResponse::error(
                    'IDENTITY_VALIDATION_FAILED',
                    'Validasi data formulir gagal.',
                    422,
                    $e->errors()
                );
            }
        });

        $exceptions->render(function (HttpException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                $code = match ($e->getStatusCode()) {
                    401 => 'IDENTITY_AUTH_UNAUTHENTICATED',
                    403 => 'IDENTITY_PERMISSION_DENIED',
                    404 => 'IDENTITY_RESOURCE_NOT_FOUND',
                    409 => 'IDENTITY_APPLICATION_VERSION_CONFLICT',
                    410 => 'IDENTITY_INVITATION_EXPIRED',
                    419 => 'IDENTITY_CSRF_TOKEN_MISMATCH',
                    423 => 'IDENTITY_OTP_LOCKED',
                    429 => 'IDENTITY_RATE_LIMITED',
                    default => 'IDENTITY_ERROR',
                };
                return ApiResponse::error(
                    $code,
                    $e->getMessage() ?: 'Terjadi kesalahan pada server.',
                    $e->getStatusCode()
                );
            }
        });

        $exceptions->render(function (\Throwable $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                \Illuminate\Support\Facades\Log::error('Unhandled Identity API exception: ' . $e->getMessage(), [
                    'exception' => get_class($e),
                    'url' => $request->path(),
                ]);

                $debug = config('app.debug', false);

                return ApiResponse::error(
                    'IDENTITY_INTERNAL_SERVER_ERROR',
                    $debug ? $e->getMessage() : 'Terjadi kesalahan internal pada layanan identitas.',
                    500,
                    $debug ? [
                        'exception' => get_class($e),
                        'file' => $e->getFile(),
                        'line' => $e->getLine(),
                    ] : null
                );
            }
        });
    })->create();

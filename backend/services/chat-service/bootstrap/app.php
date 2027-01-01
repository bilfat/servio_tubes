<?php

use App\Support\ApiResponse;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: [
            'servio_session',
            'servio_token',
        ]);
        $middleware->alias([
            'chat.auth' => \App\Http\Middleware\AuthenticateChatActor::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->report(function (\Throwable $e) {
            \App\Support\DevErrorLogger::report($e, 'chat', 'Chat');
        });

        $exceptions->shouldRenderJsonWhen(function ($request, \Throwable $e) {
            return $request->is('api/*') || $request->is('internal/*') || $request->expectsJson();
        });

        $exceptions->render(function (ValidationException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                return ApiResponse::error(
                    'CHAT_VALIDATION_FAILED',
                    'Validasi data obrolan gagal.',
                    422,
                    null,
                    $e->errors()
                );
            }
        });

        $exceptions->render(function (HttpException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                $code = match ($e->getStatusCode()) {
                    401 => 'CHAT_UNAUTHENTICATED',
                    403 => 'CHAT_FORBIDDEN',
                    404 => 'CHAT_RESOURCE_NOT_FOUND',
                    405 => 'CHAT_METHOD_NOT_ALLOWED',
                    422 => 'CHAT_VALIDATION_FAILED',
                    429 => 'CHAT_RATE_LIMITED',
                    default => 'CHAT_HTTP_ERROR',
                };

                return ApiResponse::error(
                    $code,
                    $e->getMessage() ?: 'Terjadi kesalahan pada layanan chat.',
                    $e->getStatusCode()
                );
            }
        });

        $exceptions->render(function (\Throwable $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                \Illuminate\Support\Facades\Log::error('Unhandled Chat API exception: ' . $e->getMessage(), [
                    'exception' => get_class($e),
                    'url' => $request->path(),
                    'method' => $request->method(),
                ]);

                $debug = config('app.debug', false);

                return ApiResponse::error(
                    'CHAT_INTERNAL_SERVER_ERROR',
                    $debug ? $e->getMessage() : 'Terjadi kesalahan internal pada layanan obrolan.',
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

<?php

use App\Support\ApiResponse;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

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
        $middleware->encryptCookies(except: [
            'servio_session',
            'servio_token',
        ]);

        $middleware->alias([
            'notification.auth' => \App\Http\Middleware\AuthenticateNotificationActor::class,
            'notification.internal' => \App\Http\Middleware\RequireInternalServiceKey::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->report(function (\Throwable $e) {
            \App\Support\DevErrorLogger::report($e, 'notification', 'Notifikasi');
        });

        $exceptions->shouldRenderJsonWhen(function ($request, \Throwable $e) {
            return $request->is('api/*') || $request->is('internal/*') || $request->expectsJson();
        });
        $exceptions->render(function (ValidationException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                return ApiResponse::error(
                    'NOTIFICATION_VALIDATION_FAILED',
                    'Validasi data notifikasi gagal.',
                    422,
                    null,
                    $e->errors()
                );
            }
        });

        $exceptions->render(function (HttpException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                $code = match ($e->getStatusCode()) {
                    401 => 'NOTIFICATION_UNAUTHENTICATED',
                    403 => 'NOTIFICATION_FORBIDDEN',
                    404 => 'NOTIFICATION_NOT_FOUND',
                    409 => 'NOTIFICATION_CONFLICT',
                    422 => 'NOTIFICATION_UNPROCESSABLE',
                    429 => 'NOTIFICATION_TOO_MANY_REQUESTS',
                    default => 'NOTIFICATION_HTTP_ERROR',
                };

                return ApiResponse::error(
                    $code,
                    $e->getMessage() ?: 'Terjadi kesalahan pada layanan notifikasi.',
                    $e->getStatusCode()
                );
            }
        });

        $exceptions->render(function (\Throwable $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                \Illuminate\Support\Facades\Log::error('Unhandled Notification API exception: ' . $e->getMessage(), [
                    'exception' => get_class($e),
                    'url' => $request->path(),
                ]);

                $debug = config('app.debug', false);

                return ApiResponse::error(
                    'NOTIFICATION_INTERNAL_SERVER_ERROR',
                    $debug ? $e->getMessage() : 'Terjadi kesalahan internal pada layanan notifikasi.',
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

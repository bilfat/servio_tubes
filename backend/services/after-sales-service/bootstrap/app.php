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
        $middleware->prepend(\App\Http\Middleware\CorrelationTraceMiddleware::class);

        $middleware->alias([
            'after_sales.auth' => \App\Http\Middleware\AuthenticateAfterSalesActor::class,
            'after_sales.role' => \App\Http\Middleware\RequireAfterSalesRole::class,
            'after_sales.internal' => \App\Http\Middleware\RequireInternalServiceKey::class,
            'after_sales.idempotency' => \App\Http\Middleware\HandleAfterSalesIdempotency::class,
        ]);

        $middleware->encryptCookies(except: [
            'servio_session',
            'servio_token',
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->report(function (\Throwable $e) {
            \App\Support\DevErrorLogger::report($e, 'after-sales', 'Purnajual');
        });

        $exceptions->shouldRenderJsonWhen(function ($request, \Throwable $e) {
            return $request->is('api/*') || $request->is('internal/*') || $request->expectsJson();
        });

        $exceptions->render(function (ValidationException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                return ApiResponse::error(
                    'AFTER_SALES_VALIDATION_FAILED',
                    'Validasi data after-sales gagal.',
                    422,
                    null,
                    $e->errors()
                );
            }
        });

        $exceptions->render(function (HttpException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                $code = match ($e->getStatusCode()) {
                    401 => 'AFTER_SALES_UNAUTHENTICATED',
                    403 => 'AFTER_SALES_FORBIDDEN',
                    404 => 'AFTER_SALES_NOT_FOUND',
                    409 => 'AFTER_SALES_CONFLICT',
                    422 => 'AFTER_SALES_UNPROCESSABLE',
                    429 => 'AFTER_SALES_TOO_MANY_REQUESTS',
                    default => 'AFTER_SALES_HTTP_ERROR',
                };

                return ApiResponse::error(
                    $code,
                    $e->getMessage() ?: 'Terjadi kesalahan pada permintaan.',
                    $e->getStatusCode()
                );
            }
        });

        $exceptions->render(function (\Throwable $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                \Illuminate\Support\Facades\Log::error('Unhandled After-Sales API exception: ' . $e->getMessage(), [
                    'exception' => get_class($e),
                    'url' => $request->path(),
                    'method' => $request->method(),
                ]);

                $debug = config('app.debug', false);

                return ApiResponse::error(
                    'AFTER_SALES_INTERNAL_SERVER_ERROR',
                    $debug ? $e->getMessage() : 'Terjadi kesalahan internal pada layanan purnajual.',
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


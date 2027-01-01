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
            'category.auth' => \App\Http\Middleware\AuthenticateCategoryActor::class,
            'category.perm' => \App\Http\Middleware\RequireCategoryPermission::class,
            'category.internal' => \App\Http\Middleware\RequireInternalServiceKey::class,
            'category.idempotency' => \App\Http\Middleware\HandleIdempotency::class,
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
            'api/*',
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->report(function (\Throwable $e) {
            \App\Support\DevErrorLogger::report($e, 'category', 'Kategori');
        });

        $exceptions->shouldRenderJsonWhen(function ($request, \Throwable $e) {
            return $request->is('api/*') || $request->is('internal/*') || $request->expectsJson();
        });
        $exceptions->render(function (ValidationException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                return ApiResponse::error(
                    'CATEGORY_VALIDATION_FAILED',
                    'Validasi data formulir gagal.',
                    422,
                    $e->errors()
                );
            }
        });

        $exceptions->render(function (HttpException $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                $code = match ($e->getStatusCode()) {
                    401 => 'CATEGORY_UNAUTHENTICATED',
                    403 => 'CATEGORY_PERMISSION_DENIED',
                    404 => 'CATEGORY_NOT_FOUND',
                    409 => 'CATEGORY_VERSION_CONFLICT',
                    422 => 'CATEGORY_VALIDATION_FAILED',
                    428 => 'CATEGORY_PRECONDITION_REQUIRED',
                    429 => 'CATEGORY_RATE_LIMITED',
                    503 => 'CATEGORY_REFERENCE_VERIFICATION_UNAVAILABLE',
                    default => 'CATEGORY_ERROR',
                };

                return ApiResponse::error(
                    $code,
                    $e->getMessage() ?: 'Terjadi kesalahan pada layanan kategori.',
                    $e->getStatusCode()
                );
            }
        });

        $exceptions->render(function (\Throwable $e, $request) {
            if ($request->is('api/*') || $request->is('internal/*') || $request->expectsJson()) {
                \Illuminate\Support\Facades\Log::error('Unhandled Category API exception: ' . $e->getMessage(), [
                    'exception' => get_class($e),
                    'url' => $request->path(),
                ]);

                $debug = config('app.debug', false);

                return ApiResponse::error(
                    'CATEGORY_INTERNAL_SERVER_ERROR',
                    $debug ? $e->getMessage() : 'Terjadi kesalahan internal pada layanan kategori.',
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

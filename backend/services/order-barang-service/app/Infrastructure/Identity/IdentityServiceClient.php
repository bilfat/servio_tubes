<?php

declare(strict_types=1);

namespace App\Infrastructure\Identity;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class IdentityServiceClient
{
    private string $baseUrl;
    private ?string $internalKey;
    private int $timeoutMs;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) (config('order.services.identity.base_url') ?: config('services.identity.base_url', 'http://127.0.0.1:8001')), '/');
        $this->internalKey = config('order.services.identity.internal_key') ?: config('order.internal_service_key') ?: config('services.identity.internal_key');
        $this->timeoutMs = (int) (config('order.services.identity.timeout_ms') ?: config('services.identity.timeout_ms', 8000));
    }

    /**
     * Introspect a session/bearer token against Identity Service (:8001).
     */
    public function introspectSession(string $sessionReference): ?array
    {
        if (empty($this->internalKey)) {
            Log::error('IdentityServiceClient: internal_key is not configured for introspectSession.');
            return null;
        }

        $cacheStore = app()->runningUnitTests() ? null : 'file';
        $cacheKey = 'ob_introspect_' . hash('sha256', $sessionReference);
        try {
            $cached = \Illuminate\Support\Facades\Cache::store($cacheStore)->get($cacheKey);
            if (is_array($cached) && !empty($cached['active'])) {
                return $cached;
            }
        } catch (Throwable) {
            // ignore cache read failures
        }

        $maxAttempts = 2;
        for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
            try {
                $response = Http::withHeaders([
                    'X-Internal-Service-Key' => (string) $this->internalKey,
                    'Accept' => 'application/json',
                ])
                    ->timeout(max(0.5, $this->timeoutMs / 1000))
                    ->post("{$this->baseUrl}/internal/v1/auth/sessions/introspect", [
                        'session_reference' => $sessionReference,
                    ]);

                if ($response->successful()) {
                    $data = $response->json('data');
                    if (is_array($data) && !empty($data['active'])) {
                        try {
                            \Illuminate\Support\Facades\Cache::store($cacheStore)->put($cacheKey, $data, 20);
                        } catch (Throwable) {
                            // ignore cache write failures
                        }
                        return $data;
                    }
                    return null;
                }

                if ($response->status() < 500) {
                    return null;
                }
            } catch (Throwable $e) {
                Log::warning("IdentityServiceClient: introspectSession attempt {$attempt} failed: {$e->getMessage()}");
            }

            if ($attempt < $maxAttempts) {
                usleep(100_000);
            }
        }

        return null;
    }
}

<?php

declare(strict_types=1);

namespace App\Infrastructure\Identity;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * HTTP client for introspecting Bearer/cookie session tokens against Identity Service (:8001).
 */
class IdentityServiceClient
{
    private string $baseUrl;
    private ?string $internalKey;
    private float $timeoutMs;

    public function __construct()
    {
        $this->baseUrl = rtrim(
            (string) (config('notification.services.identity.base_url') ?: config('services.identity.base_url', 'http://127.0.0.1:8001')),
            '/'
        );
        $this->internalKey = config('notification.services.identity.internal_key')
            ?: config('notification.internal_service_key')
            ?: config('services.identity.internal_key');
        $this->timeoutMs = (float) (config('notification.services.identity.timeout_ms') ?: config('services.identity.timeout_ms', 8000));
    }

    /**
     * Introspect a Bearer token or session reference against Identity Service (:8001).
     */
    public function introspectSession(string $sessionReference): ?array
    {
        if (empty($this->internalKey)) {
            Log::error('IdentityServiceClient: internal_key is not configured for introspectSession.');
            return null;
        }

        $cacheKey = 'notif_introspect_' . hash('sha256', $sessionReference);
        try {
            $cached = \Illuminate\Support\Facades\Cache::store('file')->get($cacheKey);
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
                    ->timeout(max(0.2, $this->timeoutMs / 1000))
                    ->post("{$this->baseUrl}/internal/v1/auth/sessions/introspect", [
                        'session_reference' => $sessionReference,
                    ]);

                if ($response->successful()) {
                    $data = $response->json('data');
                    if (is_array($data) && !empty($data['active'])) {
                        try {
                            \Illuminate\Support\Facades\Cache::store('file')->put($cacheKey, $data, 20);
                        } catch (Throwable) {
                            // ignore cache write failures
                        }
                        return $data;
                    }
                    // Session explicitly inactive; do not retry.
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

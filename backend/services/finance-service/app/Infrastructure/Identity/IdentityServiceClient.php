<?php

namespace App\Infrastructure\Identity;

use Closure;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class IdentityServiceClient
{
    protected string $baseUrl;
    protected ?string $internalKey;
    protected float $timeout;

    /**
     * Optional fake callback for testing without live network
     */
    protected static ?Closure $fakeHandler = null;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('services.identity.base_url', env('IDENTITY_INTERNAL_BASE_URL', 'http://127.0.0.1:8001')), '/');
        $this->internalKey = config('services.identity.internal_key', env('SERVICE_INTERNAL_SERVICE_KEY'));
        $this->timeout = (float) config('services.identity.timeout_ms', env('SERVICE_IDENTITY_TIMEOUT_MS', 8000)) / 1000.0;
    }

    public static function fake(?Closure $callback = null): void
    {
        static::$fakeHandler = $callback ?: function (string $action, array $params) {
            if ($action === 'evaluateAuthorization') {
                return [
                    'allow' => true,
                    'reason_code' => 'POLICY_ALLOW',
                    'authz_version' => 1,
                ];
            }
            if ($action === 'introspectSession') {
                return [
                    'active' => true,
                    'user_id' => $params['session_reference'] ?? 'test-provider-user',
                    'role_code' => 'SERVICE_PROVIDER',
                    'organization_id' => '0d6928ad-1c31-4380-98f8-98355100336a',
                    'role_assignment_id' => 'role-assign-1',
                    'authz_version' => 1,
                ];
            }
            if ($action === 'getOrganizationStatus') {
                return [
                    'organization_id' => $params['organization_id'] ?? '0d6928ad-1c31-4380-98f8-98355100336a',
                    'type' => 'PROVIDER',
                    'status' => 'ACTIVE',
                    'authorization_version' => 1,
                ];
            }
            if ($action === 'getOrganizationPublicProfile') {
                return [
                    'organization_id' => $params['organization_id'] ?? '0d6928ad-1c31-4380-98f8-98355100336a',
                    'type' => 'PROVIDER',
                    'display_name' => 'Bintang Teknik Mandiri',
                    'office_city' => 'Jakarta Barat',
                    'logo_url' => null,
                    'public_description' => null,
                    'status' => 'ACTIVE',
                    'profile_version' => 1,
                ];
            }
            return null;
        };
    }

    public static function resetFake(): void
    {
        static::$fakeHandler = null;
    }

    public function introspectSession(string $sessionReference, array $requestContext = []): ?array
    {
        if (static::$fakeHandler !== null) {
            return (static::$fakeHandler)('introspectSession', [
                'session_reference' => $sessionReference,
                'request_context' => $requestContext,
            ]);
        }

        $cacheKey = 'fin_introspect_' . hash('sha256', $sessionReference);
        try {
            $cached = \Illuminate\Support\Facades\Cache::store('file')->get($cacheKey);
            if (is_array($cached) && !empty($cached['active'])) {
                return $cached;
            }
        } catch (\Throwable) {
            // ignore cache read failures
        }

        $maxAttempts = 2;
        for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
            try {
                $response = Http::timeout(max(0.5, $this->timeout))
                    ->withHeaders([
                        'X-Internal-Service-Key' => (string) $this->internalKey,
                        'Authorization' => 'Bearer ' . $this->internalKey,
                        'X-Request-ID' => request()->header('X-Request-ID', (string) \Illuminate\Support\Str::uuid()),
                    ])
                    ->post("{$this->baseUrl}/internal/v1/auth/sessions/introspect", [
                        'session_reference' => $sessionReference,
                        'request_context' => $requestContext,
                    ]);

                if ($response->successful()) {
                    $data = $response->json('data');
                    if (is_array($data) && !empty($data['active'])) {
                        try {
                            \Illuminate\Support\Facades\Cache::store('file')->put($cacheKey, $data, 20);
                        } catch (\Throwable) {
                            // ignore cache write failures
                        }
                        return $data;
                    }
                    // Session explicitly inactive; do not retry.
                    return $data;
                }

                if ($response->status() < 500) {
                    return null;
                }
            } catch (\Throwable $e) {
                Log::warning("Identity session introspection attempt {$attempt} failed: " . $e->getMessage());
            }

            if ($attempt < $maxAttempts) {
                usleep(100_000);
            }
        }

        return null;
    }

    public function evaluateAuthorization(
        string $actorUserId,
        string $roleAssignmentId,
        ?string $organizationId,
        string $permission,
        array $resourceOwnerContext = []
    ): array {
        if (static::$fakeHandler !== null) {
            $fakeRes = (static::$fakeHandler)('evaluateAuthorization', [
                'actor_user_id' => $actorUserId,
                'active_role_assignment_id' => $roleAssignmentId,
                'organization_id' => $organizationId,
                'permission' => $permission,
                'resource_owner_context' => $resourceOwnerContext,
            ]);

            if ($fakeRes !== null) {
                return $fakeRes;
            }
        }

        try {
            $response = Http::timeout($this->timeout)
                ->withHeaders([
                    'X-Internal-Service-Key' => (string) $this->internalKey,
                    'Authorization' => 'Bearer ' . $this->internalKey,
                    'X-Request-ID' => request()->header('X-Request-ID', (string) \Illuminate\Support\Str::uuid()),
                ])
                ->post("{$this->baseUrl}/internal/v1/authorization/evaluate", [
                    'actor_user_id' => $actorUserId,
                    'active_role_assignment_id' => $roleAssignmentId,
                    'organization_id' => $organizationId,
                    'permission' => $permission,
                    'resource_owner_context' => $resourceOwnerContext,
                ]);

            if ($response->successful()) {
                return $response->json('data', [
                    'allow' => false,
                    'reason_code' => 'RESPONSE_ERROR',
                    'authz_version' => 1,
                ]);
            }

            return [
                'allow' => false,
                'reason_code' => 'HTTP_' . $response->status(),
                'authz_version' => 1,
            ];
        } catch (\Throwable $e) {
            Log::warning('Identity evaluateAuthorization failed: ' . $e->getMessage());
            return [
                'allow' => false,
                'reason_code' => 'SERVICE_UNAVAILABLE',
                'authz_version' => 1,
            ];
        }
    }

    public function getOrganizationStatus(string $organizationId): ?array
    {
        if (static::$fakeHandler !== null) {
            return (static::$fakeHandler)('getOrganizationStatus', ['organization_id' => $organizationId]);
        }

        try {
            $response = Http::timeout($this->timeout)
                ->withHeaders([
                    'X-Internal-Service-Key' => (string) $this->internalKey,
                    'Authorization' => 'Bearer ' . $this->internalKey,
                ])
                ->get("{$this->baseUrl}/internal/v1/organizations/{$organizationId}/status");

            if ($response->successful()) {
                return $response->json('data');
            }

            return null;
        } catch (\Throwable $e) {
            Log::warning('Identity getOrganizationStatus failed: ' . $e->getMessage());
            return null;
        }
    }

    public function getOrganizationPublicProfile(string $organizationId): ?array
    {
        if (static::$fakeHandler !== null) {
            return (static::$fakeHandler)('getOrganizationPublicProfile', ['organization_id' => $organizationId]);
        }

        try {
            $response = Http::timeout($this->timeout)
                ->withHeaders([
                    'X-Internal-Service-Key' => (string) $this->internalKey,
                    'Authorization' => 'Bearer ' . $this->internalKey,
                ])
                ->get("{$this->baseUrl}/internal/v1/organizations/{$organizationId}/public-profile");

            if ($response->successful()) {
                return $response->json('data');
            }

            return null;
        } catch (\Throwable $e) {
            Log::warning('Identity getOrganizationPublicProfile failed: ' . $e->getMessage());
            return null;
        }
    }

    public function requestStepUpOtp(string $userId, string $purpose = 'WITHDRAWAL_STEP_UP'): ?array
    {
        if (static::$fakeHandler !== null) {
            return (static::$fakeHandler)('requestStepUpOtp', ['user_id' => $userId, 'purpose' => $purpose]);
        }

        try {
            $response = Http::timeout($this->timeout)
                ->withHeaders([
                    'X-Internal-Service-Key' => (string) $this->internalKey,
                    'Authorization' => 'Bearer ' . $this->internalKey,
                    'Accept' => 'application/json',
                ])
                ->post("{$this->baseUrl}/internal/v1/step-up/otp/request", [
                    'user_id' => $userId,
                    'purpose' => $purpose,
                ]);

            if ($response->successful()) {
                return $response->json('data');
            }

            Log::warning('Identity requestStepUpOtp rejected', ['status' => $response->status(), 'user_id' => $userId]);
            return null;
        } catch (\Throwable $e) {
            Log::error('Identity requestStepUpOtp failed: ' . $e->getMessage());
            return null;
        }
    }

    public function verifyStepUpOtp(string $userId, string $challengeId, string $otp): array
    {
        if (static::$fakeHandler !== null) {
            $res = (static::$fakeHandler)('verifyStepUpOtp', [
                'user_id' => $userId,
                'challenge_id' => $challengeId,
                'otp' => $otp,
            ]);
            return is_array($res) ? $res : ['success' => false, 'status' => 422, 'message' => 'Kode OTP tidak valid.'];
        }

        try {
            $response = Http::timeout($this->timeout)
                ->withHeaders([
                    'X-Internal-Service-Key' => (string) $this->internalKey,
                    'Authorization' => 'Bearer ' . $this->internalKey,
                    'Accept' => 'application/json',
                ])
                ->post("{$this->baseUrl}/internal/v1/step-up/otp/verify", [
                    'user_id' => $userId,
                    'challenge_id' => $challengeId,
                    'otp' => $otp,
                ]);

            if ($response->successful() && ($response->json('data.verified') === true)) {
                return [
                    'success' => true,
                    'status' => 200,
                    'data' => $response->json('data'),
                ];
            }

            return [
                'success' => false,
                'status' => $response->status(),
                'code' => (string) ($response->json('error.code') ?? 'IDENTITY_OTP_INVALID'),
                'message' => (string) ($response->json('error.message') ?? $response->json('message') ?? 'Kode OTP tidak valid.'),
            ];
        } catch (\Throwable $e) {
            Log::error('Identity verifyStepUpOtp failed: ' . $e->getMessage());
            return [
                'success' => false,
                'status' => 503,
                'code' => 'IDENTITY_UNAVAILABLE',
                'message' => 'Layanan verifikasi keamanan sedang tidak dapat dihubungi. Silakan coba lagi.',
            ];
        }
    }
}

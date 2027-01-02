<?php

declare(strict_types=1);

namespace App\Infrastructure\Identity;

use App\Contracts\IdentityServiceClientInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class IdentityServiceClient implements IdentityServiceClientInterface
{
    private string $baseUrl;
    private ?string $internalKey;
    private int $timeoutMs;

    /** @var array<string, ?string> */
    private array $ownerUserCache = [];

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('order_jasa.services.identity.base_url', 'http://127.0.0.1:8001'), '/');
        $this->internalKey = config('order_jasa.services.identity.internal_key');
        $this->timeoutMs = (int) config('order_jasa.services.identity.timeout_ms', 10000);
    }

    /**
     * Verify worker eligibility and active membership in provider organization.
     * Strictly fail-closed.
     */
    public function verifyWorkerEligibility(string $workerId, string $providerOrgId): array
    {
        try {
            $response = Http::withHeaders([
                'X-Internal-Service-Key' => (string) $this->internalKey,
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
            ])
            ->timeout($this->timeoutMs / 1000)
            ->get("{$this->baseUrl}/internal/v1/users/{$workerId}/access-context");
        } catch (\Throwable $e) {
            Log::error("IdentityServiceClient: Error connecting to Identity 01 for worker {$workerId}: {$e->getMessage()}");
            throw new HttpException(503, "Layanan identitas (Modul 01) tidak dapat dihubungi: {$e->getMessage()}");
        }

        if (!$response->successful()) {
            Log::warning("IdentityServiceClient: Worker access context returned HTTP {$response->status()}");
            return [
                'is_active' => false,
                'is_member' => false,
                'availability_status' => 'UNAVAILABLE',
                'availability' => 'UNAVAILABLE',
                'owner_user_id' => null,
                'capabilities' => [],
                'snapshot' => [
                    'worker_id' => $workerId,
                    'user_status' => 'INACTIVE',
                ],
            ];
        }

        $data = $response->json()['data'] ?? [];
        $userStatus = $data['status'] ?? 'INACTIVE';
        $isActive = ($userStatus === 'ACTIVE');

        $memberships = (array) ($data['memberships'] ?? []);
        $isMember = false;
        $availabilityStatus = 'UNAVAILABLE'; // fail-closed if not an active member
        $ownerUserId = null;
        foreach ($memberships as $m) {
            if (($m['organization_id'] ?? '') === $providerOrgId && ($m['status'] ?? '') === 'ACTIVE') {
                $isMember = true;
                $availabilityStatus = strtoupper((string) ($m['availability_status'] ?? 'AVAILABLE'));
                $ownerUserId = !empty($m['owner_user_id']) ? (string) $m['owner_user_id'] : null;
                if ($ownerUserId !== null) {
                    $this->ownerUserCache[$providerOrgId] = $ownerUserId;
                }
                break;
            }
        }

        return [
            'is_active' => $isActive,
            'is_member' => $isMember,
            'availability_status' => $availabilityStatus,
            'availability' => $availabilityStatus,
            'owner_user_id' => $ownerUserId,
            'capabilities' => ['REPAIR_AC', 'GENERAL_MAINTENANCE'],
            'snapshot' => [
                'worker_id' => $workerId,
                'user_status' => $userStatus,
            ],
        ];
    }

    /**
     * Best-effort lookup of organization owner user ID from Identity Service (:8001).
     */
    public function getOrganizationOwnerUserId(string $providerOrgId): ?string
    {
        $providerOrgId = trim($providerOrgId);
        if ($providerOrgId === '') {
            return null;
        }

        if (array_key_exists($providerOrgId, $this->ownerUserCache)) {
            return $this->ownerUserCache[$providerOrgId];
        }

        try {
            $ownerId = \App\Support\UnifiedTables::table('identity', 'memberships')
                ->where('organization_id', $providerOrgId)
                ->where('kind', 'OWNER')
                ->where('status', 'ACTIVE')
                ->value('user_id');

            if (is_string($ownerId) && trim($ownerId) !== '') {
                $this->ownerUserCache[$providerOrgId] = trim($ownerId);
                return $this->ownerUserCache[$providerOrgId];
            }
        } catch (\Throwable) {
            // The isolated service test schema may omit identity tables; fall back to HTTP.
        }

        try {
            $response = Http::withHeaders([
                'X-Internal-Service-Key' => (string) $this->internalKey,
                'Accept' => 'application/json',
            ])
            ->timeout(min(2.0, max(0.5, $this->timeoutMs / 1000)))
            ->get("{$this->baseUrl}/internal/v1/organizations/{$providerOrgId}/status");

            if ($response->successful()) {
                $ownerId = $response->json('data.owner_user_id');
                if (is_string($ownerId) && trim($ownerId) !== '') {
                    $this->ownerUserCache[$providerOrgId] = trim($ownerId);
                    return $this->ownerUserCache[$providerOrgId];
                }
            }
        } catch (\Throwable $e) {
            Log::debug("IdentityServiceClient: getOrganizationOwnerUserId HTTP lookup failed for {$providerOrgId}: {$e->getMessage()}");
        }

        $this->ownerUserCache[$providerOrgId] = null;
        return null;
    }

    /**
     * Get customer account standing.
     * Strictly fail-closed.
     */
    public function getCustomerContext(string $customerId): array
    {
        try {
            $response = Http::withHeaders([
                'X-Internal-Service-Key' => (string) $this->internalKey,
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
            ])
            ->timeout($this->timeoutMs / 1000)
            ->get("{$this->baseUrl}/internal/v1/users/{$customerId}/access-context");
        } catch (\Throwable $e) {
            Log::error("IdentityServiceClient: getCustomerContext error: {$e->getMessage()}");
            throw new HttpException(503, "Layanan identitas (Modul 01) tidak dapat dihubungi: {$e->getMessage()}");
        }

        if (!$response->successful()) {
            throw new HttpException($response->status() >= 500 ? 503 : 404, "Data pelanggan {$customerId} tidak ditemukan di modul identitas.");
        }

        $data = $response->json()['data'] ?? [];
        $status = $data['status'] ?? 'INACTIVE';

        return [
            'is_active' => ($status === 'ACTIVE'),
            'is_verified' => true,
        ];
    }

    /**
     * Get customer address snapshot from Identity Service.
     * Strictly fail-closed.
     */
    public function getCustomerAddress(string $customerId, string $addressId): array
    {
        try {
            $response = Http::withHeaders([
                'X-Internal-Service-Key' => (string) $this->internalKey,
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
            ])
            ->timeout($this->timeoutMs / 1000)
            ->get("{$this->baseUrl}/internal/v1/users/{$customerId}/addresses/{$addressId}");
        } catch (\Throwable $e) {
            Log::error("IdentityServiceClient: getCustomerAddress error: {$e->getMessage()}");
            throw new HttpException(503, "Layanan identitas (Modul 01) tidak dapat dihubungi saat memverifikasi alamat: {$e->getMessage()}");
        }

        if (!$response->successful()) {
            throw new HttpException($response->status() >= 500 ? 503 : 404, "Alamat pelanggan {$addressId} tidak ditemukan di modul identitas.");
        }

        $data = $response->json()['data'] ?? [];
        if (empty($data)) {
            throw new HttpException(404, "Alamat pelanggan {$addressId} kosong atau tidak valid.");
        }

        return $data;
    }

    /**
     * Introspect session token against Identity Service (:8001).
     */
    public function introspectSession(string $token): array
    {
        if (empty($this->internalKey)) {
            Log::error('IdentityServiceClient: internal_key is not configured for introspectSession.');
            return ['active' => false];
        }

        $cacheStore = app()->runningUnitTests() ? null : 'file';
        $cacheKey = 'oj_introspect_' . hash('sha256', $token);
        try {
            $cached = \Illuminate\Support\Facades\Cache::store($cacheStore)->get($cacheKey);
            if (is_array($cached) && !empty($cached['active'])) {
                return $cached;
            }
        } catch (\Throwable) {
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
                    'session_reference' => $token,
                ]);

                if ($response->successful()) {
                    $data = $response->json('data');
                    if (is_array($data) && !empty($data['active'])) {
                        try {
                            \Illuminate\Support\Facades\Cache::store($cacheStore)->put($cacheKey, $data, 20);
                        } catch (\Throwable) {
                            // ignore cache write failures
                        }
                        return $data;
                    }
                    return ['active' => false];
                }

                if ($response->status() < 500) {
                    return ['active' => false];
                }
            } catch (\Throwable $e) {
                Log::warning("IdentityServiceClient: introspectSession attempt {$attempt} failed: {$e->getMessage()}");
            }

            if ($attempt < $maxAttempts) {
                usleep(100_000);
            }
        }

        return ['active' => false];
    }
}


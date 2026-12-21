<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Membership;
use App\Support\ApiResponse;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WorkerNotificationDispatcher
{
    public function dispatchToProviderOwner(string $organizationId, string $eventType, string $title, string $summary, string $targetRoute, array $metadata, string $dedupKey): void
    {
        // Cari membership kind=OWNER status ACTIVE
        $ownerMembership = Membership::where('organization_id', $organizationId)
            ->where('kind', 'OWNER')
            ->where('status', 'ACTIVE')
            ->first();

        if (!$ownerMembership) {
            // Jika owner tidak ditemukan, log dan hentikan (best-effort, tidak throw)
            \Log::warning('WorkerNotificationDispatcher: owner membership not found for org_id ' . $organizationId);
            return;
        }

        $dedupKey = $dedupKey ?? "{$eventType}:{$ownerMembership->user_id}:" . now()->timestamp;

        $payload = [
            'recipient_user_id' => substr($ownerMembership->user_id, 0, 36),
            'recipient_role' => 'OWNER',
            'category' => 'OPERATIONAL',
            'event_type' => $eventType,
            'source_service' => 'identity-service',
            'dedup_key' => $dedupKey,
            'title' => $title,
            'summary' => $summary,
            'target_route' => $targetRoute,
            'metadata' => $metadata,
        ];

        // Post to notification service internal endpoint
        $baseUrl = config('services.notification.base_url', 'http://127.0.0.1:8010');
        $internalKey = config('services.notification.internal_key', '');

        try {
            $response = Http::withHeaders([
                'X-Internal-Service-Key' => $internalKey,
                'X-Source-Service' => 'identity-service',
                'Accept' => 'application/json',
            ])
                ->timeout(2)
                ->post("$baseUrl/internal/v1/notifications", $payload);

            if ($response->failed()) {
                \Log::warning('WorkerNotificationDispatcher: notification dispatch returned non-2xx', [
                    'status' => $response->status(),
                    'event_type' => $eventType,
                    'recipient_user_id' => $payload['recipient_user_id'],
                ]);
            }
        } catch (\Throwable $e) {
            \Log::warning('WorkerNotificationDispatcher: notification dispatch failed: ' . $e->getMessage(), [
                'event_type' => $eventType,
                'recipient_user_id' => $payload['recipient_user_id'] ?? 'unknown',
            ]);
        }
    }
}
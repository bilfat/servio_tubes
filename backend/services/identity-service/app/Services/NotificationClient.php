<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Membership;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Best-effort S2S dispatcher to notification-service (:8010).
 * Always executes post-commit and never throws or aborts primary flows.
 */
class NotificationClient
{
    public function dispatch(
        string $recipientUserId,
        string $recipientRole,
        string $category,
        string $eventType,
        string $title,
        string $summary,
        ?string $targetRoute = null,
        ?string $badgeLabel = null,
        array $metadata = [],
        ?string $dedupKey = null
    ): void {
        $recipientUserId = trim($recipientUserId);
        if ($recipientUserId === '') {
            return;
        }

        $cfg = config('services.notification', []);
        $baseUrl = rtrim((string) ($cfg['base_url'] ?? 'http://127.0.0.1:8010'), '/');
        $internalKey = (string) ($cfg['internal_key'] ?? '');
        $timeoutSeconds = max(0.5, ((int) ($cfg['timeout_ms'] ?? 2000)) / 1000);

        $resolvedDedupKey = $dedupKey ?: "{$eventType}:{$recipientUserId}:" . md5((string) json_encode($metadata));
        if (strlen($resolvedDedupKey) > 160) {
            $resolvedDedupKey = substr($resolvedDedupKey, 0, 160);
        }

        $payload = [
            'recipient_user_id' => substr($recipientUserId, 0, 36),
            'recipient_role' => $recipientRole,
            'category' => $category,
            'event_type' => $eventType,
            'source_service' => 'identity-service',
            'dedup_key' => $resolvedDedupKey,
            'title' => mb_substr($title, 0, 200),
            'summary' => $summary,
            'target_route' => $targetRoute,
            'badge_label' => $badgeLabel !== null ? mb_substr($badgeLabel, 0, 60) : null,
            'metadata' => $metadata,
        ];

        DB::afterCommit(function () use ($baseUrl, $internalKey, $timeoutSeconds, $payload): void {
            try {
                $response = Http::timeout($timeoutSeconds)
                    ->withHeaders([
                        'X-Internal-Service-Key' => $internalKey,
                        'X-Source-Service' => 'identity-service',
                        'Accept' => 'application/json',
                    ])
                    ->post("{$baseUrl}/internal/v1/notifications", $payload);

                if ($response->failed()) {
                    Log::warning('NotificationClient (01): notification dispatch returned non-2xx', [
                        'status' => $response->status(),
                        'event_type' => $payload['event_type'],
                        'recipient_user_id' => $payload['recipient_user_id'],
                    ]);
                }
            } catch (\Throwable $e) {
                Log::warning('NotificationClient (01): notification dispatch failed: ' . $e->getMessage(), [
                    'event_type' => $payload['event_type'],
                    'recipient_user_id' => $payload['recipient_user_id'],
                ]);
            }
        });
    }

    /**
     * Resolve active OWNER of an organization and dispatch notification best-effort.
     */
    public function dispatchToOrganizationOwner(
        string $organizationId,
        string $category,
        string $eventType,
        string $title,
        string $summary,
        ?string $targetRoute = null,
        ?string $badgeLabel = null,
        array $metadata = [],
        ?string $dedupKey = null
    ): void {
        $ownerUserId = Membership::where('organization_id', $organizationId)
            ->where('kind', 'OWNER')
            ->where('status', 'ACTIVE')
            ->value('user_id');

        if (!is_string($ownerUserId) || trim($ownerUserId) === '') {
            return;
        }

        $this->dispatch(
            recipientUserId: $ownerUserId,
            recipientRole: 'SERVICE_PROVIDER',
            category: $category,
            eventType: $eventType,
            title: $title,
            summary: $summary,
            targetRoute: $targetRoute,
            badgeLabel: $badgeLabel,
            metadata: $metadata,
            dedupKey: $dedupKey
        );
    }
}

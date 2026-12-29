<?php

declare(strict_types=1);

namespace App\Domain\Finance\Integration;

use App\Models\OutboxEvent;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class OutboxDispatcherService
{
    private string $orderBaseUrl;
    private string $orderJasaBaseUrl;
    private string $internalKey;
    private string $orderJasaInternalKey;
    private int $timeoutSeconds;

    public function __construct()
    {
        $this->orderBaseUrl = rtrim((string) config('finance.services.order.base_url', 'http://127.0.0.1:8005'), '/');
        $this->orderJasaBaseUrl = rtrim((string) config('finance.services.order_jasa.base_url', 'http://127.0.0.1:8007'), '/');
        $this->internalKey = (string) (config('finance.services.order.internal_key')
            ?: config('finance.internal_service_key', 'servio_local_internal_service_key_2026'));
        $this->orderJasaInternalKey = (string) (config('finance.services.order_jasa.internal_key')
            ?: $this->internalKey);

        $timeoutMs = max(
            (int) config('finance.services.order.timeout_ms', 10000),
            (int) config('finance.services.order_jasa.timeout_ms', 10000)
        );
        $this->timeoutSeconds = max(5, (int) ceil($timeoutMs / 1000));
    }

    /**
     * Trigger immediate dispatch for any pending, failed, or abandoned outbox events belonging to a payment intent.
     */
    public function dispatchForAggregate(string $aggregateId, int $limit = 10): int
    {
        OutboxEvent::where('aggregate_id', $aggregateId)
            ->whereIn('dispatch_status', ['PENDING', 'FAILED'])
            ->update([
                'next_attempt_at' => null,
            ]);

        OutboxEvent::where('aggregate_id', $aggregateId)
            ->whereIn('dispatch_status', ['FAILED', 'ABANDONED'])
            ->where('attempts', '>=', 10)
            ->update([
                'dispatch_status' => 'FAILED',
                'attempts' => 9,
                'next_attempt_at' => null,
            ]);

        return $this->dispatchPendingEvents($limit);
    }

    /**
     * Dispatch all pending outbox events to their respective destination services.
     */
    public function dispatchPendingEvents(int $limit = 50): int
    {
        $now = now();

        $events = OutboxEvent::where(function ($q) use ($now) {
                $q->where('dispatch_status', 'PENDING')
                  ->orWhere(function ($q2) use ($now) {
                      $q2->where('dispatch_status', 'FAILED')
                         ->where('attempts', '<', 10)
                         ->where(function ($q3) use ($now) {
                             $q3->whereNull('next_attempt_at')
                                ->orWhere('next_attempt_at', '<=', $now);
                         });
                  });
            })
            ->orderBy('created_at', 'asc')
            ->limit($limit)
            ->get();

        if ($events->isEmpty()) {
            return 0;
        }

        $dispatchedCount = 0;

        foreach ($events as $event) {
            $success = $this->dispatchEvent($event);
            if ($success) {
                $dispatchedCount++;
            }
        }

        return $dispatchedCount;
    }

    /**
     * Dispatch a single outbox event to its destination service.
     */
    public function dispatchEvent(OutboxEvent $event): bool
    {
        try {
            // Determine destination URL
            $url = null;
            if (str_starts_with($event->event_type, 'finance.payment.') || str_starts_with($event->event_type, 'finance.refund.')) {
                $payload = is_array($event->payload) ? $event->payload : (json_decode((string) $event->payload, true) ?? []);
                $checkoutGroupId = (string) ($payload['checkout_group_id'] ?? '');
                $merchantOrderId = (string) ($payload['merchant_order_id'] ?? '');
                $merchantOrderIds = (array) ($payload['merchant_order_ids'] ?? []);

                $isOrderJasa = str_starts_with($checkoutGroupId, 'CHK-JSA-')
                    || str_starts_with($checkoutGroupId, 'SO-')
                    || str_starts_with($checkoutGroupId, '#SO-')
                    || str_contains($checkoutGroupId, 'SO-')
                    || str_starts_with($merchantOrderId, 'SO-')
                    || str_starts_with($merchantOrderId, '#SO-');
                if (!$isOrderJasa) {
                    foreach ($merchantOrderIds as $mId) {
                        if (str_starts_with((string) $mId, 'SO-') || str_starts_with((string) $mId, '#SO-')) {
                            $isOrderJasa = true;
                            break;
                        }
                    }
                }

                if ($isOrderJasa) {
                    $url = "{$this->orderJasaBaseUrl}/internal/v1/order-jasa/finance-events";
                } else {
                    $url = "{$this->orderBaseUrl}/internal/v1/order-barang/finance-events";
                }
            }

            if (!$url) {
                Log::info("OutboxDispatcher: No destination route defined for event type '{$event->event_type}' (id: {$event->id})");
                $event->update([
                    'dispatch_status' => 'SKIPPED',
                    'published_at' => now(),
                ]);
                return true;
            }

            $envelope = [
                'event_id' => $event->event_id,
                'source_service' => 'FINANCE_06',
                'event_type' => $event->event_type,
                'payload' => $event->payload,
            ];

            $targetKey = !empty($isOrderJasa) ? $this->orderJasaInternalKey : $this->internalKey;

            $response = Http::withHeaders([
                'X-Internal-Service-Key' => $targetKey,
                'X-Source-Service' => 'FINANCE_06',
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
            ])
            ->timeout($this->timeoutSeconds)
            ->post($url, $envelope);

            if ($response->successful()) {
                $event->update([
                    'dispatch_status' => 'PUBLISHED',
                    'published_at' => now(),
                    'attempts' => $event->attempts + 1,
                ]);

                Log::info("OutboxDispatcher: Event {$event->event_type} ({$event->event_id}) successfully delivered to 05A Order Service.");
                return true;
            }

            $errMsg = "HTTP {$response->status()}: " . substr($response->body(), 0, 500);
            $this->recordFailure($event, $errMsg);
            return false;
        } catch (\Throwable $e) {
            $this->recordFailure($event, $e->getMessage());
            return false;
        }
    }

    private function recordFailure(OutboxEvent $event, string $error): void
    {
        $newAttempts = $event->attempts + 1;
        $backoffSeconds = min(3600, (int) (pow(2, min(8, $newAttempts)) * 5));

        $event->update([
            'dispatch_status' => $newAttempts >= 10 ? 'ABANDONED' : 'FAILED',
            'attempts' => $newAttempts,
            'next_attempt_at' => now()->addSeconds($backoffSeconds),
        ]);

        Log::warning("OutboxDispatcher: Failed delivering event {$event->event_type} ({$event->id}), attempt {$newAttempts}. Error: {$error}");
    }
}

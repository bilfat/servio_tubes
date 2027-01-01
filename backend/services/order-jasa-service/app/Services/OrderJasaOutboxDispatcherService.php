<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\IntegrationOutboxEvent;
use App\Models\ServicePaymentObligation;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class OrderJasaOutboxDispatcherService
{
    private string $financeBaseUrl;
    private ?string $internalKey;
    private int $timeoutSeconds;

    public function __construct()
    {
        $this->financeBaseUrl = rtrim((string) config('order_jasa.services.finance.base_url', 'http://127.0.0.1:8006'), '/');
        $this->internalKey = config('order_jasa.services.finance.internal_key');
        $this->timeoutSeconds = 10;
    }

    /**
     * Dispatch all pending outbox events to external destination services.
     */
    public function dispatchPendingEvents(int $limit = 50): int
    {
        $now = now();

        $events = IntegrationOutboxEvent::where(function ($q) use ($now) {
                $q->where('status', 'PENDING')
                  ->orWhere(function ($q2) use ($now) {
                      $q2->where('status', 'FAILED')
                         ->where('attempts', '<', 10)
                         ->where(function ($q3) use ($now) {
                             $q3->whereNull('next_retry_at')
                                ->orWhere('next_retry_at', '<=', $now);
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
            if ($this->dispatchEvent($event)) {
                $dispatchedCount++;
            }
        }

        return $dispatchedCount;
    }

    /**
     * Dispatch a single outbox event to its destination service.
     */
    public function dispatchEvent(IntegrationOutboxEvent $event): bool
    {
        try {
            if ($event->destination === 'finance-service') {
                return $this->dispatchToFinance($event);
            }

            // Unknown destination -> skip
            $event->forceFill([
                'status' => 'SKIPPED',
                'delivered_at' => now(),
                'updated_at' => now(),
            ])->save();

            return true;
        } catch (\Throwable $e) {
            $this->recordFailure($event, $e->getMessage());
            return false;
        }
    }

    private function dispatchToFinance(IntegrationOutboxEvent $event): bool
    {
        if ($event->event_type === 'order_jasa.cancellation_refund.v1') {
            $payload = (array) $event->payload_json;
            $orderId = (string) ($payload['order_id'] ?? $event->aggregate_id);
            $body = [
                'source_event_id' => (string) $event->event_id,
                'merchant_order_id' => (string) ($payload['merchant_order_id'] ?? "{$orderId}-diagnosis"),
                'checkout_group_id' => (string) ($payload['checkout_group_id'] ?? "CHK-JSA-{$orderId}-diagnosis"),
                'order_status' => 'CANCELLED',
                'cancelled_at' => (string) ($payload['cancelled_at'] ?? now()->toIso8601String()),
                'decision_source' => 'ORDER_JASA_SERVICE',
                'reason_code' => (string) ($payload['reason_code'] ?? 'CUSTOMER_REQUEST'),
            ];

            $response = Http::withHeaders([
                'X-Internal-Service-Key' => (string) $this->internalKey,
                'X-Source-Service' => '05B_ORDER_JASA_SERVICE',
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
            ])
            ->timeout($this->timeoutSeconds)
            ->post("{$this->financeBaseUrl}/internal/v1/finance/refunds/order-cancellations", $body);

            if ($response->successful()) {
                $event->forceFill([
                    'status' => 'DELIVERED',
                    'delivered_at' => now(),
                    'attempts' => $event->attempts + 1,
                    'updated_at' => now(),
                ])->save();

                Log::info("OrderJasaOutbox: Cancellation refund {$event->event_id} delivered to Finance 06.");
                return true;
            }

            $err = "HTTP {$response->status()}: " . substr($response->body(), 0, 500);
            $this->recordFailure($event, $err);
            return false;
        }

        $payload = (array) $event->payload_json;
        $orderId = (string) ($payload['order_id'] ?? $event->aggregate_id);
        $providerOrgId = (string) ($payload['provider_org_id'] ?? 'ORG-PROVIDER-01');
        $completedAt = (string) ($payload['completed_at'] ?? now()->toIso8601String());

        $purpose = in_array($event->event_type, ['order_jasa.diagnosis.completed.v1', 'order_jasa.diagnosis.release_immediate.v1'], true)
            ? 'DIAGNOSIS'
            : 'SERVICE_EXECUTION';
        $releaseImmediately = ($event->event_type === 'order_jasa.diagnosis.release_immediate.v1');
        $suffix = $purpose === 'DIAGNOSIS' ? 'diagnosis' : 'service_execution';

        // Resolve matching merchant_order_id for this obligation purpose
        $obligation = ServicePaymentObligation::where('order_id', $orderId)
            ->where('purpose', $purpose)
            ->first();
        $paidAttempt = $obligation?->attempts()->where('reported_status', 'PAID')->latest('attempt_no')->first();
        $merchantOrderId = ($paidAttempt && $paidAttempt->attempt_no > 1)
            ? "{$orderId}-{$suffix}-att{$paidAttempt->attempt_no}"
            : "{$orderId}-{$suffix}";

        $body = [
            'event_id' => $event->event_id,
            'event_type' => 'ORDER_COMPLETED',
            'merchant_order_id' => $merchantOrderId,
            'payload' => [
                'order_id' => $orderId,
                'provider_org_id' => $providerOrgId,
                'completed_at' => $completedAt,
                'order_version' => 1,
                'purpose' => $purpose,
                'release_immediately' => $releaseImmediately,
            ],
        ];

        $response = Http::withHeaders([
            'X-Internal-Service-Key' => (string) $this->internalKey,
            'X-Source-Service' => '05B_ORDER_JASA_SERVICE',
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
        ])
        ->timeout($this->timeoutSeconds)
        ->post("{$this->financeBaseUrl}/internal/v1/finance/order-events", $body);

        if ($response->successful()) {
            $event->forceFill([
                'status' => 'DELIVERED',
                'delivered_at' => now(),
                'attempts' => $event->attempts + 1,
                'updated_at' => now(),
            ])->save();

            Log::info("OrderJasaOutbox: Event {$event->event_id} delivered to Finance 06.");
            return true;
        }

        $err = "HTTP {$response->status()}: " . substr($response->body(), 0, 500);
        $this->recordFailure($event, $err);
        return false;
    }

    private function recordFailure(IntegrationOutboxEvent $event, string $error): void
    {
        $newAttempts = $event->attempts + 1;
        $backoffSeconds = min(3600, (int) (pow(2, min(8, $newAttempts)) * 5));

        $event->forceFill([
            'status' => $newAttempts >= 10 ? 'ABANDONED' : 'FAILED',
            'attempts' => $newAttempts,
            'next_retry_at' => now()->addSeconds($backoffSeconds),
            'updated_at' => now(),
        ])->save();

        Log::warning("OrderJasaOutbox: Event {$event->event_id} failed attempt {$newAttempts}: {$error}");
    }
}


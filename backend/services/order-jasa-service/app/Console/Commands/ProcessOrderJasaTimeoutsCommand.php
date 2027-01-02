<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\BookingActiveAssignment;
use App\Models\DiagnosisVersion;
use App\Models\OperationalIssue;
use App\Models\ServiceExecution;
use App\Models\ServiceOrder;
use App\Models\ServiceOrderEvent;
use App\Models\ServicePaymentObligation;
use App\Models\WorkerAssignmentAttempt;
use App\Services\CompletionAndSettlementService;
use App\Support\AuthenticatedActor;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProcessOrderJasaTimeoutsCommand extends Command
{
    protected $signature = 'order-jasa:process-timeouts';
    protected $description = 'Process SLA timeouts for Order Jasa (30m assignment, 30m consent, 6h payment, 72h auto-completion, 120h escrow hold)';

    public function handle(CompletionAndSettlementService $completionService): int
    {
        $this->info('Starting Order Jasa SLA timeout sweep...');
        $now = now();

        $systemActor = new AuthenticatedActor(
            id: 'SYSTEM_SCHEDULER',
            role: 'ADMIN_OPERATIONS',
            organizationId: null,
            organizationType: null,
            roleAssignmentId: null,
            authzVersion: 1,
            isGuest: false,
            organizationIsActive: true,
            membershipIsActive: true,
        );

        // 1. Worker Response SLA (30 Minutes)
        $expiredAssignments = WorkerAssignmentAttempt::where('status', 'ASSIGNED')
            ->where('response_due_at', '<=', $now)
            ->get();

        foreach ($expiredAssignments as $attempt) {
            DB::transaction(function () use ($attempt, $now) {
                $attempt->forceFill([
                    'status' => 'EXPIRED',
                    'expiry_reason' => 'RESPONSE_SLA_30MIN_EXCEEDED',
                    'updated_at' => $now,
                ])->save();

                // Delete from active assignments
                BookingActiveAssignment::where('booking_id', $attempt->booking_id)->delete();

                // Revert order status
                $order = ServiceOrder::find($attempt->order_id);
                if ($order && $order->status === 'ASSIGNED_WAITING_WORKER') {
                    $fromStatus = $order->status;
                    $order->forceFill([
                        'status' => 'PAID_WAITING_DISPATCH',
                        'phase' => 'WORKER_ASSIGNMENT_PENDING',
                        'version' => $order->version + 1,
                    ])->save();

                    $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
                    \App\Support\DomainEventLogger::recordOrderEvent(
                        orderId: $order->id,
                        sequenceNo: $nextSeq,
                        eventType: 'WORKER_ASSIGNMENT_EXPIRED',
                        fromState: $fromStatus,
                        toState: 'PAID_WAITING_DISPATCH',
                        actorId: 'SYSTEM_SCHEDULER',
                        actorType: 'SYSTEM'
                    );
                    $this->line("Expired worker assignment #{$attempt->id} (30m SLA exceeded)");
                    try {
                        $providerOwnerId = app(\App\Contracts\IdentityServiceClientInterface::class)->getOrganizationOwnerUserId((string) $order->provider_org_id);
                        if ($providerOwnerId) {
                            app(\App\Services\NotificationClient::class)->dispatch(
                                recipientUserId: (string) $providerOwnerId,
                                recipientRole: 'PROVIDER',
                                category: 'ORDER',
                                eventType: 'order_jasa.worker.assignment_expired',
                                title: 'Penugasan Teknisi Kedaluwarsa',
                                summary: "Teknisi tidak merespons pesanan {$order->order_no} dalam 30 menit. Silakan tugaskan teknisi lain.",
                                targetRoute: "/provider/orders/{$order->id}",
                                badgeLabel: 'Tugaskan Ulang',
                                metadata: ['order_id' => $order->id, 'attempt_id' => $attempt->id],
                                dedupKey: "order_jasa:{$order->id}:assignment_expired:{$attempt->id}",
                            );
                        }
                    } catch (\Throwable) {}
                }
            });
        }

        // 1b. Remote Diagnosis Consent SLA (30 Minutes — decision A8)
        $expiredDiagnoses = DiagnosisVersion::where('status', 'SUBMITTED')
            ->whereNotNull('remote_response_due_at')
            ->where('remote_response_due_at', '<=', $now)
            ->get();

        foreach ($expiredDiagnoses as $diag) {
            DB::transaction(function () use ($diag, $now) {
                $order = ServiceOrder::where('id', $diag->order_id)->lockForUpdate()->first();
                if (!$order || $order->status !== 'DIAGNOSIS_SUBMITTED') {
                    return;
                }

                $fromStatus = $order->status;
                $order->forceFill([
                    'status' => 'CANCELLED',
                    'phase' => 'TERMINAL',
                    'cancel_reason_code' => 'CUSTOMER_REMOTE_NO_RESPONSE',
                    'cancelled_at' => $now,
                    'version' => $order->version + 1,
                ])->save();

                \App\Models\CancellationRecord::where('order_id', $order->id)->delete();
                \App\Models\CancellationRecord::forceCreate([
                    'id' => (string) \Illuminate\Support\Str::ulid(),
                    'order_id' => $order->id,
                    'cancelled_by_type' => 'SYSTEM',
                    'cancelled_by_id' => 'SYSTEM_SCHEDULER',
                    'reason_code' => 'CUSTOMER_REMOTE_NO_RESPONSE',
                    'reason_text' => 'Pelanggan tidak merespons persetujuan biaya diagnosis dalam batas waktu 30 menit.',
                    'status_at_cancel' => $fromStatus,
                    'diagnosis_fulfilled' => true,
                    'refund_eligibility_snapshot' => 'NO_REFUND',
                    'cancelled_at' => $now,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
                \App\Support\DomainEventLogger::recordOrderEvent(
                    orderId: $order->id,
                    sequenceNo: $nextSeq,
                    eventType: 'ORDER_CANCELLED',
                    fromState: $fromStatus,
                    toState: 'CANCELLED',
                    actorId: 'SYSTEM_SCHEDULER',
                    actorType: 'SYSTEM',
                    metadata: [
                        'reason_code' => 'CUSTOMER_REMOTE_NO_RESPONSE',
                        'diagnosis_fee_retained' => true,
                    ]
                );

                // Ensure paid diagnosis fee is scheduled for 120h release to Provider S-Pay
                $diagPaid = ServicePaymentObligation::where('order_id', $order->id)
                    ->where('purpose', 'DIAGNOSIS')
                    ->where('state', 'PAID')
                    ->first();
                if ($diagPaid && (int) $diagPaid->principal_idr > 0) {
                    $diagNetIdr = (int) ($diagPaid->fee_snapshot['provider_net_entitlement_idr'] ?? $diagPaid->principal_idr);
                    $releaseAt = $now->copy()->addHours(120);
                    if (!\App\Models\ServiceFinanceEntitlementRef::where('order_id', $order->id)->where('purpose', 'DIAGNOSIS')->exists()) {
                        \App\Models\ServiceFinanceEntitlementRef::forceCreate([
                            'id' => (string) \Illuminate\Support\Str::ulid(),
                            'order_id' => $order->id,
                            'purpose' => 'DIAGNOSIS',
                            'finance_entitlement_id' => 'ENT-DIAG-' . \Illuminate\Support\Str::ulid(),
                            'finance_event_id' => 'EVT-DIAG-NORESP-' . \Illuminate\Support\Str::ulid(),
                            'hold_status' => 'HELD',
                            'release_eligible_at' => $releaseAt,
                            'net_provider_idr' => $diagNetIdr,
                            'payment_allocation_reference' => $order->order_no . '-DIAG',
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }
                    if (!\App\Models\IntegrationOutboxEvent::where('aggregate_type', 'ServiceOrder')->where('aggregate_id', $order->id)->where('event_type', 'order_jasa.diagnosis.completed.v1')->exists()) {
                        \App\Models\IntegrationOutboxEvent::forceCreate([
                            'event_id' => (string) \Illuminate\Support\Str::ulid(),
                            'event_type' => 'order_jasa.diagnosis.completed.v1',
                            'aggregate_type' => 'ServiceOrder',
                            'aggregate_id' => $order->id,
                            'aggregate_version' => 1,
                            'schema_version' => 1,
                            'destination' => 'finance-service',
                            'payload_json' => [
                                'order_id' => $order->id,
                                'order_no' => $order->order_no,
                                'provider_org_id' => $order->provider_org_id,
                                'customer_id' => $order->customer_id,
                                'net_provider_idr' => $diagNetIdr,
                                'completed_at' => $now->toISOString(),
                                'escrow_hold_until' => $releaseAt->toISOString(),
                                'purpose' => 'DIAGNOSIS',
                            ],
                            'status' => 'PENDING',
                            'attempts' => 0,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }
                }
            });
            $this->line("Remote consent expired for Diagnosis #{$diag->id}; Order #{$diag->order_id} cancelled.");
        }

        // 2. 6-Hour Payment SLA:
        // DIAGNOSIS: unpaid after 6 hours cancels order (DIAGNOSIS_PAYMENT_EXPIRED)
        // SERVICE_EXECUTION: unpaid after 6 hours marks obligation OVERDUE without cancelling physical order
        $overdueObligations = ServicePaymentObligation::whereIn('state', ['INVOICE_PENDING', 'REQUIRES_INVOICE'])
            ->where('payment_due_at', '<=', $now)
            ->get();

        foreach ($overdueObligations as $ob) {
            DB::transaction(function () use ($ob, $now) {
                if ($ob->purpose === 'DIAGNOSIS') {
                    $ob->forceFill([
                        'state' => 'EXPIRED',
                        'updated_at' => $now,
                    ])->save();

                    // Mark attempts expired
                    $ob->attempts()->where('reported_status', 'PENDING')->update([
                        'reported_status' => 'EXPIRED',
                        'updated_at' => $now,
                    ]);

                    $order = ServiceOrder::find($ob->order_id);
                    if ($order && !in_array($order->status, ['COMPLETED', 'CANCELLED'], true)) {
                        $fromStatus = $order->status;
                        $order->forceFill([
                            'status' => 'CANCELLED',
                            'phase' => 'TERMINAL',
                            'cancel_reason_code' => 'DIAGNOSIS_PAYMENT_EXPIRED',
                            'cancelled_at' => $now,
                            'version' => $order->version + 1,
                        ])->save();

                        // Release booking active assignment
                        if ($order->booking) {
                            BookingActiveAssignment::where('booking_id', $order->booking->id)->delete();
                        }

                        $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
                        \App\Support\DomainEventLogger::recordOrderEvent(
                            orderId: $order->id,
                            sequenceNo: $nextSeq,
                            eventType: 'ORDER_CANCELLED',
                            fromState: $fromStatus,
                            toState: 'CANCELLED',
                            actorId: 'SYSTEM_SCHEDULER',
                            actorType: 'SYSTEM',
                            metadata: [
                                'reason_code' => 'DIAGNOSIS_PAYMENT_EXPIRED',
                            ]
                        );
                    }
                    $this->line("Diagnosis obligation #{$ob->id} expired; Order #{$ob->order_id} cancelled.");
                } else {
                    // SERVICE_EXECUTION: physical work done, mark obligation OVERDUE without cancelling order
                    $ob->forceFill([
                        'state' => 'OVERDUE',
                        'updated_at' => $now,
                    ])->save();
                    $this->line("Execution obligation #{$ob->id} flagged as OVERDUE (Order #{$ob->order_id})");
                }
            });
        }

        // 3. 72-Hour Auto-Completion: completed 72h after max(finished_at, paid_at, visit_closed_at)
        // Strict V3 Rule: Requires execution finished, payment paid, AND visit closed!
        $finishedOrders = ServiceOrder::whereIn('status', ['VISIT_CLOSED', 'EXECUTION_PAID', 'WORKER_FINISHED'])
            ->with(['execution', 'paymentObligations', 'visit'])
            ->get();

        foreach ($finishedOrders as $order) {
            $execution = $order->execution;
            if (!$execution || $execution->status !== 'WORKER_FINISHED' || !$execution->finished_at) {
                continue;
            }

            $execObligation = $order->paymentObligations->firstWhere('purpose', 'SERVICE_EXECUTION');
            if (!$execObligation) {
                continue;
            }
            $isZeroCost = $execObligation->state === 'NOT_REQUIRED' && (int) $execObligation->principal_idr === 0;
            if (!$isZeroCost && ($execObligation->state !== 'PAID' || !$execObligation->paid_at)) {
                continue;
            }

            $visit = $order->visit;
            if (!$visit || !in_array($visit->status, ['CLOSED', 'VISIT_CLOSED'], true) || !$visit->visit_closed_at) {
                continue;
            }

            $finishedAt = $execution->finished_at;
            $paidAt = $execObligation->paid_at ?? $finishedAt;
            $visitClosedAt = $visit->visit_closed_at;

            // Base clock starts at max(finished_at, paid_at, visit_closed_at)
            $clockStart = $finishedAt;
            if ($paidAt->gt($clockStart)) {
                $clockStart = $paidAt;
            }
            if ($visitClosedAt->gt($clockStart)) {
                $clockStart = $visitClosedAt;
            }
            $completionDueAt = $clockStart->copy()->addHours(72);

            if ($now->gte($completionDueAt)) {
                // Verify no blocking open operational issues
                $hasBlockingIssue = OperationalIssue::where('order_id', $order->id)
                    ->where('status', 'OPEN')
                    ->where('affects_completion', true)
                    ->exists();

                if (!$hasBlockingIssue) {
                    try {
                        $completionService->completeOrder($systemActor, $order->id, isAutoCompleted: true);
                        $this->info("Order #{$order->order_no} auto-completed (72h SLA from max(finished_at, paid_at))");
                    } catch (\Throwable $e) {
                        $this->warn("Order #{$order->order_no} auto-completion deferred: " . $e->getMessage());
                    }
                } else {
                    $this->line("Order #{$order->order_no} auto-completion held due to active dispute.");
                }
            }
        }

        // 3b. 72-Hour Auto-Completion for Service Warranty Rework Jobs
        $maturedWarrantyJobs = \App\Models\ServiceWarrantyJob::where('status', 'COMPLETED')
            ->whereNotNull('completed_at')
            ->where('completed_at', '<=', $now->copy()->subHours(72))
            ->get();

        if ($maturedWarrantyJobs->isNotEmpty()) {
            $asUrl = rtrim((string) config('services.after_sales.base_url', 'http://127.0.0.1:8008'), '/');
            $internalKey = (string) (config('services.after_sales.internal_key') ?? config('order_jasa.internal_service_key') ?? '');
            $s2sToken = (string) (config('services.after_sales.s2s_token') ?? $internalKey);
            $headers = [
                'X-Source-Service' => 'order-jasa-service',
                'Accept' => 'application/json',
            ];
            if ($internalKey !== '') {
                $headers['X-Internal-Service-Key'] = $internalKey;
            }
            if ($s2sToken !== '') {
                $headers['X-Service-Token'] = $s2sToken;
            }

            foreach ($maturedWarrantyJobs as $wJob) {
                try {
                    $resp = \Illuminate\Support\Facades\Http::withHeaders($headers)
                        ->timeout(4)
                        ->post("{$asUrl}/internal/v1/after-sales/cases/{$wJob->case_id}/auto-complete-warranty", [
                            'completion_evidence' => $wJob->completion_evidence,
                            'completed_at' => $wJob->completed_at?->toIso8601String(),
                        ]);
                    if ($resp->successful()) {
                        $this->info("Warranty case #{$wJob->case_id} checked for 72h auto-completion.");
                    }
                } catch (\Throwable $e) {
                    Log::warning("ProcessOrderJasaTimeoutsCommand: warranty auto-complete failed for case {$wJob->case_id}: " . $e->getMessage());
                }
            }
        }

        // 4. 120-Hour Escrow Hold: release matured funds to Provider S-Pay
        $releasedCount = $completionService->releaseMaturedFunds();
        if ($releasedCount > 0) {
            $this->info("Released {$releasedCount} matured 120h escrow fund(s) to Provider S-Pay.");
        }

        // 5. Flush pending outbox events (including remote-consent expiry diagnosis releases)
        try {
            $dispatched = app(\App\Services\OrderJasaOutboxDispatcherService::class)->dispatchPendingEvents(50);
            if ($dispatched > 0) {
                $this->info("Dispatched {$dispatched} pending outbox event(s).");
            }
        } catch (\Throwable $e) {
            Log::warning('ProcessOrderJasaTimeoutsCommand: outbox flush failed: ' . $e->getMessage());
        }

        $this->info('Order Jasa SLA timeout sweep finished successfully.');
        return Command::SUCCESS;
    }
}

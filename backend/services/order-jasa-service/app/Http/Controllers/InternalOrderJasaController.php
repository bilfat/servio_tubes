<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\ServiceOrder;
use App\Services\CompletionAndSettlementService;
use App\Services\FinanceEventIngestionService;
use App\Services\NotificationClient;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InternalOrderJasaController
{
    public function __construct(
        private readonly FinanceEventIngestionService $financeEventService,
        private readonly CompletionAndSettlementService $completionService,
        private readonly NotificationClient $notificationClient,
    ) {}

    /**
     * Ingest events emitted by Finance Service 06
     */
    public function handleFinanceEvent(Request $request): JsonResponse
    {
        $result = $this->financeEventService->ingestFinanceEvent($request->all());

        return ApiResponse::success($result, 200);
    }

    /**
     * S2S internal order snapshot query
     */
    public function show(Request $request, string $id): JsonResponse
    {
        if ($request->query('projection') === 'eligibility') {
            $order = ServiceOrder::with([
                'booking.activeAssignment.attempt',
                'execution',
            ])->select([
                'id',
                'customer_id',
                'provider_org_id',
                'service_offering_id',
                'service_snapshot',
                'recipient_snapshot',
                'status',
                'created_at',
            ])->find($id);

            if (!$order) {
                return ApiResponse::error('ORDER_JASA_NOT_FOUND', 'Pesanan jasa tidak ditemukan.', 404);
            }

            $serviceSnapshot = is_array($order->service_snapshot) ? $order->service_snapshot : [];
            $recipientSnapshot = is_array($order->recipient_snapshot) ? $order->recipient_snapshot : [];
            $attempt = $order->booking?->activeAssignment?->attempt;
            $workerId = $order->execution?->worker_id
                ?: $order->booking?->activeAssignment?->worker_id
                ?: $attempt?->worker_id;
            $snap = is_array($attempt?->worker_membership_snapshot) ? $attempt->worker_membership_snapshot : [];
            $workerName = $snap['name']
                ?? $snap['worker_name']
                ?? $snap['full_name']
                ?? $snap['display_name']
                ?? null;
            if (($workerName === null || trim((string) $workerName) === '') && !empty($workerId)) {
                try {
                    $dbName = \App\Support\UnifiedTables::table('identity', 'user_profiles')
                        ->where('user_id', (string) $workerId)
                        ->value('display_name');
                    if (is_string($dbName) && trim($dbName) !== '') {
                        $workerName = trim($dbName);
                    }
                } catch (\Throwable) {
                    // Best-effort lookup only.
                }
            }

            $serviceTitle = $serviceSnapshot['title']
                ?? $serviceSnapshot['name']
                ?? $serviceSnapshot['display_name']
                ?? 'Layanan Jasa';

            return ApiResponse::success([
                'id' => $order->id,
                'customer_id' => $order->customer_id,
                'provider_org_id' => $order->provider_org_id,
                'service_offering_id' => $order->service_offering_id,
                'worker_id' => $workerId,
                'worker_name' => $workerName,
                'service_snapshot' => [
                    'id' => $serviceSnapshot['id'] ?? $order->service_offering_id,
                    'title' => $serviceTitle,
                    'name' => $serviceSnapshot['name'] ?? $serviceTitle,
                ],
                'customer_name' => $recipientSnapshot['name'] ?? $recipientSnapshot['recipient_name'] ?? null,
                'status' => $order->status,
                'created_at' => $order->created_at?->toIso8601String(),
            ], 200);
        }

        $order = ServiceOrder::with([
            'booking.activeAssignment.attempt',
            'visit',
            'execution',
            'paymentObligations.attempts',
            'issues',
        ])->find($id);

        if (!$order) {
            return ApiResponse::error('ORDER_JASA_NOT_FOUND', 'Pesanan jasa tidak ditemukan.', 404);
        }

        return ApiResponse::success($order, 200);
    }

    /**
     * Trigger release of matured 120-hour escrow funds
     */
    public function processMaturedHeldFunds(Request $request): JsonResponse
    {
        $count = $this->completionService->releaseMaturedFunds();

        return ApiResponse::success([
            'released_count' => $count,
            'message' => "Berhasil memproses pembebasan {$count} dana escrow matang.",
        ], 200);
    }

    /**
     * Create real non-commercial Rp0 warranty rework job for Phase 07.
     */
    public function createWarrantyJob(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'case_id' => 'required|string',
            'source_order_id' => 'required|string',
            'provider_org_id' => 'required|string',
            'customer_id' => 'required|string',
            'scope_description' => 'required|string',
            'worker_id' => 'nullable|string',
            'worker_name' => 'nullable|string',
            'scheduled_date' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $workerId = !empty($validated['worker_id']) ? (string) $validated['worker_id'] : null;
        $sourceOrder = ServiceOrder::with(['booking.activeAssignment.attempt', 'execution'])->find($validated['source_order_id']);
        $latestAttempt = null;
        if ($workerId === null) {
            $workerId = $sourceOrder?->execution?->worker_id
                ?? $sourceOrder?->booking?->activeAssignment?->worker_id
                ?? \App\Models\ServiceVisit::where('order_id', $validated['source_order_id'])->value('worker_id');

            if ($workerId === null) {
                $latestAttempt = \App\Models\WorkerAssignmentAttempt::where('order_id', $validated['source_order_id'])
                    ->orderByRaw("CASE WHEN status IN ('ACCEPTED', 'COMPLETED') THEN 0 ELSE 1 END")
                    ->latest('assigned_at')
                    ->first();
                $workerId = $latestAttempt?->worker_id;
            }
        }

        $attemptSnap = is_array($sourceOrder?->booking?->activeAssignment?->attempt?->worker_membership_snapshot)
            ? $sourceOrder->booking->activeAssignment->attempt->worker_membership_snapshot
            : (is_array($latestAttempt?->worker_membership_snapshot) ? $latestAttempt->worker_membership_snapshot : []);
        $defaultWorkerName = $attemptSnap['name']
            ?? $attemptSnap['worker_name']
            ?? $attemptSnap['full_name']
            ?? $attemptSnap['display_name']
            ?? null;
        if (($defaultWorkerName === null || trim((string) $defaultWorkerName) === '') && !empty($workerId)) {
            try {
                $dbName = \App\Support\UnifiedTables::table('identity', 'user_profiles')
                    ->where('user_id', (string) $workerId)
                    ->value('display_name');
                if (is_string($dbName) && trim($dbName) !== '') {
                    $defaultWorkerName = trim($dbName);
                }
            } catch (\Throwable) {
                // Best-effort lookup only.
            }
        }
        $defaultWorkerName = $defaultWorkerName ?: 'Teknisi Garansi';
        $workerName = !empty($validated['worker_name']) ? $validated['worker_name'] : $defaultWorkerName;
        $scheduledDate = !empty($validated['scheduled_date']) ? $validated['scheduled_date'] : 'Sesuai Kesepakatan';

        $existing = \App\Models\ServiceWarrantyJob::where('case_id', $validated['case_id'])->first();
        if ($existing) {
            $existing->update([
                'worker_id' => $existing->worker_id ?? $workerId,
                'worker_name' => $workerName,
                'scheduled_date' => $scheduledDate,
                'notes' => $validated['notes'] ?? $existing->notes,
            ]);
            return ApiResponse::success($existing, 200);
        }

        try {
            $job = \App\Models\ServiceWarrantyJob::create([
                'case_id' => $validated['case_id'],
                'source_order_id' => $validated['source_order_id'],
                'provider_org_id' => $validated['provider_org_id'],
                'customer_id' => $validated['customer_id'],
                'badge' => 'GARANSI',
                'scope_description' => $validated['scope_description'],
                'price_idr' => 0,
                'status' => 'ASSIGNED',
                'worker_id' => $workerId,
                'worker_name' => $workerName,
                'scheduled_date' => $scheduledDate,
                'notes' => $validated['notes'] ?? null,
            ]);

            $this->notificationClient->dispatch(
                recipientUserId: (string) $job->customer_id,
                recipientRole: 'CUSTOMER',
                category: 'WARRANTY',
                eventType: 'order_jasa.warranty_job.created',
                title: 'Jadwal Pengerjaan Garansi Dibuat',
                summary: "Teknisi {$job->worker_name} telah dijadwalkan untuk perbaikan garansi Anda ({$job->scheduled_date}).",
                targetRoute: '/warranties',
                badgeLabel: 'Garansi',
                metadata: [
                    'warranty_job_id' => $job->id,
                    'case_id' => $job->case_id,
                    'source_order_id' => $job->source_order_id,
                ],
                dedupKey: "order_jasa:warranty:{$job->id}:created",
            );

            if (!empty($job->worker_id)) {
                $this->notificationClient->dispatch(
                    recipientUserId: (string) $job->worker_id,
                    recipientRole: 'WORKER',
                    category: 'WARRANTY',
                    eventType: 'order_jasa.warranty_job.assigned_worker',
                    title: 'Tugas Perbaikan Garansi Masuk Jadwal',
                    summary: "Anda ditugaskan otomatis untuk perbaikan garansi ({$job->scheduled_date}) tanpa biaya tambahan.",
                    targetRoute: '/worker',
                    badgeLabel: 'Garansi Rp0',
                    metadata: [
                        'warranty_job_id' => $job->id,
                        'case_id' => $job->case_id,
                        'source_order_id' => $job->source_order_id,
                    ],
                    dedupKey: "order_jasa:warranty:{$job->id}:assigned_worker:{$job->worker_id}",
                );
            }

            return ApiResponse::success($job, 201);
        } catch (\Illuminate\Database\QueryException $e) {
            // Concurrent race condition caught by DB unique constraint
            $existing = \App\Models\ServiceWarrantyJob::where('case_id', $validated['case_id'])->first();
            if ($existing) {
                return ApiResponse::success($existing, 200);
            }
            throw $e;
        }
    }

    /**
     * Read real warranty job record.
     */
    public function showWarrantyJob(string $id): JsonResponse
    {
        $job = \App\Models\ServiceWarrantyJob::find($id)
            ?? \App\Models\ServiceWarrantyJob::where('case_id', $id)->first();

        if (!$job) {
            return ApiResponse::error('WARRANTY_JOB_NOT_FOUND', 'Data warranty job tidak ditemukan.', 404);
        }

        return ApiResponse::success($job, 200);
    }

    /**
     * Complete warranty job with authentic work evidence.
     */
    public function completeWarrantyJob(Request $request, string $id): JsonResponse
    {
        $job = \App\Models\ServiceWarrantyJob::find($id)
            ?? \App\Models\ServiceWarrantyJob::where('case_id', $id)->first();

        if (!$job) {
            return ApiResponse::error('WARRANTY_JOB_NOT_FOUND', 'Data warranty job tidak ditemukan.', 404);
        }

        $validated = $request->validate([
            'completion_evidence' => 'required|string',
        ]);

        $job->update([
            'status' => 'COMPLETED',
            'completion_evidence' => $validated['completion_evidence'],
            'completed_at' => now(),
        ]);

        return ApiResponse::success($job, 200);
    }
}


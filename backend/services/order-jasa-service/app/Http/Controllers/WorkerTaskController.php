<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Contracts\IdentityServiceClientInterface;
use App\Http\Resources\WorkerTaskResource;
use App\Models\ServiceOrder;
use App\Models\ServiceWarrantyJob;
use App\Models\WorkerAssignmentAttempt;
use App\Services\ExecutionBillingService;
use App\Services\NotificationClient;
use App\Services\OperationalIssueService;
use App\Services\WorkerLifecycleService;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use App\Support\UnifiedTables;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class WorkerTaskController
{
    public function __construct(
        private readonly WorkerLifecycleService $lifecycleService,
        private readonly ExecutionBillingService $billingService,
        private readonly OperationalIssueService $issueService,
        private readonly NotificationClient $notificationClient,
        private readonly IdentityServiceClientInterface $identityClient,
    ) {}

    public function index(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $query = WorkerAssignmentAttempt::query()
            ->with([
                'order.visit',
                'order.consents',
                'order.execution.evidences',
                'order.diagnosisVersions.workItems',
                'order.diagnosisVersions.partItems',
                'order.paymentObligations.attempts',
                'order.followupDraft',
                'order.events',
                'order.issues',
                'booking.revisions',
            ])
            ->where('worker_id', $actor->id)
            ->orderBy('assigned_at', 'desc');

        if ($request->has('status') && $request->input('status') !== 'ALL') {
            $query->where('status', $request->input('status'));
        }

        // Robust pagination validation: clamp strictly between 1 and 50
        $rawPerPage = $request->input('per_page', 15);
        if (!is_numeric($rawPerPage) || (int) $rawPerPage < 1) {
            $perPage = 15;
        } else {
            $perPage = min((int) $rawPerPage, 50);
        }

        $rawPage = $request->input('page', 1);
        $page = (!is_numeric($rawPage) || (int) $rawPage < 1) ? 1 : (int) $rawPage;

        $tasks = $query->paginate(perPage: $perPage, page: $page);

        ServiceOrder::preloadProviderNames(
            $tasks->getCollection()->pluck('order.provider_org_id')->all()
        );

        return ApiResponse::success(
            WorkerTaskResource::collection($tasks),
            200,
            [
                'pagination' => [
                    'current_page' => $tasks->currentPage(),
                    'per_page' => $tasks->perPage(),
                    'total' => $tasks->total(),
                    'last_page' => $tasks->lastPage(),
                ],
            ]
        );
    }

    public function show(Request $request, string $assignmentId): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        // Scoped query: Worker can ONLY view assignments assigned to themselves
        $query = WorkerAssignmentAttempt::with([
            'order.visit',
            'order.consents',
            'order.execution.evidences',
            'order.diagnosisVersions.workItems',
            'order.diagnosisVersions.partItems',
            'order.paymentObligations.attempts',
            'order.followupDraft',
            'order.events',
            'order.issues',
            'booking.revisions',
        ])
            ->where(function ($q) use ($assignmentId) {
                $q->where('id', $assignmentId)
                  ->orWhere('order_id', $assignmentId);
            })
            ->latest('assigned_at');

        if (!$actor->isAdmin()) {
            $query->where('worker_id', $actor->id);
        }

        $task = $query->first();

        if (!$task) {
            return ApiResponse::error(
                'ORDER_JASA_TASK_NOT_FOUND',
                'Tugas teknisi tidak ditemukan.',
                404
            );
        }

        return ApiResponse::success(new WorkerTaskResource($task));
    }

    /**
     * Worker respond to assignment (ACCEPT or REJECT)
     */
    public function respond(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'decision' => 'required|string|in:ACCEPT,REJECT',
            'reason' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $request->attributes->set('idempotency_has_side_effect', true);

        $attempt = $this->lifecycleService->respondAssignment(
            $actor,
            $id,
            $validated['decision'],
            $validated['reason'] ?? null,
            $validated['notes'] ?? null
        );

        return ApiResponse::success([
            'attempt_id' => $attempt->id,
            'status' => $attempt->status,
            'accepted_at' => $attempt->accepted_at?->toISOString(),
            'rejected_at' => $attempt->rejected_at?->toISOString(),
            'message' => ($attempt->status === 'ACCEPTED')
                ? 'Penugasan diterima. Identitas teknisi kini ditampilkan kepada pelanggan.'
                : 'Penugasan ditolak. Pesanan dikembalikan ke antrean penugasan.',
        ], 200);
    }

    /**
     * Worker update visit status (OTW, ARRIVED, START_DIAGNOSIS)
     */
    public function visit(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'action' => 'required|string|in:OTW,ARRIVED,START_DIAGNOSIS,START_EXECUTION',
        ]);

        $request->attributes->set('idempotency_has_side_effect', true);

        $visit = $this->lifecycleService->updateVisitStatus($actor, $id, $validated['action']);

        return ApiResponse::success([
            'visit_id' => $visit->id,
            'order_id' => $visit->order_id,
            'status' => $visit->status,
            'otw_at' => $visit->otw_at?->toISOString(),
            'arrived_at' => $visit->arrived_at?->toISOString(),
            'diagnosis_started_at' => $visit->diagnosis_started_at?->toISOString(),
        ], 200);
    }

    /**
     * Worker submit diagnosis findings, work items, and parts
     */
    public function diagnosis(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'findings' => 'required|string',
            'initial_condition' => 'nullable|string',
            'suspected_cause' => 'nullable|string',
            'root_cause' => 'nullable|string',
            'recommended_actions' => 'nullable|string',
            'action_plan' => 'nullable|string',
            'safety_notes' => 'nullable|string',
            'work_items' => 'nullable|array',
            'part_items' => 'nullable|array',
            'diagnosis_photo_refs' => 'nullable|array',
            'diagnosis_photos' => 'nullable|array',
        ]);

        $validated['suspected_cause'] = $validated['suspected_cause'] ?? $validated['root_cause'] ?? null;
        $validated['recommended_actions'] = $validated['recommended_actions'] ?? $validated['action_plan'] ?? null;
        $validated['diagnosis_photo_refs'] = $validated['diagnosis_photo_refs'] ?? $validated['diagnosis_photos'] ?? [];

        $request->attributes->set('idempotency_has_side_effect', true);

        $diagnosis = $this->lifecycleService->submitDiagnosis($actor, $id, $validated);

        return ApiResponse::success($diagnosis, 201);
    }

    /**
     * Worker finish execution + submit mandatory evidence
     */
    public function finishExecution(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'summary' => 'required|string',
            'test_result' => 'required|string',
            'execution_notes' => 'nullable|string|max:2000',
            'notes' => 'nullable|string|max:2000',
            'voltage' => 'nullable|string|max:64',
            'current_ampere' => 'nullable|string|max:64',
            'freon_psi' => 'nullable|string|max:64',
            'output_temp' => 'nullable|string|max:64',
            'actual_part_usage' => 'nullable|array',
            'used_spareparts' => 'nullable|array',
            'evidence' => 'required|array|min:2',
            'evidence.*.evidence_type' => 'required|string|in:BEFORE,AFTER,TEST,OTHER',
            'evidence.*.media_reference' => 'required|string',
        ]);

        $request->attributes->set('idempotency_has_side_effect', true);

        $execution = $this->lifecycleService->finishExecution($actor, $id, $validated, $this->billingService);

        return ApiResponse::success([
            'execution_id' => $execution->id,
            'status' => $execution->status,
            'finished_at' => $execution->finished_at?->toISOString(),
            'message' => 'Pekerjaan selesai. Tagihan pengerjaan diterbitkan dengan batas waktu pembayaran 6 jam.',
        ], 200);
    }

    /**
     * Worker close visit
     */
    public function closeVisit(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'reason' => 'nullable|string',
        ]);

        $request->attributes->set('idempotency_has_side_effect', true);

        $visit = $this->lifecycleService->closeVisit($actor, $id, $validated['reason'] ?? null);

        return ApiResponse::success([
            'visit_id' => $visit->id,
            'status' => $visit->status,
            'visit_closed_at' => $visit->visit_closed_at?->toISOString(),
        ], 200);
    }

    /**
     * Worker raise operational issue
     */
    public function raiseIssue(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'issue_kind' => 'required|string',
            'description' => 'required|string|min:5',
            'evidence_refs' => 'nullable|array',
        ]);

        $request->attributes->set('idempotency_has_side_effect', true);

        $attempt = WorkerAssignmentAttempt::where(function ($q) use ($id) {
            $q->where('id', $id)->orWhere('order_id', $id);
        })->latest('assigned_at')->firstOrFail();
        $issue = $this->issueService->raiseIssue(
            $actor,
            $attempt->order_id,
            $validated['issue_kind'],
            $validated['description'],
            $validated['evidence_refs'] ?? []
        );

        return ApiResponse::success($issue, 201);
    }

    /**
     * Worker live GPS location ping while OTW / ARRIVED
     */
    public function updateLocation(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
            'accuracy_m' => 'nullable|integer|min:0',
            'eta_minutes' => 'nullable|integer|min:0',
            'distance_km' => 'nullable|numeric|min:0',
        ]);

        $visit = $this->lifecycleService->updateLocation($actor, $id, $validated);

        return ApiResponse::success([
            'visit_id' => $visit->id,
            'order_id' => $visit->order_id,
            'last_worker_lat' => $visit->last_worker_lat,
            'last_worker_lng' => $visit->last_worker_lng,
            'last_location_at' => $visit->last_location_at?->toIso8601String(),
            'eta_minutes' => $visit->eta_minutes,
            'distance_km' => $visit->distance_km,
        ], 200);
    }

    /**
     * Worker report trip delay (before ARRIVED)
     */
    public function reportDelay(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'delay_minutes' => 'required|integer|min:5|max:240',
            'reason' => 'required|string|min:3|max:500',
        ]);

        $request->attributes->set('idempotency_has_side_effect', true);

        $attempt = $this->lifecycleService->reportDelay(
            $actor,
            $id,
            (int) $validated['delay_minutes'],
            (string) $validated['reason']
        );

        return ApiResponse::success(new WorkerTaskResource($attempt), 200);
    }

    /**
     * Worker create follow-up order draft (Rp 0 survey fee)
     */
    public function createFollowUpDraft(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'notes' => 'required|string|min:3|max:2000',
            'recommended_parts' => 'nullable|array',
            'recommended_date' => 'nullable|string|max:50',
            'recommended_slot' => 'nullable|string|max:100',
            'eligibility_reason' => 'nullable|string|max:72',
        ]);

        $request->attributes->set('idempotency_has_side_effect', true);

        $draft = $this->lifecycleService->createFollowUpDraft($actor, $id, $validated);

        return ApiResponse::success($draft, 201);
    }

    /**
     * Get warranty rework jobs assigned to authenticated worker
     */
    public function warrantyJobs(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $query = ServiceWarrantyJob::query();
        if (!$actor->isAdmin()) {
            $query->where(function ($q) use ($actor) {
                $q->where('worker_id', $actor->id)
                    ->orWhere(function ($q2) use ($actor) {
                        $q2->whereNull('worker_id');
                        if ($actor->organizationId) {
                            $q2->where('provider_org_id', $actor->organizationId);
                        } else {
                            $q2->whereRaw('1 = 0');
                        }
                    });
            });
        }

        $jobs = $query->orderByDesc('created_at')->get();
        $payload = $this->enrichWarrantyJobs($jobs);

        return ApiResponse::success($payload, 200);
    }

    /**
     * Worker accept warranty rework job assignment
     */
    public function acceptWarrantyJob(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $job = DB::transaction(function () use ($actor, $id) {
            $job = ServiceWarrantyJob::where('id', $id)
                ->orWhere('case_id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorizeWarrantyJobAccess($actor, $job);

            $currentStatus = strtoupper((string) $job->status);
            if (!in_array($currentStatus, ['ASSIGNED', 'PENDING', 'UNASSIGNED'], true)) {
                throw new HttpException(409, "Tugas perbaikan garansi berstatus {$job->status} dan tidak dapat diterima lagi.");
            }

            $job->update([
                'status' => 'ACCEPTED',
                'worker_id' => $job->worker_id ?? $actor->id,
            ]);

            return $job->fresh();
        });

        $this->notifyAfterSalesWarrantyStatus($job);

        $workerLabel = trim((string) ($job->worker_name ?? '')) ?: 'Teknisi Mitra';
        $this->notificationClient->dispatch(
            recipientUserId: (string) $job->customer_id,
            recipientRole: 'CUSTOMER',
            category: 'WARRANTY',
            eventType: 'order_jasa.warranty_job.accepted',
            title: 'Teknisi Menerima Perbaikan Garansi',
            summary: "Teknisi {$workerLabel} telah menerima tugas perbaikan garansi Anda.",
            targetRoute: '/warranties',
            badgeLabel: null,
            metadata: [
                'warranty_job_id' => $job->id,
                'case_id' => $job->case_id,
            ],
            dedupKey: "order_jasa:warranty:{$job->id}:accepted",
        );

        $this->notifyProviderWarrantyStatus(
            $job,
            'order_jasa.warranty_job.accepted.provider',
            'Teknisi Menerima Tugas Garansi',
            "Teknisi {$workerLabel} telah menerima tugas perbaikan garansi.",
            'Diterima',
            "order_jasa:warranty:{$job->id}:accepted:prov",
        );

        return ApiResponse::success($this->enrichWarrantyJob($job), 200, [], 'Tugas perbaikan garansi berhasil diterima.');
    }

    /**
     * Worker rejects a warranty rework job — returns job to Provider queue for reassignment (decision A10).
     */
    public function rejectWarrantyJob(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'reason' => 'required|string|min:3|max:1000',
        ]);

        $job = DB::transaction(function () use ($actor, $id, $validated) {
            $job = ServiceWarrantyJob::where('id', $id)
                ->orWhere('case_id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorizeWarrantyJobAccess($actor, $job);

            $currentStatus = strtoupper((string) $job->status);
            if (!in_array($currentStatus, ['ASSIGNED', 'PENDING', 'ACCEPTED'], true)) {
                throw new HttpException(409, "Tugas perbaikan garansi berstatus {$job->status} dan tidak dapat ditolak.");
            }

            $job->update([
                'status' => 'UNASSIGNED',
                'worker_id' => null,
                'worker_name' => null,
                'rejection_reason' => trim($validated['reason']),
                'rejected_by_worker_id' => $actor->id,
                'rejected_at' => now(),
            ]);

            return $job->fresh();
        });

        $request->attributes->set('idempotency_has_side_effect', true);

        $this->notifyAfterSalesWarrantyStatus($job);
        $this->notifyProviderWarrantyStatus(
            $job,
            'order_jasa.warranty_job.rejected.provider',
            'Teknisi Menolak Tugas Garansi',
            "Teknisi menolak tugas perbaikan garansi ({$validated['reason']}). Silakan tugaskan teknisi lain.",
            'Perlu Tugaskan Ulang',
            "order_jasa:warranty:{$job->id}:rejected:" . now()->timestamp,
        );

        return ApiResponse::success($this->enrichWarrantyJob($job), 200, [], 'Tugas perbaikan garansi dikembalikan ke antrean penyedia jasa.');
    }

    /**
     * Worker start trip / OTW to customer location for warranty rework
     */
    public function otwWarrantyJob(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $job = DB::transaction(function () use ($actor, $id) {
            $job = ServiceWarrantyJob::where('id', $id)
                ->orWhere('case_id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorizeWarrantyJobAccess($actor, $job);

            if (strtoupper((string) $job->status) !== 'ACCEPTED') {
                throw new HttpException(409, "Status tugas garansi saat ini ({$job->status}) tidak valid untuk memulai perjalanan (OTW).");
            }

            if (!$actor->isAdmin() && $job->worker_id !== $actor->id) {
                throw new HttpException(403, 'Tugas garansi harus diterima terlebih dahulu sebelum berangkat (OTW).');
            }

            $job->update([
                'status' => 'OTW',
            ]);

            return $job->fresh();
        });

        $this->notifyAfterSalesWarrantyStatus($job);

        $workerLabel = trim((string) ($job->worker_name ?? '')) ?: 'Teknisi Mitra';
        $this->notificationClient->dispatch(
            recipientUserId: (string) $job->customer_id,
            recipientRole: 'CUSTOMER',
            category: 'WARRANTY',
            eventType: 'order_jasa.warranty_job.otw',
            title: 'Teknisi Garansi Menuju Lokasi',
            summary: "Teknisi {$workerLabel} sedang dalam perjalanan menuju lokasi untuk perbaikan garansi.",
            targetRoute: '/warranties',
            badgeLabel: null,
            metadata: [
                'warranty_job_id' => $job->id,
                'case_id' => $job->case_id,
            ],
            dedupKey: "order_jasa:warranty:{$job->id}:otw",
        );

        $this->notifyProviderWarrantyStatus(
            $job,
            'order_jasa.warranty_job.otw.provider',
            'Teknisi Garansi Dalam Perjalanan',
            "Teknisi {$workerLabel} sedang dalam perjalanan (OTW) untuk perbaikan garansi.",
            'OTW',
            "order_jasa:warranty:{$job->id}:otw:prov",
        );

        return ApiResponse::success($this->enrichWarrantyJob($job), 200, [], 'Teknisi berangkat menuju lokasi pelanggan (OTW).');
    }

    /**
     * Worker arrived & start rework execution (Rp0)
     */
    public function startWorkWarrantyJob(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $job = DB::transaction(function () use ($actor, $id) {
            $job = ServiceWarrantyJob::where('id', $id)
                ->orWhere('case_id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorizeWarrantyJobAccess($actor, $job);

            $currentStatus = strtoupper((string) $job->status);
            if (!in_array($currentStatus, ['ACCEPTED', 'OTW'], true)) {
                throw new HttpException(409, "Status tugas garansi saat ini ({$job->status}) tidak valid untuk memulai pengerjaan.");
            }

            if (!$actor->isAdmin() && $job->worker_id !== $actor->id) {
                throw new HttpException(403, 'Tugas garansi harus diterima terlebih dahulu sebelum memulai pengerjaan.');
            }

            $job->update([
                'status' => 'IN_PROGRESS',
            ]);

            return $job->fresh();
        });

        $this->notifyAfterSalesWarrantyStatus($job);

        $workerLabel = trim((string) ($job->worker_name ?? '')) ?: 'Teknisi Mitra';
        $this->notificationClient->dispatch(
            recipientUserId: (string) $job->customer_id,
            recipientRole: 'CUSTOMER',
            category: 'WARRANTY',
            eventType: 'order_jasa.warranty_job.in_progress',
            title: 'Perbaikan Garansi Dimulai',
            summary: "Teknisi {$workerLabel} telah tiba di lokasi dan memulai perbaikan garansi Anda.",
            targetRoute: '/warranties',
            badgeLabel: null,
            metadata: [
                'warranty_job_id' => $job->id,
                'case_id' => $job->case_id,
            ],
            dedupKey: "order_jasa:warranty:{$job->id}:in_progress",
        );

        $this->notifyProviderWarrantyStatus(
            $job,
            'order_jasa.warranty_job.in_progress.provider',
            'Perbaikan Garansi Dimulai',
            "Teknisi {$workerLabel} sedang mengerjakan perbaikan ulang garansi.",
            'Dikerjakan',
            "order_jasa:warranty:{$job->id}:in_progress:prov",
        );

        return ApiResponse::success($this->enrichWarrantyJob($job), 200, [], 'Teknisi tiba di lokasi dan memulai pengerjaan ulang garansi.');
    }

    /**
     * Complete warranty rework job with notes and evidence
     */
    public function completeWarrantyJob(Request $request, string $id): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');

        $validated = $request->validate([
            'completion_evidence' => 'required|string',
            'notes' => 'nullable|string',
        ]);

        $completionEvidence = trim($validated['completion_evidence']);
        $completionNotes = isset($validated['notes']) && trim($validated['notes']) !== ''
            ? trim($validated['notes'])
            : null;

        $job = DB::transaction(function () use ($actor, $id, $completionEvidence, $completionNotes) {
            $job = ServiceWarrantyJob::where('id', $id)
                ->orWhere('case_id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorizeWarrantyJobAccess($actor, $job);

            if (strtoupper((string) $job->status) !== 'IN_PROGRESS') {
                throw new HttpException(409, "Tugas garansi hanya dapat diselesaikan saat berstatus IN_PROGRESS (status saat ini: {$job->status}).");
            }

            if (!$actor->isAdmin() && $job->worker_id !== $actor->id) {
                throw new HttpException(403, 'Tugas garansi ini belum ditugaskan kepada Anda.');
            }

            $updates = [
                'status' => 'COMPLETED',
                'completion_evidence' => $completionEvidence,
                'completed_at' => now(),
            ];
            if ($completionNotes !== null) {
                $updates['notes'] = $completionNotes;
            }
            $job->update($updates);

            return $job->fresh();
        });

        $request->attributes->set('idempotency_has_side_effect', true);

        $this->notifyAfterSalesWarrantyStatus($job);

        $this->notificationClient->dispatch(
            recipientUserId: (string) $job->customer_id,
            recipientRole: 'CUSTOMER',
            category: 'WARRANTY',
            eventType: 'order_jasa.warranty_job.completed',
            title: 'Perbaikan Garansi Selesai',
            summary: 'Pekerjaan perbaikan garansi Anda telah selesai dilaksanakan.',
            targetRoute: '/warranties',
            badgeLabel: null,
            metadata: [
                'warranty_job_id' => $job->id,
                'case_id' => $job->case_id,
            ],
            dedupKey: "order_jasa:warranty:{$job->id}:completed",
        );

        $workerLabel = trim((string) ($job->worker_name ?? '')) ?: 'Teknisi Mitra';
        $this->notifyProviderWarrantyStatus(
            $job,
            'order_jasa.warranty_job.completed.provider',
            'Perbaikan Garansi Selesai',
            "Teknisi {$workerLabel} telah menyelesaikan perbaikan ulang garansi.",
            'Selesai',
            "order_jasa:warranty:{$job->id}:completed:prov",
        );

        return ApiResponse::success($this->enrichWarrantyJob($job), 200, [], 'Pekerjaan garansi berhasil diselesaikan.');
    }

    private function enrichWarrantyJob(ServiceWarrantyJob $job): array
    {
        return $this->enrichWarrantyJobs(collect([$job]))->first() ?? $job->toArray();
    }

    /**
     * Enrich warranty rework rows with source order info, real case_number, and real claim evidence.
     */
    private function enrichWarrantyJobs(Collection $jobs): Collection
    {
        if ($jobs->isEmpty()) {
            return collect();
        }

        $sourceOrderIds = $jobs->pluck('source_order_id')->filter()->unique()->values()->all();
        $sourceOrders = !empty($sourceOrderIds)
            ? ServiceOrder::whereIn('id', $sourceOrderIds)->get()->keyBy('id')
            : collect();

        ServiceOrder::preloadProviderNames(
            $sourceOrders->pluck('provider_org_id')->all()
        );

        $caseIds = $jobs->pluck('case_id')->filter()->unique()->values()->all();
        $casesById = [];
        $evidencesByCaseId = [];

        if (!empty($caseIds)) {
            try {
                $caseRows = UnifiedTables::table('after_sales', 'after_sales_cases')
                    ->whereIn('id', $caseIds)
                    ->get(['id', 'case_number', 'description', 'initial_solution', 'agreed_solution']);
                foreach ($caseRows as $row) {
                    $casesById[(string) $row->id] = $row;
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Failed to lookup after-sales cases for warranty jobs: ' . $e->getMessage());
            }

            try {
                $evRows = UnifiedTables::table('after_sales', 'case_evidence')
                    ->whereIn('case_id', $caseIds)
                    ->orderBy('created_at')
                    ->get(['case_id', 'media_ref']);
                foreach ($evRows as $ev) {
                    $ref = trim((string) ($ev->media_ref ?? ''));
                    if ($ref !== '') {
                        $evidencesByCaseId[(string) $ev->case_id][] = $ref;
                    }
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Failed to lookup after-sales evidence for warranty jobs: ' . $e->getMessage());
            }
        }

        return $jobs->map(function (ServiceWarrantyJob $job) use ($sourceOrders, $casesById, $evidencesByCaseId) {
            /** @var ServiceOrder|null $order */
            $order = $sourceOrders->get($job->source_order_id);
            $caseRow = $casesById[(string) $job->case_id] ?? null;
            $claimEvidence = $evidencesByCaseId[(string) $job->case_id] ?? [];
            $serviceSnapshot = is_array($order?->service_snapshot) ? $order->service_snapshot : [];
            $recipientSnapshot = is_array($order?->recipient_snapshot) ? $order->recipient_snapshot : [];
            $addressSnapshot = is_array($order?->address_snapshot) ? $order->address_snapshot : [];

            return array_merge($job->toArray(), [
                'case_number' => $caseRow->case_number ?? null,
                'order_no' => $order?->order_no,
                'service_title' => $serviceSnapshot['title'] ?? $serviceSnapshot['name'] ?? $serviceSnapshot['display_name'] ?? null,
                'provider_name' => $order?->resolveProviderName(),
                'customer_name' => $recipientSnapshot['name'] ?? $recipientSnapshot['recipient_name'] ?? null,
                'customer_phone' => $recipientSnapshot['phone'] ?? $recipientSnapshot['recipient_phone'] ?? null,
                'address_street' => $addressSnapshot['address_line'] ?? $addressSnapshot['street'] ?? $addressSnapshot['full_address'] ?? null,
                'city_label' => $addressSnapshot['city'] ?? $addressSnapshot['city_label'] ?? $addressSnapshot['district'] ?? null,
                'complaint_text' => $caseRow->description ?? $job->scope_description ?? $order?->complaint_text,
                'requested_solution' => $caseRow->agreed_solution ?? $caseRow->initial_solution ?? 'REWORK',
                'evidence' => $claimEvidence,
                'evidence_photos' => $claimEvidence,
                'completion_evidence' => $job->completion_evidence,
                'notes' => $job->notes,
                'status' => $job->status,
            ]);
        })->values();
    }

    private function notifyProviderWarrantyStatus(
        ServiceWarrantyJob $job,
        string $eventType,
        string $title,
        string $summary,
        string $badgeLabel,
        string $dedupKey,
    ): void {
        try {
            $ownerUserId = $this->identityClient->getOrganizationOwnerUserId((string) $job->provider_org_id);
            if ($ownerUserId) {
                $this->notificationClient->dispatch(
                    recipientUserId: (string) $ownerUserId,
                    recipientRole: 'PROVIDER',
                    category: 'WARRANTY',
                    eventType: $eventType,
                    title: $title,
                    summary: $summary,
                    targetRoute: "/provider/after-sales/{$job->case_id}",
                    badgeLabel: $badgeLabel,
                    metadata: [
                        'warranty_job_id' => $job->id,
                        'case_id' => $job->case_id,
                        'source_order_id' => $job->source_order_id,
                    ],
                    dedupKey: $dedupKey,
                );
            }
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning("Failed to notify provider for warranty job {$job->id}: " . $e->getMessage());
        }
    }

    private function authorizeWarrantyJobAccess(AuthenticatedActor $actor, ServiceWarrantyJob $job): void
    {
        if ($actor->isAdmin()) {
            return;
        }

        if (!$actor->organizationId || $job->provider_org_id !== $actor->organizationId) {
            throw new HttpException(403, 'Anda tidak memiliki akses pada pekerjaan garansi organisasi ini.');
        }

        if ($job->worker_id !== null && $job->worker_id !== $actor->id) {
            throw new HttpException(403, 'Pekerjaan garansi ini telah ditugaskan kepada teknisi lain.');
        }
    }

    /**
     * Notify After-Sales Service 08 of warranty job status update
     */
    private function notifyAfterSalesWarrantyStatus(\App\Models\ServiceWarrantyJob $job): void
    {
        try {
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

            $response = \Illuminate\Support\Facades\Http::withHeaders($headers)->timeout(3)->post("{$asUrl}/internal/v1/after-sales/cases/{$job->case_id}/external-update", [
                'target_service' => '05B',
                'external_id' => $job->id,
                'external_status' => $job->status,
                'purpose' => 'WARRANTY_JOB',
                'data' => [
                    'completion_evidence' => $job->completion_evidence,
                    'notes' => $job->notes,
                    'worker_name' => $job->worker_name,
                    'scheduled_date' => $job->scheduled_date,
                ],
            ]);
            if ($response->failed()) {
                \Illuminate\Support\Facades\Log::warning("After-sales external-update failed for warranty job {$job->id}", [
                    'case_id' => $job->case_id,
                    'status' => $response->status(),
                    'body' => mb_substr($response->body(), 0, 300),
                ]);
            }
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning("Failed to notify after-sales for warranty job {$job->id}: " . $e->getMessage());
        }
    }
}

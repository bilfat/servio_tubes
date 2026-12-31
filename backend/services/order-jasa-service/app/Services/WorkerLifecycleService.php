<?php

declare(strict_types=1);

namespace App\Services;

use App\Contracts\IdentityServiceClientInterface;
use App\Models\BookingActiveAssignment;
use App\Models\DiagnosisVersion;
use App\Models\ExecutionEvidence;
use App\Models\FollowupOrderDraft;
use App\Models\OrderAuditLog;
use App\Models\ServiceBooking;
use App\Models\ServiceExecution;
use App\Models\ServiceOrder;
use App\Models\ServiceOrderEvent;
use App\Models\ServicePartItem;
use App\Models\ServicePaymentObligation;
use App\Models\ServiceVisit;
use App\Models\ServiceWorkItem;
use App\Models\WorkerAssignmentAttempt;
use App\Support\AuthenticatedActor;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class WorkerLifecycleService
{
    private readonly NotificationClient $notificationClient;
    private readonly IdentityServiceClientInterface $identityClient;

    public function __construct(
        ?NotificationClient $notificationClient = null,
        ?IdentityServiceClientInterface $identityClient = null,
    ) {
        $this->notificationClient = $notificationClient ?? app(NotificationClient::class);
        $this->identityClient = $identityClient ?? app(IdentityServiceClientInterface::class);
    }

    private function resolveAttempt(string $taskId, bool $lock = false): WorkerAssignmentAttempt
    {
        $query = WorkerAssignmentAttempt::where(function ($q) use ($taskId) {
            $q->where('id', $taskId)
              ->orWhere('order_id', $taskId);
        })->orderByDesc('assigned_at')->orderByDesc('attempt_no');

        if ($lock) {
            $query->lockForUpdate();
        }

        $attempt = $query->first();

        if (!$attempt) {
            throw new HttpException(404, 'Tugas teknisi tidak ditemukan.');
        }

        return $attempt;
    }

    private function assertActiveAcceptedAttempt(AuthenticatedActor $actor, WorkerAssignmentAttempt $attempt): void
    {
        if (!$actor->isAdmin() && $attempt->worker_id !== $actor->id) {
            throw new HttpException(403, 'Akses ditolak. Anda bukan teknisi yang ditugaskan.');
        }

        if ($attempt->status !== 'ACCEPTED') {
            throw new HttpException(
                422,
                "Penugasan tidak dalam status aktif ACCEPTED (status saat ini: {$attempt->status})."
            );
        }

        $activeAssignment = BookingActiveAssignment::where('booking_id', $attempt->booking_id)
            ->lockForUpdate()
            ->first();

        if ($activeAssignment && (
            $activeAssignment->attempt_id !== $attempt->id ||
            (!$actor->isAdmin() && $activeAssignment->worker_id !== $actor->id)
        )) {
            throw new HttpException(
                403,
                'Penugasan ini sudah tidak aktif atau telah dialihkan ke teknisi lain.'
            );
        }
    }

    public function respondAssignment(
        AuthenticatedActor $actor,
        string $taskId,
        string $decision,
        ?string $reason = null,
        ?string $notes = null
    ): WorkerAssignmentAttempt {
        return DB::transaction(function () use ($actor, $taskId, $decision, $reason, $notes) {
            /** @var WorkerAssignmentAttempt $attempt */
            $attempt = $this->resolveAttempt($taskId, true);

            if (!$actor->isAdmin() && $attempt->worker_id !== $actor->id) {
                throw new HttpException(403, 'Anda tidak memiliki hak akses untuk merespons tugas ini.');
            }

            if ($attempt->status !== 'ASSIGNED') {
                throw new HttpException(422, "Tugas sudah berstatus {$attempt->status} dan tidak dapat direspons kembali.");
            }

            $activeAssignment = BookingActiveAssignment::where('booking_id', $attempt->booking_id)
                ->lockForUpdate()
                ->first();
            if ($activeAssignment && $activeAssignment->attempt_id !== $attempt->id) {
                throw new HttpException(409, 'Penugasan ini sudah tidak aktif.');
            }

            /** @var ServiceOrder $order */
            $order = ServiceOrder::where('id', $attempt->order_id)->lockForUpdate()->firstOrFail();
            $now = now();
            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;

            if ($attempt->response_due_at && $now->gt($attempt->response_due_at)) {
                $attempt->forceFill([
                    'status' => 'EXPIRED',
                    'expiry_reason' => 'RESPONSE_SLA_30MIN_EXCEEDED',
                    'updated_at' => $now,
                ])->save();
                BookingActiveAssignment::where('booking_id', $attempt->booking_id)->delete();
                if ($order->status === 'ASSIGNED_WAITING_WORKER') {
                    $order->forceFill([
                        'status' => 'PAID_WAITING_DISPATCH',
                        'phase' => 'WORKER_ASSIGNMENT_PENDING',
                        'version' => $order->version + 1,
                    ])->save();
                }
                throw new HttpException(422, 'Batas waktu respons penugasan (30 menit) telah berakhir.');
            }

            if (strtoupper($decision) === 'ACCEPT') {
                $attempt->forceFill([
                    'status' => 'ACCEPTED',
                    'accepted_at' => $now,
                    'version' => $attempt->version + 1,
                ])->save();

                BookingActiveAssignment::where('booking_id', $attempt->booking_id)
                    ->where('attempt_id', $attempt->id)
                    ->update([
                        'status' => 'ACCEPTED',
                        'updated_at' => $now,
                    ]);

                // Update ServiceVisit
                ServiceVisit::where('order_id', $order->id)->update([
                    'assignment_id' => $attempt->id,
                    'worker_id' => $actor->id,
                    'updated_at' => $now,
                ]);

                $order->forceFill([
                    'status' => 'WORKER_ACCEPTED',
                    'phase' => 'VISIT_PENDING',
                    'version' => $order->version + 1,
                ])->save();

                \App\Support\DomainEventLogger::recordOrderEvent(
                    orderId: $order->id,
                    sequenceNo: $nextSeq,
                    eventType: 'WORKER_ACCEPTED',
                    fromState: 'ASSIGNED_WAITING_WORKER',
                    toState: 'WORKER_ACCEPTED',
                    actorId: $actor->id,
                    actorType: $actor->role
                );

                \App\Support\DomainEventLogger::recordAuditLog(
                    actor: "{$actor->role}:{$actor->id}",
                    action: 'ACCEPT_TASK',
                    resource: "WorkerAssignmentAttempt:{$attempt->id}"
                );

                $this->notificationClient->dispatch(
                    recipientUserId: (string) $order->customer_id,
                    recipientRole: 'CUSTOMER',
                    category: 'ORDER',
                    eventType: 'order_jasa.worker.accepted',
                    title: 'Teknisi Menerima Tugas',
                    summary: "Teknisi telah menerima penugasan untuk pesanan {$order->order_no} dan bersiap menuju lokasi.",
                    targetRoute: "/orders/{$order->id}",
                    badgeLabel: null,
                    metadata: [
                        'order_id' => $order->id,
                        'order_no' => $order->order_no,
                        'attempt_id' => $attempt->id,
                        'worker_id' => $attempt->worker_id,
                    ],
                    dedupKey: "order_jasa:{$order->id}:worker_accepted:{$attempt->id}",
                );

                $providerOwnerId = $this->identityClient->getOrganizationOwnerUserId((string) $order->provider_org_id);
                if ($providerOwnerId) {
                    $this->notificationClient->dispatch(
                        recipientUserId: (string) $providerOwnerId,
                        recipientRole: 'PROVIDER',
                        category: 'ORDER',
                        eventType: 'order_jasa.worker.accepted.provider',
                        title: 'Teknisi Menerima Penugasan',
                        summary: "Teknisi menerima penugasan untuk pesanan {$order->order_no}.",
                        targetRoute: "/provider/orders/{$order->id}",
                        badgeLabel: 'Diterima',
                        metadata: [
                            'order_id' => $order->id,
                            'order_no' => $order->order_no,
                            'attempt_id' => $attempt->id,
                            'worker_id' => $attempt->worker_id,
                        ],
                        dedupKey: "order_jasa:{$order->id}:worker_accepted_provider:{$attempt->id}",
                    );
                }
            } else {
                // REJECT: safely keep rejection_reason_code <= 72 chars and preserve full text in rejection_notes
                $rawReason = trim((string) ($reason ?: 'WORKER_DECLINED'));
                $safeReasonCode = mb_substr($rawReason, 0, 72);
                $fullNotes = trim((string) ($notes ?? ''));
                if (mb_strlen($rawReason) > 72 && $fullNotes === '') {
                    $fullNotes = $rawReason;
                } elseif (mb_strlen($rawReason) > 72 && !str_contains($fullNotes, $rawReason)) {
                    $fullNotes = $rawReason . ' — ' . $fullNotes;
                }
                $attempt->forceFill([
                    'status' => 'REJECTED',
                    'rejected_at' => $now,
                    'rejection_reason_code' => $safeReasonCode,
                    'rejection_notes' => $fullNotes !== '' ? $fullNotes : null,
                    'version' => $attempt->version + 1,
                ])->save();

                // Delete active assignment to release lock
                BookingActiveAssignment::where('booking_id', $attempt->booking_id)->delete();

                // Revert order status so provider can reassign
                $order->forceFill([
                    'status' => 'PAID_WAITING_DISPATCH',
                    'phase' => 'WORKER_ASSIGNMENT_PENDING',
                    'version' => $order->version + 1,
                ])->save();

                \App\Support\DomainEventLogger::recordOrderEvent(
                    orderId: $order->id,
                    sequenceNo: $nextSeq,
                    eventType: 'WORKER_REJECTED',
                    fromState: 'ASSIGNED_WAITING_WORKER',
                    toState: 'PAID_WAITING_DISPATCH',
                    actorId: $actor->id,
                    actorType: $actor->role,
                    metadata: [
                        'reason' => $reason,
                        'notes' => $notes,
                    ]
                );

                \App\Support\DomainEventLogger::recordAuditLog(
                    actor: "{$actor->role}:{$actor->id}",
                    action: 'REJECT_TASK',
                    resource: "WorkerAssignmentAttempt:{$attempt->id}",
                    reason: $reason
                );

                $providerOwnerId = $this->identityClient->getOrganizationOwnerUserId((string) $order->provider_org_id);
                if ($providerOwnerId) {
                    $reasonLabel = $reason ? " Alasan: {$reason}." : '';
                    $this->notificationClient->dispatch(
                        recipientUserId: (string) $providerOwnerId,
                        recipientRole: 'PROVIDER',
                        category: 'ORDER',
                        eventType: 'order_jasa.worker.rejected.provider',
                        title: 'Teknisi Menolak Penugasan',
                        summary: "Penugasan pesanan {$order->order_no} ditolak teknisi dan kembali ke antrean penugasan.{$reasonLabel}",
                        targetRoute: "/provider/orders/{$order->id}",
                        badgeLabel: 'Perlu Reassign',
                        metadata: [
                            'order_id' => $order->id,
                            'order_no' => $order->order_no,
                            'attempt_id' => $attempt->id,
                            'worker_id' => $attempt->worker_id,
                            'reason' => $reason,
                        ],
                        dedupKey: "order_jasa:{$order->id}:worker_rejected_provider:{$attempt->id}",
                    );
                }
            }

            return $attempt;
        });
    }

    public function updateVisitStatus(AuthenticatedActor $actor, string $taskId, string $action): ServiceVisit
    {
        return DB::transaction(function () use ($actor, $taskId, $action) {
            /** @var WorkerAssignmentAttempt $attempt */
            $attempt = $this->resolveAttempt($taskId, true);

            $this->assertActiveAcceptedAttempt($actor, $attempt);

            /** @var ServiceOrder $order */
            $order = ServiceOrder::where('id', $attempt->order_id)->lockForUpdate()->firstOrFail();

            $allowedDiagStatuses = ['WORKER_ARRIVED', 'DIAGNOSIS_IN_PROGRESS', 'DIAGNOSIS_SUBMITTED'];
            if (!in_array($order->status, $allowedDiagStatuses, true)) {
                throw new HttpException(422, "Diagnosis tidak dapat dikirim atau direvisi pada status pesanan {$order->status}.");
            }

            /** @var ServiceVisit $visit */
            $visit = ServiceVisit::where('order_id', $order->id)->lockForUpdate()->firstOrFail();

            $actionUpper = strtoupper($action);
            $now = now();
            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;

            if ($actionUpper === 'OTW') {
                $visit->forceFill([
                    'status' => 'ON_THE_WAY',
                    'otw_at' => $now,
                    'version' => $visit->version + 1,
                ])->save();

                $fromStatus = $order->status;
                $order->forceFill([
                    'status' => 'WORKER_ON_THE_WAY',
                    'phase' => 'VISIT_IN_PROGRESS',
                    'version' => $order->version + 1,
                ])->save();

                \App\Support\DomainEventLogger::recordOrderEvent(
                    orderId: $order->id,
                    sequenceNo: $nextSeq,
                    eventType: 'VISIT_OTW',
                    fromState: $fromStatus,
                    toState: 'WORKER_ON_THE_WAY',
                    actorId: $actor->id,
                    actorType: $actor->role
                );

                $this->notificationClient->dispatch(
                    recipientUserId: (string) $order->customer_id,
                    recipientRole: 'CUSTOMER',
                    category: 'ORDER',
                    eventType: 'order_jasa.visit.otw',
                    title: 'Teknisi Menuju Lokasi',
                    summary: "Teknisi sedang dalam perjalanan menuju lokasi Anda untuk pesanan {$order->order_no}.",
                    targetRoute: "/tracking/service/{$order->id}",
                    badgeLabel: null,
                    metadata: [
                        'order_id' => $order->id,
                        'order_no' => $order->order_no,
                        'visit_id' => $visit->id,
                    ],
                    dedupKey: "order_jasa:{$order->id}:visit_otw",
                );
            } elseif ($actionUpper === 'ARRIVED') {
                $visit->forceFill([
                    'status' => 'ARRIVED',
                    'arrived_at' => $now,
                    'version' => $visit->version + 1,
                ])->save();

                $fromStatus = $order->status;
                $order->forceFill([
                    'status' => 'WORKER_ARRIVED',
                    'version' => $order->version + 1,
                ])->save();

                \App\Support\DomainEventLogger::recordOrderEvent(
                    orderId: $order->id,
                    sequenceNo: $nextSeq,
                    eventType: 'VISIT_ARRIVED',
                    fromState: $fromStatus,
                    toState: 'WORKER_ARRIVED',
                    actorId: $actor->id,
                    actorType: $actor->role
                );

                $this->notificationClient->dispatch(
                    recipientUserId: (string) $order->customer_id,
                    recipientRole: 'CUSTOMER',
                    category: 'ORDER',
                    eventType: 'order_jasa.visit.arrived',
                    title: 'Teknisi Telah Tiba',
                    summary: "Teknisi telah tiba di lokasi untuk pesanan {$order->order_no}.",
                    targetRoute: "/orders/{$order->id}",
                    badgeLabel: null,
                    metadata: [
                        'order_id' => $order->id,
                        'order_no' => $order->order_no,
                        'visit_id' => $visit->id,
                    ],
                    dedupKey: "order_jasa:{$order->id}:visit_arrived",
                );
            } elseif ($actionUpper === 'START_DIAGNOSIS') {
                $visit->forceFill([
                    'status' => 'DIAGNOSING',
                    'diagnosis_started_at' => $now,
                    'version' => $visit->version + 1,
                ])->save();

                $fromStatus = $order->status;
                $order->forceFill([
                    'status' => 'DIAGNOSIS_IN_PROGRESS',
                    'phase' => 'DIAGNOSIS_IN_PROGRESS',
                    'version' => $order->version + 1,
                ])->save();

                \App\Support\DomainEventLogger::recordOrderEvent(
                    orderId: $order->id,
                    sequenceNo: $nextSeq,
                    eventType: 'DIAGNOSIS_STARTED',
                    fromState: $fromStatus,
                    toState: 'DIAGNOSIS_IN_PROGRESS',
                    actorId: $actor->id,
                    actorType: $actor->role
                );
            } elseif ($actionUpper === 'START_EXECUTION') {
                if ($order->status === 'EXECUTION_IN_PROGRESS') {
                    return $visit;
                }
                if (!in_array($order->status, ['PRICE_APPROVED', 'CONSENT_APPROVED', 'DIAGNOSIS_APPROVED'], true)) {
                    throw new HttpException(422, "Pengerjaan fisik hanya dapat dimulai setelah rincian biaya disetujui (status saat ini: {$order->status}).");
                }

                $visit->forceFill([
                    'status' => 'EXECUTING',
                    'version' => $visit->version + 1,
                ])->save();

                $fromStatus = $order->status;
                $order->forceFill([
                    'status' => 'EXECUTION_IN_PROGRESS',
                    'phase' => 'EXECUTION_IN_PROGRESS',
                    'version' => $order->version + 1,
                ])->save();

                // Create or ensure ServiceExecution exists
                $existingExecution = ServiceExecution::where('order_id', $order->id)->first();
                if (!$existingExecution) {
                    $latestConsent = \App\Models\CustomerConsent::where('order_id', $order->id)->latest('created_at')->first();
                    $latestDiag = \App\Models\DiagnosisVersion::where('order_id', $order->id)->latest('version_no')->first();

                    ServiceExecution::forceCreate([
                        'id' => (string) Str::ulid(),
                        'order_id' => $order->id,
                        'visit_id' => $visit->id,
                        'diagnosis_version_id' => $latestDiag?->id,
                        'consent_id' => $latestConsent?->id,
                        'worker_id' => $visit->worker_id ?: $actor->id,
                        'status' => 'IN_PROGRESS',
                        'started_at' => $now,
                        'version' => 1,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                } else {
                    $existingExecution->forceFill([
                        'status' => 'IN_PROGRESS',
                        'started_at' => $existingExecution->started_at ?: $now,
                        'updated_at' => $now,
                    ])->save();
                }

                \App\Support\DomainEventLogger::recordOrderEvent(
                    orderId: $order->id,
                    sequenceNo: $nextSeq,
                    eventType: 'EXECUTION_STARTED',
                    fromState: $fromStatus,
                    toState: 'EXECUTION_IN_PROGRESS',
                    actorId: $actor->id,
                    actorType: $actor->role
                );

                \App\Support\DomainEventLogger::recordAuditLog(
                    actor: "{$actor->role}:{$actor->id}",
                    action: 'START_EXECUTION',
                    resource: "ServiceOrder:{$order->id}"
                );
            } else {
                throw new HttpException(422, "Aksi visit '{$action}' tidak dikenal.");
            }

            return $visit;
        });
    }

    public function submitDiagnosis(AuthenticatedActor $actor, string $taskId, array $payload): DiagnosisVersion
    {
        return DB::transaction(function () use ($actor, $taskId, $payload) {
            /** @var WorkerAssignmentAttempt $attempt */
            $attempt = $this->resolveAttempt($taskId, true);

            $this->assertActiveAcceptedAttempt($actor, $attempt);

            /** @var ServiceOrder $order */
            $order = ServiceOrder::where('id', $attempt->order_id)->lockForUpdate()->firstOrFail();

            $allowedDiagStatuses = ['WORKER_ARRIVED', 'DIAGNOSIS_IN_PROGRESS', 'DIAGNOSIS_SUBMITTED'];
            if (!in_array($order->status, $allowedDiagStatuses, true)) {
                throw new HttpException(422, "Diagnosis tidak dapat dikirim atau direvisi pada status pesanan {$order->status}.");
            }

            /** @var ServiceVisit $visit */
            $visit = ServiceVisit::where('order_id', $order->id)->lockForUpdate()->firstOrFail();

            $lastVersionNo = DiagnosisVersion::where('order_id', $order->id)->max('version_no') ?? 0;
            $newVersionNo = $lastVersionNo + 1;
            $diagId = (string) Str::ulid();

            // Calculate work subtotals (labor)
            $workSubtotal = 0;
            $rawWorkItems = $payload['work_items'] ?? [];
            foreach ($rawWorkItems as $item) {
                $qty = max(1, (int) ($item['quantity'] ?? $item['qty'] ?? 1));
                $price = max(0, (int) ($item['unit_price_idr'] ?? $item['unit_price'] ?? $item['price'] ?? 0));
                $workSubtotal += ($qty * $price);
            }

            // Calculate part subtotals (only PROVIDER_SUPPLIED adds to execution billing)
            $providerPartSubtotal = 0;
            $rawPartItems = $payload['part_items'] ?? $payload['spareparts'] ?? [];
            foreach ($rawPartItems as $item) {
                $sourceRaw = strtoupper((string) ($item['source'] ?? $item['part_source'] ?? 'PROVIDER_SUPPLIED'));
                if ($sourceRaw === 'PROVIDER' || $sourceRaw === 'PROVIDER_SUPPLIED') {
                    $qty = max(1, (int) ($item['quantity'] ?? $item['qty'] ?? 1));
                    $price = max(0, (int) ($item['unit_price_idr'] ?? $item['unit_price'] ?? $item['price'] ?? 0));
                    $providerPartSubtotal += ($qty * $price);
                }
            }

            $totalBase = $workSubtotal + $providerPartSubtotal;
            $now = now();
            $remoteDueAt = $now->copy()->addMinutes(30);

            // Create DiagnosisVersion
            $diagnosis = DiagnosisVersion::forceCreate([
                'id' => $diagId,
                'order_id' => $order->id,
                'visit_id' => $visit->id,
                'version_no' => $newVersionNo,
                'status' => 'SUBMITTED',
                'worker_id' => $actor->id,
                'initial_condition' => $payload['initial_condition'] ?? null,
                'findings' => (string) $payload['findings'],
                'suspected_cause' => $payload['suspected_cause'] ?? $payload['root_cause'] ?? null,
                'recommended_actions' => $payload['recommended_actions'] ?? $payload['action_plan'] ?? null,
                'safety_notes' => $payload['safety_notes'] ?? null,
                'diagnosis_photo_refs' => $payload['diagnosis_photo_refs'] ?? $payload['diagnosis_photos'] ?? null,
                'work_subtotal_idr' => $workSubtotal,
                'provider_part_subtotal_idr' => $providerPartSubtotal,
                'service_total_base_idr' => $totalBase,
                'currency' => 'IDR',
                'submitted_at' => $now,
                'published_to_customer_at' => $now,
                'remote_response_due_at' => $remoteDueAt,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            // Save work items
            $workItemMeta = [];
            $lineNo = 1;
            foreach ($rawWorkItems as $item) {
                $qty = max(1, (int) ($item['quantity'] ?? $item['qty'] ?? 1));
                $price = max(0, (int) ($item['unit_price_idr'] ?? $item['unit_price'] ?? $item['price'] ?? 0));
                $workTitle = !empty($item['item_name']) ? (string)$item['item_name'] : (!empty($item['title']) ? (string)$item['title'] : (!empty($item['name']) ? (string)$item['name'] : 'Jasa Perbaikan'));
                $currentLineNo = $lineNo++;
                $estimatedMinutes = isset($item['estimated_minutes']) && is_numeric($item['estimated_minutes'])
                    ? max(0, (int) $item['estimated_minutes'])
                    : (isset($item['estimated_duration_minutes']) && is_numeric($item['estimated_duration_minutes'])
                        ? max(0, (int) $item['estimated_duration_minutes'])
                        : null);
                if ($estimatedMinutes !== null) {
                    $workItemMeta[(string) $currentLineNo] = ['estimated_minutes' => $estimatedMinutes];
                }
                ServiceWorkItem::forceCreate([
                    'id' => (string) Str::ulid(),
                    'diagnosis_version_id' => $diagId,
                    'line_no' => $currentLineNo,
                    'name' => $workTitle,
                    'description' => $item['description'] ?? null,
                    'quantity' => $qty,
                    'unit' => $item['unit'] ?? 'item',
                    'unit_price_idr' => $price,
                    'subtotal_idr' => ($qty * $price),
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            // Save part items
            $partItemMeta = [];
            $partLineNo = 1;
            foreach ($rawPartItems as $item) {
                $sourceRaw = strtoupper((string) ($item['source'] ?? $item['part_source'] ?? 'PROVIDER_SUPPLIED'));
                $source = match ($sourceRaw) {
                    'CUSTOMER', 'CUSTOMER_SUPPLIED' => 'CUSTOMER_SUPPLIED',
                    'MERCHANT', 'SERVIO_MERCHANT', 'MERCHANT_05A' => 'SERVIO_MERCHANT',
                    default => 'PROVIDER_SUPPLIED',
                };
                $qty = max(1, (int) ($item['quantity'] ?? $item['qty'] ?? 1));
                $price = ($source === 'PROVIDER_SUPPLIED') ? max(0, (int) ($item['unit_price_idr'] ?? $item['unit_price'] ?? $item['price'] ?? 0)) : 0;
                $partTitle = !empty($item['part_name']) ? (string)$item['part_name'] : (!empty($item['name']) ? (string)$item['name'] : 'Sparepart');
                $currentPartLineNo = $partLineNo++;
                $sku = isset($item['sku']) && is_string($item['sku']) && trim($item['sku']) !== ''
                    ? trim($item['sku'])
                    : (isset($item['part_sku']) && is_string($item['part_sku']) && trim($item['part_sku']) !== ''
                        ? trim($item['part_sku'])
                        : null);
                if ($sku !== null) {
                    $partItemMeta[(string) $currentPartLineNo] = ['sku' => $sku];
                }

                ServicePartItem::forceCreate([
                    'id' => (string) Str::ulid(),
                    'diagnosis_version_id' => $diagId,
                    'line_no' => $currentPartLineNo,
                    'part_name' => $partTitle,
                    'specification' => $item['specification'] ?? null,
                    'source' => $source,
                    'quantity' => $qty,
                    'unit' => $item['unit'] ?? 'pcs',
                    'unit_price_idr' => $price,
                    'subtotal_idr' => ($qty * $price),
                    'availability_status' => $item['availability_status'] ?? 'NOT_CHECKED',
                    'compatibility_check_status' => $item['compatibility_check_status'] ?? 'NOT_CHECKED',
                    'worker_note' => $item['worker_note'] ?? null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            if (!empty($workItemMeta) || !empty($partItemMeta)) {
                $existingMeta = is_array($diagnosis->client_visibility_evidence_json)
                    ? $diagnosis->client_visibility_evidence_json
                    : [];
                if (!empty($workItemMeta)) {
                    $existingMeta['work_item_meta'] = $workItemMeta;
                }
                if (!empty($partItemMeta)) {
                    $existingMeta['part_item_meta'] = $partItemMeta;
                }
                $diagnosis->forceFill([
                    'client_visibility_evidence_json' => $existingMeta,
                ])->save();
            }

            // Update visit & order
            $visit->forceFill([
                'diagnosis_submitted_at' => $now,
                'version' => $visit->version + 1,
            ])->save();

            $fromStatus = $order->status;
            $order->forceFill([
                'status' => 'DIAGNOSIS_SUBMITTED',
                'phase' => 'CUSTOMER_CONSENT_PENDING',
                'version' => $order->version + 1,
            ])->save();

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            \App\Support\DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: 'DIAGNOSIS_SUBMITTED',
                fromState: $fromStatus,
                toState: 'DIAGNOSIS_SUBMITTED',
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'version_no' => $newVersionNo,
                    'work_subtotal_idr' => $workSubtotal,
                    'provider_part_subtotal_idr' => $providerPartSubtotal,
                    'service_total_base_idr' => $totalBase,
                ]
            );

            $this->notificationClient->dispatch(
                recipientUserId: (string) $order->customer_id,
                recipientRole: 'CUSTOMER',
                category: 'ORDER',
                eventType: 'order_jasa.diagnosis.submitted',
                title: 'Diagnosa & Biaya Siap Disetujui',
                summary: "Hasil diagnosa dan rincian biaya untuk pesanan {$order->order_no} siap ditinjau dan disetujui.",
                targetRoute: "/quotations/{$order->id}",
                badgeLabel: 'Perlu Aksi',
                metadata: [
                    'order_id' => $order->id,
                    'order_no' => $order->order_no,
                    'diagnosis_id' => $diagnosis->id,
                    'version_no' => $newVersionNo,
                    'total_base_idr' => $totalBase,
                ],
                dedupKey: "order_jasa:{$order->id}:diagnosis_v{$newVersionNo}",
            );

            return $diagnosis->load(['workItems', 'partItems']);
        });
    }

    public function finishExecution(
        AuthenticatedActor $actor,
        string $taskId,
        array $payload,
        ExecutionBillingService $billingService
    ): ServiceExecution {
        return DB::transaction(function () use ($actor, $taskId, $payload, $billingService) {
            /** @var WorkerAssignmentAttempt $attempt */
            $attempt = $this->resolveAttempt($taskId, true);

            $this->assertActiveAcceptedAttempt($actor, $attempt);

            /** @var ServiceOrder $order */
            $order = ServiceOrder::where('id', $attempt->order_id)->lockForUpdate()->firstOrFail();

            if ($order->status !== 'EXECUTION_IN_PROGRESS') {
                throw new HttpException(422, "Pekerjaan hanya dapat diselesaikan saat dalam status EXECUTION_IN_PROGRESS (status saat ini: {$order->status}).");
            }

            /** @var ServiceExecution $execution */
            $execution = ServiceExecution::where('order_id', $order->id)->lockForUpdate()->firstOrFail();

            // Validate mandatory evidence: BEFORE & AFTER photos
            $evidenceList = $payload['evidence'] ?? [];
            $hasBefore = false;
            $hasAfter = false;

            foreach ($evidenceList as $ev) {
                $type = strtoupper((string) ($ev['evidence_type'] ?? ''));
                if ($type === 'BEFORE') $hasBefore = true;
                if ($type === 'AFTER') $hasAfter = true;
            }

            if (!$hasBefore || !$hasAfter) {
                throw new HttpException(422, 'Bukti pengerjaan wajib menyertakan minimal 1 foto sebelum (BEFORE) dan 1 foto sesudah (AFTER).');
            }

            $now = now();

            // Persist execution metadata (notes, technical readings, & actual used spareparts log — decision A9)
            $executionMeta = is_array($execution->actual_part_usage_json)
                ? $execution->actual_part_usage_json
                : [];
            $explicitNotes = array_key_exists('notes', $payload) ? trim((string) ($payload['notes'] ?? '')) : '';
            $explicitExecNotes = array_key_exists('execution_notes', $payload) ? trim((string) ($payload['execution_notes'] ?? '')) : '';
            if ($explicitExecNotes !== '') {
                $executionMeta['execution_notes'] = $explicitExecNotes;
            }
            if ($explicitNotes !== '') {
                $executionMeta['notes'] = $explicitNotes;
            } elseif ($explicitExecNotes !== '' && empty($executionMeta['notes'])) {
                $executionMeta['notes'] = $explicitExecNotes;
            }
            if (isset($payload['actual_part_usage']) && is_array($payload['actual_part_usage'])) {
                $executionMeta['used_spareparts'] = array_values($payload['actual_part_usage']);
            } elseif (isset($payload['used_spareparts']) && is_array($payload['used_spareparts'])) {
                $executionMeta['used_spareparts'] = array_values($payload['used_spareparts']);
            }
            $techReadings = is_array($executionMeta['technical_readings'] ?? null)
                ? $executionMeta['technical_readings']
                : [];
            foreach (['voltage', 'current_ampere', 'freon_psi', 'output_temp'] as $readingKey) {
                if (array_key_exists($readingKey, $payload) && $payload[$readingKey] !== null && trim((string) $payload[$readingKey]) !== '') {
                    $value = trim((string) $payload[$readingKey]);
                    $techReadings[$readingKey] = $value;
                    $executionMeta[$readingKey] = $value;
                }
            }
            if (!empty($techReadings)) {
                $executionMeta['technical_readings'] = $techReadings;
            }

            // Update execution (reset proof_review_status if resubmitted after revision request)
            $execution->forceFill([
                'status' => 'WORKER_FINISHED',
                'proof_review_status' => 'PENDING',
                'finished_at' => $now,
                'summary' => $payload['summary'] ?? 'Pekerjaan servis telah selesai.',
                'test_result' => $payload['test_result'] ?? 'Pengujian fungsi berhasil normal.',
                'actual_part_usage_json' => !empty($executionMeta) ? $executionMeta : $execution->actual_part_usage_json,
                'completion_evidence_validated_at' => $now,
                'version' => $execution->version + 1,
            ])->save();

            // Save evidence items
            $ordinal = 1;
            foreach ($evidenceList as $ev) {
                $mediaRef = trim((string) ($ev['media_reference'] ?? ''));
                if ($mediaRef === '') {
                    throw new HttpException(422, 'Referensi media bukti pengerjaan (media_reference) wajib diisi.');
                }
                ExecutionEvidence::forceCreate([
                    'id' => (string) Str::ulid(),
                    'execution_id' => $execution->id,
                    'evidence_type' => strtoupper((string) ($ev['evidence_type'] ?? 'OTHER')),
                    'media_reference' => $mediaRef,
                    'sha256' => $ev['sha256'] ?? null,
                    'mime' => $ev['mime'] ?? 'image/jpeg',
                    'size_bytes' => $ev['size_bytes'] ?? null,
                    'capture_at' => $now,
                    'uploaded_by' => $actor->id,
                    'ordinal' => $ordinal++,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            // Generate execution billing invoice in Finance 06
            $billingService->generateExecutionBilling($order);

            // Transition order status
            $fromStatus = $order->status;
            $order->forceFill([
                'status' => 'WORKER_FINISHED',
                'phase' => 'PAYMENT_PENDING',
                'version' => $order->version + 1,
            ])->save();

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            \App\Support\DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: 'WORKER_FINISHED',
                fromState: $fromStatus,
                toState: 'WORKER_FINISHED',
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'summary' => $execution->summary,
                ]
            );

            $this->notificationClient->dispatch(
                recipientUserId: (string) $order->customer_id,
                recipientRole: 'CUSTOMER',
                category: 'ORDER',
                eventType: 'order_jasa.execution.finished',
                title: 'Pengerjaan Selesai — Cek Bukti & Bayar',
                summary: "Pekerjaan untuk pesanan {$order->order_no} telah selesai. Silakan cek bukti pengerjaan dan lakukan pembayaran.",
                targetRoute: "/proof/{$order->id}",
                badgeLabel: 'Perlu Aksi',
                metadata: [
                    'order_id' => $order->id,
                    'order_no' => $order->order_no,
                    'execution_id' => $execution->id,
                ],
                dedupKey: "order_jasa:{$order->id}:execution_finished",
            );

            return $execution->load('evidence');
        });
    }

    public function closeVisit(AuthenticatedActor $actor, string $taskId, ?string $reason = null): ServiceVisit
    {
        return DB::transaction(function () use ($actor, $taskId, $reason) {
            /** @var WorkerAssignmentAttempt $attempt */
            $attempt = $this->resolveAttempt($taskId, true);

            $this->assertActiveAcceptedAttempt($actor, $attempt);

            // Priority 4: Worker can only close visit after Finance is PAID or with recorded operational issue
            $executionObligation = \App\Models\ServicePaymentObligation::where('order_id', $attempt->order_id)
                ->where('purpose', 'SERVICE_EXECUTION')
                ->first();

            $isPaid = ($executionObligation === null)
                || in_array($executionObligation->state, ['PAID', 'NOT_REQUIRED'], true);

            $hasOperationalIssue = \App\Models\OperationalIssue::where('order_id', $attempt->order_id)
                ->where('status', 'OPEN')
                ->exists();

            if (!$isPaid && !$hasOperationalIssue) {
                throw new HttpException(422, 'Teknisi hanya dapat menutup kunjungan (close visit) setelah tagihan pengerjaan lunas dibayar atau telah dicatat kendala operasional pengerjaan.');
            }

            /** @var ServiceOrder $order */
            $order = ServiceOrder::where('id', $attempt->order_id)->lockForUpdate()->firstOrFail();

            // Validate that physical work is finished before closing visit
            $execution = ServiceExecution::where('order_id', $order->id)->first();
            if ($execution && $execution->status !== 'WORKER_FINISHED') {
                if (!$hasOperationalIssue) {
                    throw new HttpException(422, 'Teknisi hanya dapat menutup kunjungan setelah pekerjaan fisik diselesaikan (WORKER_FINISHED).');
                }
            }

            /** @var ServiceVisit $visit */
            $visit = ServiceVisit::where('order_id', $attempt->order_id)->lockForUpdate()->firstOrFail();

            $now = now();
            $fromStatus = $order->status;

            $visit->forceFill([
                'status' => 'CLOSED',
                'visit_closed_at' => $now,
                'visit_close_reason' => $reason ?: 'NORMAL_COMPLETION',
                'version' => $visit->version + 1,
            ])->save();

            $order->forceFill([
                'status' => 'VISIT_CLOSED',
                'version' => $order->version + 1,
            ])->save();

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            \App\Support\DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: 'VISIT_CLOSED',
                fromState: $fromStatus,
                toState: 'VISIT_CLOSED',
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'reason' => $reason ?: 'NORMAL_COMPLETION',
                ]
            );

            \App\Support\DomainEventLogger::recordAuditLog(
                actor: "{$actor->role}:{$actor->id}",
                action: 'CLOSE_VISIT',
                resource: "ServiceVisit:{$visit->id}",
                reason: $reason ?: 'NORMAL_COMPLETION'
            );

            $this->notificationClient->dispatch(
                recipientUserId: (string) $order->customer_id,
                recipientRole: 'CUSTOMER',
                category: 'ORDER',
                eventType: 'order_jasa.visit.closed',
                title: 'Kunjungan Servis Ditutup',
                summary: "Kunjungan servis untuk pesanan {$order->order_no} telah ditutup oleh teknisi. Anda dapat menyelesaikan pesanan sekarang.",
                targetRoute: "/orders/{$order->id}",
                badgeLabel: null,
                metadata: [
                    'order_id' => $order->id,
                    'order_no' => $order->order_no,
                    'visit_id' => $visit->id,
                ],
                dedupKey: "order_jasa:{$order->id}:visit_closed",
            );

            $providerOwnerId = $this->identityClient->getOrganizationOwnerUserId((string) $order->provider_org_id);
            if ($providerOwnerId) {
                $this->notificationClient->dispatch(
                    recipientUserId: (string) $providerOwnerId,
                    recipientRole: 'PROVIDER',
                    category: 'ORDER',
                    eventType: 'order_jasa.visit.closed.provider',
                    title: 'Kunjungan Teknisi Ditutup',
                    summary: "Teknisi telah menutup kunjungan untuk pesanan {$order->order_no}.",
                    targetRoute: "/provider/orders/{$order->id}",
                    badgeLabel: 'Kunjungan Tutup',
                    metadata: [
                        'order_id' => $order->id,
                        'order_no' => $order->order_no,
                        'visit_id' => $visit->id,
                    ],
                    dedupKey: "order_jasa:{$order->id}:visit_closed:prov",
                );
            }

            return $visit;
        });
    }

    public function updateLocation(AuthenticatedActor $actor, string $taskId, array $payload): ServiceVisit
    {
        return DB::transaction(function () use ($actor, $taskId, $payload) {
            $attempt = $this->resolveAttempt($taskId, true);

            $this->assertActiveAcceptedAttempt($actor, $attempt);

            /** @var ServiceOrder $order */
            $order = ServiceOrder::where('id', $attempt->order_id)->lockForUpdate()->firstOrFail();

            if (!in_array($order->status, ['WORKER_ON_THE_WAY', 'WORKER_ARRIVED'], true)) {
                throw new HttpException(422, "Lokasi GPS hanya dapat diperbarui saat dalam perjalanan atau tiba di lokasi (status saat ini: {$order->status}).");
            }

            /** @var ServiceVisit $visit */
            $visit = ServiceVisit::where('order_id', $order->id)->lockForUpdate()->firstOrFail();
            $now = now();

            $visit->forceFill([
                'last_worker_lat' => (float) $payload['latitude'],
                'last_worker_lng' => (float) $payload['longitude'],
                'last_location_at' => $now,
                'eta_minutes' => array_key_exists('eta_minutes', $payload) && $payload['eta_minutes'] !== null
                    ? (int) $payload['eta_minutes']
                    : $visit->eta_minutes,
                'distance_km' => array_key_exists('distance_km', $payload) && $payload['distance_km'] !== null
                    ? (float) $payload['distance_km']
                    : $visit->distance_km,
                'updated_at' => $now,
            ])->save();

            return $visit;
        });
    }

    public function reportDelay(
        AuthenticatedActor $actor,
        string $taskId,
        int $delayMinutes,
        string $reason,
    ): WorkerAssignmentAttempt {
        return DB::transaction(function () use ($actor, $taskId, $delayMinutes, $reason) {
            $attempt = $this->resolveAttempt($taskId, true);

            $this->assertActiveAcceptedAttempt($actor, $attempt);

            /** @var ServiceOrder $order */
            $order = ServiceOrder::where('id', $attempt->order_id)->lockForUpdate()->firstOrFail();

            if (!in_array($order->status, ['WORKER_ACCEPTED', 'WORKER_ON_THE_WAY'], true)) {
                throw new HttpException(422, "Laporan keterlambatan hanya tersedia sebelum teknisi tiba (status saat ini: {$order->status}).");
            }

            /** @var ServiceVisit $visit */
            $visit = ServiceVisit::where('order_id', $order->id)->lockForUpdate()->firstOrFail();
            $now = now();

            $updatedEta = $visit->eta_minutes !== null
                ? max(0, ((int) $visit->eta_minutes - (int) ($visit->delay_minutes ?? 0)) + $delayMinutes)
                : null;

            $visit->forceFill([
                'delay_minutes' => $delayMinutes,
                'delay_reason' => $reason,
                'delayed_at' => $now,
                'eta_minutes' => $updatedEta,
                'version' => $visit->version + 1,
                'updated_at' => $now,
            ])->save();

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            \App\Support\DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: 'VISIT_DELAYED',
                fromState: $order->status,
                toState: $order->status,
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'delay_minutes' => $delayMinutes,
                    'reason' => $reason,
                ]
            );

            \App\Support\DomainEventLogger::recordAuditLog(
                actor: "{$actor->role}:{$actor->id}",
                action: 'REPORT_VISIT_DELAY',
                resource: "ServiceVisit:{$visit->id}",
                reason: $reason
            );

            $this->notificationClient->dispatch(
                recipientUserId: (string) $order->customer_id,
                recipientRole: 'CUSTOMER',
                category: 'ORDER',
                eventType: 'order_jasa.visit.delayed',
                title: 'Keterlambatan Perjalanan Teknisi',
                summary: "Teknisi menginformasikan keterlambatan sekitar {$delayMinutes} menit untuk pesanan {$order->order_no}: {$reason}",
                targetRoute: "/tracking/service/{$order->id}",
                badgeLabel: 'Terlambat',
                metadata: [
                    'order_id' => $order->id,
                    'order_no' => $order->order_no,
                    'delay_minutes' => $delayMinutes,
                    'reason' => $reason,
                ],
                dedupKey: "order_jasa:{$order->id}:visit_delayed:cust:{$nextSeq}",
            );

            $ownerUserId = $this->identityClient->getOrganizationOwnerUserId((string) $order->provider_org_id);
            if ($ownerUserId) {
                $this->notificationClient->dispatch(
                    recipientUserId: $ownerUserId,
                    recipientRole: 'PROVIDER',
                    category: 'ORDER',
                    eventType: 'order_jasa.visit.delayed',
                    title: 'Teknisi Melaporkan Keterlambatan',
                    summary: "Teknisi pada pesanan {$order->order_no} melaporkan keterlambatan {$delayMinutes} menit: {$reason}",
                    targetRoute: "/provider/orders/{$order->id}",
                    badgeLabel: 'Terlambat',
                    metadata: [
                        'order_id' => $order->id,
                        'order_no' => $order->order_no,
                        'worker_id' => $attempt->worker_id,
                        'delay_minutes' => $delayMinutes,
                        'reason' => $reason,
                    ],
                    dedupKey: "order_jasa:{$order->id}:visit_delayed:prov:{$nextSeq}",
                );
            }

            return $attempt->fresh([
                'order.visit',
                'order.consents',
                'order.execution.evidences',
                'order.diagnosisVersions.workItems',
                'order.diagnosisVersions.partItems',
                'order.paymentObligations.attempts',
                'order.followupDraft',
                'order.events',
                'order.issues',
                'booking',
            ]);
        });
    }

    public function createFollowUpDraft(AuthenticatedActor $actor, string $taskId, array $payload): FollowupOrderDraft
    {
        return DB::transaction(function () use ($actor, $taskId, $payload) {
            $attempt = $this->resolveAttempt($taskId, true);

            $this->assertActiveAcceptedAttempt($actor, $attempt);

            /** @var ServiceOrder $order */
            $order = ServiceOrder::with('booking')->where('id', $attempt->order_id)->lockForUpdate()->firstOrFail();

            $allowedOriginStatuses = [
                'DIAGNOSIS_SUBMITTED',
                'CONSENT_APPROVED',
                'PRICE_APPROVED',
                'DIAGNOSIS_APPROVED',
                'VISIT_CLOSED',
            ];
            if (!in_array($order->status, $allowedOriginStatuses, true)) {
                throw new HttpException(
                    422,
                    "Draft order lanjutan tidak dapat dibuat pada pesanan berstatus {$order->status}."
                );
            }

            /** @var DiagnosisVersion|null $diagnosis */
            $diagnosis = DiagnosisVersion::where('order_id', $order->id)
                ->whereIn('status', ['SUBMITTED', 'APPROVED'])
                ->latest('version_no')
                ->first();

            if (!$diagnosis) {
                throw new HttpException(422, 'Draft order lanjutan hanya dapat dibuat setelah diagnosis awal dikirimkan.');
            }

            $existingActiveDraft = FollowupOrderDraft::where('origin_order_id', $order->id)
                ->whereIn('status', ['DRAFT', 'ACTIVATED'])
                ->lockForUpdate()
                ->first();

            if ($existingActiveDraft) {
                throw new HttpException(409, 'Draft atau order tindak lanjut sudah ada untuk pesanan ini.');
            }

            $now = now();

            // Auto-close origin visit if origin order is still open post-diagnosis
            if (in_array($order->status, ['DIAGNOSIS_SUBMITTED', 'CONSENT_APPROVED', 'PRICE_APPROVED', 'DIAGNOSIS_APPROVED'], true)) {
                /** @var ServiceVisit|null $visit */
                $visit = ServiceVisit::where('order_id', $order->id)->lockForUpdate()->first();
                if ($visit && $visit->status !== 'CLOSED') {
                    $visit->forceFill([
                        'status' => 'CLOSED',
                        'visit_closed_at' => $now,
                        'visit_close_reason' => 'FOLLOWUP_REQUIRED',
                        'version' => $visit->version + 1,
                        'updated_at' => $now,
                    ])->save();
                }

                $fromStatus = $order->status;
                $order->forceFill([
                    'status' => 'VISIT_CLOSED',
                    'phase' => 'FOLLOWUP_PENDING',
                    'version' => $order->version + 1,
                    'updated_at' => $now,
                ])->save();

                if ($order->booking) {
                    BookingActiveAssignment::where('booking_id', $order->booking->id)->delete();
                }

                $closeSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
                \App\Support\DomainEventLogger::recordOrderEvent(
                    orderId: $order->id,
                    sequenceNo: $closeSeq,
                    eventType: 'VISIT_CLOSED',
                    fromState: $fromStatus,
                    toState: 'VISIT_CLOSED',
                    actorId: $actor->id,
                    actorType: $actor->role,
                    metadata: ['reason' => 'FOLLOWUP_REQUIRED']
                );
            }

            $draftSnapshot = [
                'notes' => (string) $payload['notes'],
                'recommended_parts' => array_values((array) ($payload['recommended_parts'] ?? [])),
                'recommended_date' => $payload['recommended_date'] ?? null,
                'recommended_slot' => $payload['recommended_slot'] ?? null,
                'diagnosis_summary' => $diagnosis->findings,
                'proposed_by_worker_id' => $actor->id,
                'proposed_at' => $now->toIso8601String(),
            ];

            $draft = FollowupOrderDraft::forceCreate([
                'id' => (string) Str::ulid(),
                'origin_order_id' => $order->id,
                'customer_id' => $order->customer_id,
                'provider_org_id' => $order->provider_org_id,
                'diagnosis_version_id' => $diagnosis->id,
                'service_offering_id' => $order->service_offering_id,
                'draft_snapshot' => $draftSnapshot,
                'diagnosis_reuse_entitlement_hash' => hash('sha256', "followup:{$order->id}:{$diagnosis->id}"),
                'status' => 'DRAFT',
                'activated_order_id' => null,
                'eligibility_reason' => (string) ($payload['eligibility_reason'] ?? 'SPAREPART_OR_FOLLOWUP'),
                'expires_at' => $now->copy()->addDays(7),
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            \App\Support\DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: 'FOLLOWUP_DRAFT_PROPOSED',
                fromState: $order->status,
                toState: $order->status,
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'followup_draft_id' => $draft->id,
                    'eligibility_reason' => $draft->eligibility_reason,
                ]
            );

            \App\Support\DomainEventLogger::recordAuditLog(
                actor: "{$actor->role}:{$actor->id}",
                action: 'CREATE_FOLLOWUP_DRAFT',
                resource: "FollowupOrderDraft:{$draft->id}",
                reason: $draftSnapshot['notes']
            );

            $this->notificationClient->dispatch(
                recipientUserId: (string) $order->customer_id,
                recipientRole: 'CUSTOMER',
                category: 'ORDER',
                eventType: 'order_jasa.followup.proposed',
                title: 'Usulan Kunjungan Lanjutan (Bebas Biaya Survei Rp 0)',
                summary: "Teknisi mengajukan kunjungan lanjutan untuk pesanan {$order->order_no}. Pilih jadwal baru tanpa biaya survei.",
                targetRoute: "/orders/{$order->id}",
                badgeLabel: 'Lanjutan Rp 0',
                metadata: [
                    'order_id' => $order->id,
                    'order_no' => $order->order_no,
                    'followup_draft_id' => $draft->id,
                ],
                dedupKey: "order_jasa:{$order->id}:followup_proposed:cust:{$draft->id}",
            );

            $ownerUserId = $this->identityClient->getOrganizationOwnerUserId((string) $order->provider_org_id);
            if ($ownerUserId) {
                $this->notificationClient->dispatch(
                    recipientUserId: $ownerUserId,
                    recipientRole: 'PROVIDER',
                    category: 'ORDER',
                    eventType: 'order_jasa.followup.proposed',
                    title: 'Draft Order Lanjutan Diajukan Teknisi',
                    summary: "Teknisi mengajukan draft kunjungan lanjutan untuk pesanan {$order->order_no}.",
                    targetRoute: "/provider/orders/{$order->id}",
                    badgeLabel: 'Lanjutan',
                    metadata: [
                        'order_id' => $order->id,
                        'order_no' => $order->order_no,
                        'followup_draft_id' => $draft->id,
                    ],
                    dedupKey: "order_jasa:{$order->id}:followup_proposed:prov:{$draft->id}",
                );
            }

            return $draft;
        });
    }

    public function confirmFollowUpDraft(AuthenticatedActor $actor, string $orderId, array $payload): ServiceOrder
    {
        return DB::transaction(function () use ($actor, $orderId, $payload) {
            /** @var ServiceOrder|null $origin */
            $origin = ServiceOrder::with(['diagnosisVersions.workItems', 'diagnosisVersions.partItems', 'visit', 'booking.activeAssignment'])
                ->where(function ($q) use ($orderId) {
                    $q->where('id', $orderId)->orWhere('order_no', $orderId);
                })
                ->lockForUpdate()
                ->first();

            if (!$origin) {
                throw new HttpException(404, 'Pesanan jasa asal tidak ditemukan.');
            }

            if (!$actor->isAdmin() && $origin->customer_id !== $actor->id) {
                throw new HttpException(403, 'Anda tidak memiliki hak akses untuk mengonfirmasi tindak lanjut pesanan ini.');
            }

            /** @var FollowupOrderDraft|null $draft */
            $draft = FollowupOrderDraft::where('origin_order_id', $origin->id)
                ->lockForUpdate()
                ->latest('created_at')
                ->first();

            if (!$draft) {
                throw new HttpException(404, 'Draft order lanjutan tidak ditemukan untuk pesanan ini.');
            }

            if ($draft->status !== 'DRAFT') {
                throw new HttpException(409, 'Draft order lanjutan sudah dikonfirmasi atau tidak lagi aktif.');
            }

            $now = now();
            if ($draft->expires_at && $now->gt($draft->expires_at)) {
                $draft->forceFill([
                    'status' => 'EXPIRED',
                    'updated_at' => $now,
                ])->save();
                throw new HttpException(422, 'Draft order lanjutan telah kedaluwarsa.');
            }

            $scheduledStart = Carbon::parse((string) $payload['scheduled_start_at']);
            $scheduledEnd = !empty($payload['scheduled_end_at'])
                ? Carbon::parse((string) $payload['scheduled_end_at'])
                : $scheduledStart->copy()->addHours(2);

            $newOrderId = (string) Str::ulid();
            $newOrderNo = 'SO-' . date('Ymd') . '-' . strtoupper(Str::random(6));
            $draftSnapshot = is_array($draft->draft_snapshot) ? $draft->draft_snapshot : [];

            $newOrder = ServiceOrder::forceCreate([
                'id' => $newOrderId,
                'order_no' => $newOrderNo,
                'customer_id' => $origin->customer_id,
                'provider_org_id' => $origin->provider_org_id,
                'service_offering_id' => $draft->service_offering_id,
                'service_offering_version' => $origin->service_offering_version,
                'service_snapshot' => $origin->service_snapshot,
                'recipient_snapshot' => $origin->recipient_snapshot,
                'address_snapshot' => $origin->address_snapshot,
                'complaint_text' => (string) ($payload['notes'] ?? $draftSnapshot['notes'] ?? "Tindak lanjut order {$origin->order_no}"),
                'symptoms_json' => $origin->symptoms_json,
                'customer_media_refs' => $origin->customer_media_refs,
                'diagnosis_fee_idr' => 0,
                'diagnosis_fee_exemption_type' => 'FOLLOWUP_REUSE',
                'original_order_id' => $origin->id,
                'status' => 'PAID_WAITING_DISPATCH',
                'phase' => 'WORKER_ASSIGNMENT_PENDING',
                'provider_decision_status' => 'ACCEPTED',
                'provider_decision_at' => $now,
                'version' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            ServiceBooking::forceCreate([
                'id' => (string) Str::ulid(),
                'order_id' => $newOrderId,
                'customer_id' => $origin->customer_id,
                'provider_org_id' => $origin->provider_org_id,
                'scheduled_start_at' => $scheduledStart,
                'scheduled_end_at' => $scheduledEnd,
                'timezone' => 'Asia/Jakarta',
                'slot_reference' => null,
                'status' => 'CONFIRMED',
                'schedule_revision' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $newVisitId = (string) Str::ulid();
            ServiceVisit::forceCreate([
                'id' => $newVisitId,
                'order_id' => $newOrderId,
                'assignment_id' => null,
                'worker_id' => null,
                'status' => 'NOT_STARTED',
                'version' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            ServicePaymentObligation::forceCreate([
                'id' => (string) Str::ulid(),
                'order_id' => $newOrderId,
                'purpose' => 'DIAGNOSIS',
                'principal_idr' => 0,
                'currency' => 'IDR',
                'fee_snapshot' => [
                    'purpose' => 'DIAGNOSIS',
                    'labor_subtotal_idr' => 0,
                    'provider_part_subtotal_idr' => 0,
                    'execution_subtotal_idr' => 0,
                    'customer_platform_fee_idr' => 0,
                    'customer_total_idr' => 0,
                    'provider_commission_idr' => 0,
                    'provider_net_entitlement_idr' => 0,
                    'policy_name' => 'Follow-Up Bebas Biaya Survei (FOLLOWUP_REUSE)',
                    'policy_version' => null,
                    'policy_snapshot' => [],
                ],
                'state' => 'NOT_REQUIRED',
                'payment_due_at' => null,
                'version' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            // Copy DiagnosisVersion + workItems + partItems to the follow-up order
            /** @var DiagnosisVersion|null $sourceDiag */
            $sourceDiag = DiagnosisVersion::with(['workItems', 'partItems'])->find($draft->diagnosis_version_id);
            if ($sourceDiag) {
                $newDiagId = (string) Str::ulid();
                DiagnosisVersion::forceCreate([
                    'id' => $newDiagId,
                    'order_id' => $newOrderId,
                    'visit_id' => $newVisitId,
                    'version_no' => 1,
                    'status' => 'DRAFT',
                    'worker_id' => $sourceDiag->worker_id,
                    'initial_condition' => $sourceDiag->initial_condition,
                    'findings' => $sourceDiag->findings,
                    'suspected_cause' => $sourceDiag->suspected_cause,
                    'recommended_actions' => $sourceDiag->recommended_actions,
                    'safety_notes' => $sourceDiag->safety_notes,
                    'diagnosis_photo_refs' => $sourceDiag->diagnosis_photo_refs,
                    'work_subtotal_idr' => $sourceDiag->work_subtotal_idr,
                    'provider_part_subtotal_idr' => $sourceDiag->provider_part_subtotal_idr,
                    'service_total_base_idr' => $sourceDiag->service_total_base_idr,
                    'currency' => $sourceDiag->currency ?: 'IDR',
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                foreach ($sourceDiag->workItems as $w) {
                    ServiceWorkItem::forceCreate([
                        'id' => (string) Str::ulid(),
                        'diagnosis_version_id' => $newDiagId,
                        'line_no' => $w->line_no,
                        'name' => $w->name,
                        'description' => $w->description,
                        'quantity' => $w->quantity,
                        'unit' => $w->unit,
                        'unit_price_idr' => $w->unit_price_idr,
                        'subtotal_idr' => $w->subtotal_idr,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }

                foreach ($sourceDiag->partItems as $p) {
                    ServicePartItem::forceCreate([
                        'id' => (string) Str::ulid(),
                        'diagnosis_version_id' => $newDiagId,
                        'line_no' => $p->line_no,
                        'part_name' => $p->part_name,
                        'specification' => $p->specification,
                        'source' => $p->source,
                        'quantity' => $p->quantity,
                        'unit' => $p->unit,
                        'unit_price_idr' => $p->unit_price_idr,
                        'subtotal_idr' => $p->subtotal_idr,
                        'availability_status' => $p->availability_status,
                        'compatibility_check_status' => $p->compatibility_check_status,
                        'worker_note' => $p->worker_note,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }

            $draft->forceFill([
                'status' => 'ACTIVATED',
                'activated_order_id' => $newOrderId,
                'updated_at' => $now,
            ])->save();

            \App\Support\DomainEventLogger::recordOrderEvent(
                orderId: $newOrderId,
                sequenceNo: 1,
                eventType: 'ORDER_CREATED_FOLLOWUP',
                fromState: null,
                toState: 'PAID_WAITING_DISPATCH',
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'original_order_id' => $origin->id,
                    'followup_draft_id' => $draft->id,
                    'diagnosis_fee_idr' => 0,
                ]
            );

            $originSeq = ($origin->events()->max('sequence_no') ?? 0) + 1;
            \App\Support\DomainEventLogger::recordOrderEvent(
                orderId: $origin->id,
                sequenceNo: $originSeq,
                eventType: 'FOLLOWUP_ORDER_ACTIVATED',
                fromState: $origin->status,
                toState: $origin->status,
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'activated_order_id' => $newOrderId,
                    'followup_draft_id' => $draft->id,
                ]
            );

            \App\Support\DomainEventLogger::recordAuditLog(
                actor: "{$actor->role}:{$actor->id}",
                action: 'CONFIRM_FOLLOWUP_DRAFT',
                resource: "FollowupOrderDraft:{$draft->id}",
                reason: "Customer confirmed follow-up order {$newOrderNo}"
            );

            $ownerUserId = $this->identityClient->getOrganizationOwnerUserId((string) $origin->provider_org_id);
            if ($ownerUserId) {
                $this->notificationClient->dispatch(
                    recipientUserId: $ownerUserId,
                    recipientRole: 'PROVIDER',
                    category: 'ORDER',
                    eventType: 'order_jasa.followup.confirmed',
                    title: 'Jadwal Kunjungan Lanjutan Dikonfirmasi Pelanggan',
                    summary: "Pelanggan menjadwalkan kunjungan lanjutan ({$newOrderNo}). Silakan tugaskan teknisi.",
                    targetRoute: "/provider/orders/{$newOrderId}",
                    badgeLabel: 'Siap Dispatch',
                    metadata: [
                        'order_id' => $newOrderId,
                        'order_no' => $newOrderNo,
                        'origin_order_id' => $origin->id,
                    ],
                    dedupKey: "order_jasa:{$newOrderId}:followup_confirmed:prov",
                );
            }

            $previousWorkerId = $origin->visit?->worker_id
                ?? $origin->booking?->activeAssignment?->worker_id
                ?? ($draftSnapshot['proposed_by_worker_id'] ?? null);

            if ($previousWorkerId) {
                $this->notificationClient->dispatch(
                    recipientUserId: (string) $previousWorkerId,
                    recipientRole: 'WORKER_TECHNICIAN',
                    category: 'ORDER',
                    eventType: 'order_jasa.followup.confirmed',
                    title: 'Pelanggan Mengonfirmasi Kunjungan Lanjutan',
                    summary: "Pelanggan menyetujui kunjungan lanjutan dari pesanan {$origin->order_no} ({$newOrderNo}).",
                    targetRoute: "/worker/jobs/{$newOrderId}",
                    badgeLabel: null,
                    metadata: [
                        'order_id' => $newOrderId,
                        'order_no' => $newOrderNo,
                        'origin_order_id' => $origin->id,
                    ],
                    dedupKey: "order_jasa:{$newOrderId}:followup_confirmed:worker",
                );
            }

            return $newOrder;
        });
    }
}

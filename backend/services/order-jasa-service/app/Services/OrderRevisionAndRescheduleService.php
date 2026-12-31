<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\BookingScheduleRevision;
use App\Models\DiagnosisVersion;
use App\Models\ServiceBooking;
use App\Models\ServiceExecution;
use App\Models\ServiceOrder;
use App\Models\ServicePartItem;
use App\Models\ServiceVisit;
use App\Support\AuthenticatedActor;
use App\Support\DomainEventLogger;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class OrderRevisionAndRescheduleService
{
    public function __construct(
        private readonly NotificationClient $notificationClient,
    ) {}

    public function proposeReschedule(AuthenticatedActor $actor, string $orderId, array $payload): BookingScheduleRevision
    {
        return DB::transaction(function () use ($actor, $orderId, $payload) {
            /** @var ServiceOrder|null $order */
            $order = ServiceOrder::with(['booking.activeAssignment.attempt'])->where('id', $orderId)->lockForUpdate()->first();
            if (!$order) {
                throw new HttpException(404, 'Pesanan jasa tidak ditemukan.');
            }

            $activeWorkerId = $order->booking?->activeAssignment?->attempt?->worker_id;
            $isAllowed = $actor->isAdmin()
                || ($actor->isProvider() && $order->provider_org_id === $actor->organizationId)
                || ($actor->isWorker() && $activeWorkerId === $actor->id);

            if (!$isAllowed) {
                throw new HttpException(403, 'Hanya penyedia jasa atau teknisi yang ditugaskan yang dapat mengajukan jadwal ulang.');
            }

            $blockedStatuses = [
                'COMPLETED', 'CANCELLED', 'WORKER_ON_THE_WAY', 'WORKER_OTW', 'WORKER_ARRIVED',
                'DIAGNOSIS_IN_PROGRESS', 'DIAGNOSIS_SUBMITTED', 'EXECUTION_IN_PROGRESS',
                'WORKER_FINISHED', 'EXECUTION_PAID', 'VISIT_CLOSED',
            ];
            if (in_array($order->status, $blockedStatuses, true)) {
                throw new HttpException(422, "Pesanan berstatus {$order->status} tidak dapat dijadwalkan ulang.");
            }

            /** @var ServiceBooking|null $booking */
            $booking = $order->booking()->lockForUpdate()->first();
            if (!$booking) {
                throw new HttpException(422, 'Data jadwal pesanan tidak ditemukan.');
            }

            $newStart = Carbon::parse((string) $payload['new_start_at'])->utc();
            $newEnd = !empty($payload['new_end_at'])
                ? Carbon::parse((string) $payload['new_end_at'])->utc()
                : $newStart->copy()->addHours(2);

            if ($newEnd->lte($newStart)) {
                throw new HttpException(422, 'Waktu selesai jadwal baru harus lebih besar dari waktu mulai.');
            }

            $now = now();
            // Supersede any existing pending revision
            BookingScheduleRevision::where('booking_id', $booking->id)
                ->where('status', 'PENDING')
                ->update(['status' => 'SUPERSEDED', 'updated_at' => $now]);

            $nextNo = ((int) BookingScheduleRevision::where('booking_id', $booking->id)->max('revision_no')) + 1;
            $proposerType = $actor->isWorker() ? 'WORKER' : ($actor->isProvider() ? 'PROVIDER' : 'ADMIN');

            $revision = BookingScheduleRevision::forceCreate([
                'id' => (string) Str::ulid(),
                'booking_id' => $booking->id,
                'revision_no' => $nextNo,
                'proposed_by_type' => $proposerType,
                'proposed_by_id' => $actor->id,
                'old_start_at' => $booking->scheduled_start_at,
                'old_end_at' => $booking->scheduled_end_at,
                'new_start_at' => $newStart,
                'new_end_at' => $newEnd,
                'reason' => trim((string) $payload['reason']),
                'status' => 'PENDING',
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: 'RESCHEDULE_PROPOSED',
                fromState: $order->status,
                toState: $order->status,
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'revision_id' => $revision->id,
                    'revision_no' => $nextNo,
                    'new_start_at' => $newStart->toIso8601String(),
                    'new_end_at' => $newEnd->toIso8601String(),
                    'reason' => $revision->reason,
                ]
            );

            $this->notificationClient->dispatch(
                recipientUserId: (string) $order->customer_id,
                recipientRole: 'CUSTOMER',
                category: 'ORDER',
                eventType: 'order_jasa.reschedule.proposed',
                title: 'Usulan Jadwal Ulang Kunjungan',
                summary: "Mitra mengajukan jadwal ulang untuk pesanan {$order->order_no}. Mohon konfirmasi.",
                targetRoute: "/orders/{$order->id}",
                badgeLabel: 'Perlu Konfirmasi',
                metadata: [
                    'order_id' => $order->id,
                    'revision_id' => $revision->id,
                ],
                dedupKey: "order_jasa:{$order->id}:reschedule_proposed:{$revision->id}",
            );

            return $revision;
        });
    }

    public function respondReschedule(AuthenticatedActor $actor, string $orderId, string $decision, ?string $notes = null): BookingScheduleRevision
    {
        return DB::transaction(function () use ($actor, $orderId, $decision, $notes) {
            /** @var ServiceOrder|null $order */
            $order = ServiceOrder::with('booking')->where('id', $orderId)->lockForUpdate()->first();
            if (!$order) {
                throw new HttpException(404, 'Pesanan jasa tidak ditemukan.');
            }
            if (!$actor->isAdmin() && $order->customer_id !== $actor->id) {
                throw new HttpException(403, 'Hanya pelanggan pemilik pesanan yang dapat merespons jadwal ulang.');
            }

            /** @var ServiceBooking|null $booking */
            $booking = $order->booking()->lockForUpdate()->first();
            if (!$booking) {
                throw new HttpException(422, 'Data jadwal pesanan tidak ditemukan.');
            }

            /** @var BookingScheduleRevision|null $revision */
            $revision = BookingScheduleRevision::where('booking_id', $booking->id)
                ->where('status', 'PENDING')
                ->latest('revision_no')
                ->lockForUpdate()
                ->first();

            if (!$revision) {
                throw new HttpException(404, 'Tidak ada usulan jadwal ulang yang menunggu konfirmasi.');
            }

            $now = now();
            $normalizedDecision = strtoupper(trim($decision));
            if (!in_array($normalizedDecision, ['ACCEPTED', 'REJECTED'], true)) {
                throw new HttpException(422, 'Keputusan jadwal ulang harus ACCEPTED atau REJECTED.');
            }

            $revision->forceFill([
                'status' => $normalizedDecision,
                'customer_decided_at' => $now,
                'customer_decision_notes' => $notes ? trim($notes) : null,
                'updated_at' => $now,
            ])->save();

            if ($normalizedDecision === 'ACCEPTED') {
                $booking->forceFill([
                    'scheduled_start_at' => $revision->new_start_at,
                    'scheduled_end_at' => $revision->new_end_at,
                    'schedule_revision' => ((int) $booking->schedule_revision) + 1,
                    'updated_at' => $now,
                ])->save();
            }
            // If REJECTED: old schedule stays untouched (order continues per user decision A6).

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: $normalizedDecision === 'ACCEPTED' ? 'RESCHEDULE_ACCEPTED' : 'RESCHEDULE_REJECTED',
                fromState: $order->status,
                toState: $order->status,
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'revision_id' => $revision->id,
                    'decision' => $normalizedDecision,
                    'notes' => $notes,
                ]
            );

            $activeWorkerId = $order->booking?->activeAssignment?->worker_id;
            if ($activeWorkerId) {
                $this->notificationClient->dispatch(
                    recipientUserId: (string) $activeWorkerId,
                    recipientRole: 'WORKER_TECHNICIAN',
                    category: 'ORDER',
                    eventType: $normalizedDecision === 'ACCEPTED' ? 'order_jasa.reschedule.accepted' : 'order_jasa.reschedule.rejected',
                    title: $normalizedDecision === 'ACCEPTED' ? 'Jadwal Ulang Disetujui Pelanggan' : 'Jadwal Ulang Ditolak Pelanggan',
                    summary: $normalizedDecision === 'ACCEPTED'
                        ? "Pelanggan menyetujui jadwal baru untuk pesanan {$order->order_no}."
                        : "Pelanggan menolak jadwal ulang untuk pesanan {$order->order_no}. Jadwal awal tetap berlaku.",
                    targetRoute: "/worker/jobs/{$order->id}",
                    badgeLabel: null,
                    metadata: ['order_id' => $order->id, 'revision_id' => $revision->id],
                    dedupKey: "order_jasa:{$order->id}:reschedule_decided:{$revision->id}:worker",
                );
            }

            return $revision;
        });
    }

    /**
     * Customer directly updates sparepart source while diagnosis awaits consent (decision A5).
     * Immediately recalculates totals and keeps status DIAGNOSIS_SUBMITTED.
     */
    public function updateDiagnosisPartSource(AuthenticatedActor $actor, string $orderId, string $partId, string $source, ?int $unitPriceIdr = null): DiagnosisVersion
    {
        return DB::transaction(function () use ($actor, $orderId, $partId, $source, $unitPriceIdr) {
            /** @var ServiceOrder|null $order */
            $order = ServiceOrder::where('id', $orderId)->lockForUpdate()->first();
            if (!$order) {
                throw new HttpException(404, 'Pesanan jasa tidak ditemukan.');
            }
            if (!$actor->isAdmin() && $order->customer_id !== $actor->id) {
                throw new HttpException(403, 'Hanya pelanggan pemilik pesanan yang dapat mengubah sumber suku cadang.');
            }
            if ($order->status !== 'DIAGNOSIS_SUBMITTED') {
                throw new HttpException(422, 'Sumber suku cadang hanya dapat diubah saat menunggu persetujuan diagnosis.');
            }

            /** @var DiagnosisVersion|null $diagnosis */
            $diagnosis = DiagnosisVersion::with(['workItems', 'partItems'])
                ->where('order_id', $order->id)
                ->where('status', 'SUBMITTED')
                ->latest('version_no')
                ->lockForUpdate()
                ->first();

            if (!$diagnosis) {
                throw new HttpException(404, 'Diagnosis aktif tidak ditemukan.');
            }

            /** @var ServicePartItem|null $part */
            $part = $diagnosis->partItems->firstWhere('id', $partId);
            if (!$part) {
                throw new HttpException(404, 'Item suku cadang tidak ditemukan pada diagnosis aktif.');
            }

            $normalizedSource = match (strtoupper(trim($source))) {
                'CUSTOMER', 'CUSTOMER_OWN', 'CUSTOMER_SUPPLIED' => 'CUSTOMER_SUPPLIED',
                'MERCHANT', 'MERCHANT_05A', 'SERVIO_MERCHANT' => 'SERVIO_MERCHANT',
                default => 'PROVIDER_SUPPLIED',
            };

            $now = now();
            // Per decision A2: SERVIO_MERCHANT and CUSTOMER_SUPPLIED are Rp0 on the service invoice.
            // Keep original provider unit price in meta if switching back to PROVIDER_SUPPLIED.
            $diagMeta = is_array($diagnosis->client_visibility_evidence_json) ? $diagnosis->client_visibility_evidence_json : [];
            $savedPrices = is_array($diagMeta['original_provider_part_prices'] ?? null) ? $diagMeta['original_provider_part_prices'] : [];
            if ($part->source === 'PROVIDER_SUPPLIED' && (int) $part->unit_price_idr > 0) {
                $savedPrices[$part->id] = (int) $part->unit_price_idr;
            }
            $newUnitPrice = 0;
            if ($normalizedSource === 'PROVIDER_SUPPLIED') {
                $newUnitPrice = $unitPriceIdr !== null && $unitPriceIdr >= 0
                    ? $unitPriceIdr
                    : (int) ($savedPrices[$part->id] ?? $part->unit_price_idr ?? 0);
            }

            $qty = max(1, (int) $part->quantity);
            $part->forceFill([
                'source' => $normalizedSource,
                'unit_price_idr' => $newUnitPrice,
                'subtotal_idr' => $qty * $newUnitPrice,
                'updated_at' => $now,
            ])->save();

            // Recalculate totals from persisted items
            $diagnosis->load(['workItems', 'partItems']);
            $workSubtotal = (int) $diagnosis->workItems->sum('subtotal_idr');
            $providerPartSubtotal = (int) $diagnosis->partItems
                ->where('source', 'PROVIDER_SUPPLIED')
                ->sum('subtotal_idr');

            $diagMeta['original_provider_part_prices'] = $savedPrices;
            $diagnosis->forceFill([
                'work_subtotal_idr' => $workSubtotal,
                'provider_part_subtotal_idr' => $providerPartSubtotal,
                'service_total_base_idr' => $workSubtotal + $providerPartSubtotal,
                'client_visibility_evidence_json' => $diagMeta,
                'remote_response_due_at' => $now->copy()->addMinutes(30),
                'updated_at' => $now,
            ])->save();

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: 'DIAGNOSIS_PART_SOURCE_UPDATED',
                fromState: $order->status,
                toState: $order->status,
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'part_id' => $part->id,
                    'part_name' => $part->part_name,
                    'source' => $normalizedSource,
                    'new_grand_total_idr' => $workSubtotal + $providerPartSubtotal,
                ]
            );

            return $diagnosis->fresh(['workItems', 'partItems']);
        });
    }

    /**
     * Customer requests diagnosis/quotation revision directly back to Technician (decision A4).
     */
    public function requestDiagnosisRevision(AuthenticatedActor $actor, string $orderId, string $notes): DiagnosisVersion
    {
        return DB::transaction(function () use ($actor, $orderId, $notes) {
            /** @var ServiceOrder|null $order */
            $order = ServiceOrder::where('id', $orderId)->lockForUpdate()->first();
            if (!$order) {
                throw new HttpException(404, 'Pesanan jasa tidak ditemukan.');
            }
            if (!$actor->isAdmin() && $order->customer_id !== $actor->id) {
                throw new HttpException(403, 'Hanya pelanggan pemilik pesanan yang dapat meminta revisi penawaran.');
            }
            if ($order->status !== 'DIAGNOSIS_SUBMITTED') {
                throw new HttpException(422, 'Revisi penawaran hanya dapat diminta saat status DIAGNOSIS_SUBMITTED.');
            }

            /** @var DiagnosisVersion|null $diagnosis */
            $diagnosis = DiagnosisVersion::where('order_id', $order->id)
                ->where('status', 'SUBMITTED')
                ->latest('version_no')
                ->lockForUpdate()
                ->first();

            if (!$diagnosis) {
                throw new HttpException(404, 'Diagnosis aktif tidak ditemukan.');
            }

            $now = now();
            $trimmedNotes = trim($notes);
            $diagnosis->forceFill([
                'status' => 'REVISION_REQUESTED',
                'revision_notes' => $trimmedNotes,
                'revision_requested_at' => $now,
                'revision_requested_by' => $actor->id,
                'updated_at' => $now,
            ])->save();

            /** @var ServiceVisit|null $visit */
            $visit = ServiceVisit::where('order_id', $order->id)->lockForUpdate()->first();
            if ($visit) {
                $visit->forceFill([
                    'status' => 'DIAGNOSING',
                    'version' => $visit->version + 1,
                ])->save();
            }

            $fromStatus = $order->status;
            $order->forceFill([
                'status' => 'DIAGNOSIS_IN_PROGRESS',
                'phase' => 'DIAGNOSIS_IN_PROGRESS',
                'version' => $order->version + 1,
            ])->save();

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: 'DIAGNOSIS_REVISION_REQUESTED',
                fromState: $fromStatus,
                toState: 'DIAGNOSIS_IN_PROGRESS',
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'diagnosis_version_id' => $diagnosis->id,
                    'notes' => $trimmedNotes,
                ]
            );

            if ($visit?->worker_id) {
                $this->notificationClient->dispatch(
                    recipientUserId: (string) $visit->worker_id,
                    recipientRole: 'WORKER_TECHNICIAN',
                    category: 'ORDER',
                    eventType: 'order_jasa.diagnosis.revision_requested',
                    title: 'Pelanggan Meminta Revisi Penawaran',
                    summary: "Pelanggan meminta revisi diagnosis untuk pesanan {$order->order_no}: {$trimmedNotes}",
                    targetRoute: "/worker/jobs/{$order->id}",
                    badgeLabel: 'Perlu Revisi',
                    metadata: ['order_id' => $order->id, 'notes' => $trimmedNotes],
                    dedupKey: "order_jasa:{$order->id}:diag_rev:{$diagnosis->id}",
                );
            }

            return $diagnosis;
        });
    }

    /**
     * Customer requests proof/work revision directly back to Technician (decision A4).
     */
    public function requestProofRevision(AuthenticatedActor $actor, string $orderId, string $notes): ServiceExecution
    {
        return DB::transaction(function () use ($actor, $orderId, $notes) {
            /** @var ServiceOrder|null $order */
            $order = ServiceOrder::where('id', $orderId)->lockForUpdate()->first();
            if (!$order) {
                throw new HttpException(404, 'Pesanan jasa tidak ditemukan.');
            }
            if (!$actor->isAdmin() && $order->customer_id !== $actor->id) {
                throw new HttpException(403, 'Hanya pelanggan pemilik pesanan yang dapat meminta revisi bukti pengerjaan.');
            }

            $allowed = ['WORKER_FINISHED', 'EXECUTION_PAID', 'VISIT_CLOSED'];
            if (!in_array($order->status, $allowed, true)) {
                throw new HttpException(422, "Revisi bukti pengerjaan tidak tersedia pada status {$order->status}.");
            }

            /** @var ServiceExecution|null $execution */
            $execution = ServiceExecution::where('order_id', $order->id)->lockForUpdate()->first();
            if (!$execution) {
                throw new HttpException(404, 'Data pengerjaan tidak ditemukan.');
            }

            $now = now();
            $trimmedNotes = trim($notes);
            $execution->forceFill([
                'status' => 'IN_PROGRESS',
                'proof_review_status' => 'REVISION_REQUESTED',
                'revision_notes' => $trimmedNotes,
                'revision_requested_at' => $now,
                'revision_requested_by' => $actor->id,
                'version' => $execution->version + 1,
            ])->save();

            // Re-open visit if it was closed so worker can submit revised evidence
            /** @var ServiceVisit|null $visit */
            $visit = ServiceVisit::where('order_id', $order->id)->lockForUpdate()->first();
            if ($visit) {
                $visit->forceFill([
                    'status' => 'EXECUTING',
                    'visit_closed_at' => null,
                    'version' => $visit->version + 1,
                ])->save();
            }

            $fromStatus = $order->status;
            $order->forceFill([
                'status' => 'EXECUTION_IN_PROGRESS',
                'phase' => 'EXECUTION_IN_PROGRESS',
                'version' => $order->version + 1,
            ])->save();

            $nextSeq = ($order->events()->max('sequence_no') ?? 0) + 1;
            DomainEventLogger::recordOrderEvent(
                orderId: $order->id,
                sequenceNo: $nextSeq,
                eventType: 'PROOF_REVISION_REQUESTED',
                fromState: $fromStatus,
                toState: 'EXECUTION_IN_PROGRESS',
                actorId: $actor->id,
                actorType: $actor->role,
                metadata: [
                    'execution_id' => $execution->id,
                    'notes' => $trimmedNotes,
                ]
            );

            if ($execution->worker_id) {
                $this->notificationClient->dispatch(
                    recipientUserId: (string) $execution->worker_id,
                    recipientRole: 'WORKER_TECHNICIAN',
                    category: 'ORDER',
                    eventType: 'order_jasa.proof.revision_requested',
                    title: 'Pelanggan Meminta Revisi Bukti Kerja',
                    summary: "Pelanggan meminta perbaikan/foto bukti baru untuk pesanan {$order->order_no}: {$trimmedNotes}",
                    targetRoute: "/worker/jobs/{$order->id}",
                    badgeLabel: 'Perlu Revisi',
                    metadata: ['order_id' => $order->id, 'notes' => $trimmedNotes],
                    dedupKey: "order_jasa:{$order->id}:proof_rev:{$execution->id}:{$now->timestamp}",
                );
            }

            return $execution->fresh('evidences');
        });
    }
}

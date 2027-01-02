<?php

declare(strict_types=1);

namespace App\Domain\AfterSales\Decisions;

use App\Domain\AfterSales\Notifications\NotificationClient;
use App\Models\AfterSalesCase;
use App\Models\CaseEvent;
use App\Models\CaseResolution;
use App\Models\CustomerSolutionConsent;
use App\Models\OutboxEvent;
use App\Models\SolutionProposal;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use RuntimeException;

class DecisionService
{
    protected NotificationClient $notificationClient;

    public function __construct(
        ?NotificationClient $notificationClient = null
    ) {
        $this->notificationClient = $notificationClient ?? app(NotificationClient::class);
    }

    public function handleBusinessDecision(
        string $caseId,
        string $businessOrgId,
        string $actorId,
        string $action, // ACCEPT_INITIAL, REJECT_WITH_REASON, PROPOSE_ALTERNATIVE, REQUEST_EVIDENCE, REQUEST_SCHEDULE_REVISION
        ?string $alternativeSolution = null,
        ?string $reason = null,
        int $expectedCaseVersion = 1,
        ?array $suggestedSchedules = null
    ): AfterSalesCase {
        $action = strtoupper($action);

        return DB::transaction(function () use (
            $caseId,
            $businessOrgId,
            $actorId,
            $action,
            $alternativeSolution,
            $reason,
            $expectedCaseVersion,
            $suggestedSchedules
        ) {
            /** @var AfterSalesCase $case */
            $case = AfterSalesCase::where('id', $caseId)
                ->where('owner_org_id', $businessOrgId)
                ->lockForUpdate()
                ->firstOrFail();

            // Optimistic concurrency check
            if ($case->version !== $expectedCaseVersion) {
                throw new RuntimeException("Terjadi konflik versi kasus (Stale Case Version). Muat ulang halaman dan coba lagi.");
            }

            if (in_array($case->main_status, ['COMPLETED', 'REJECTED', 'CANCELLED'], true)) {
                throw new InvalidArgumentException("Kasus yang sudah berstatus '{$case->main_status}' tidak dapat diproses lagi.");
            }

            if ($case->main_status === 'IN_RESOLUTION') {
                throw new InvalidArgumentException("Kasus sedang dalam pelaksanaan resolusi dan tidak dapat diubah keputusannya secara sepihak.");
            }

            $now = now();
            if ($case->response_state === 'WAITING') {
                $case->response_state = 'RESPONDED';
                $case->first_meaningful_response_at = $now;
            } elseif ($case->response_state === 'OVERDUE') {
                // Do not erase SLA breach evidence if response arrives late
                if (!$case->first_meaningful_response_at) {
                    $case->first_meaningful_response_at = $now;
                }
            }

            $lastSeq = (int) $case->events()->max('sequence');
            $newSeq = $lastSeq + 1;
            $actorKind = $case->owner_org_type === 'MERCHANT' ? 'MERCHANT' : 'PROVIDER';
            $previousStatus = (string) $case->main_status;

            if ($action === 'ACCEPT_INITIAL') {
                $case->agreed_solution = $case->initial_solution;
                if ($case->case_type === 'SERVICE_WARRANTY' && $case->initial_solution === 'REWORK' && !empty($case->requested_schedule)) {
                    $case->agreed_schedule = $case->requested_schedule;
                    $case->schedule_status = 'SCHEDULE_CONFIRMED';
                }
                $case->main_status = 'IN_RESOLUTION';
                $case->substate = 'NONE';
                $case->version += 1;
                $case->save();

                // Create or update CaseResolution
                CaseResolution::updateOrCreate(
                    ['case_id' => $case->id],
                    [
                        'solution_code' => $case->agreed_solution,
                        'agreed_at' => $now,
                        'status' => 'NOT_STARTED',
                    ]
                );

                // Update latest proposal
                $latestProposal = $case->latestProposal;
                if ($latestProposal) {
                    $latestProposal->update(['state' => 'ACCEPTED']);
                }

                CaseEvent::create([
                    'case_id' => $case->id,
                    'sequence' => $newSeq,
                    'event_type' => 'BUSINESS_ACCEPTED_INITIAL',
                    'from_state' => $previousStatus,
                    'to_state' => 'IN_RESOLUTION',
                    'actor_kind' => $actorKind,
                    'actor_id' => $actorId,
                    'reason' => $reason ?: 'Pelaku usaha menyetujui solusi yang diminta pelanggan.',
                    'data_json' => ['agreed_solution' => $case->agreed_solution],
                    'occurred_at' => $now,
                ]);

                OutboxEvent::create([
                    'event_type' => 'after_sales.case.solution_agreed.v1',
                    'aggregate_type' => 'AFTER_SALES_CASE',
                    'aggregate_id' => $case->id,
                    'payload' => [
                        'case_id' => $case->id,
                        'agreed_solution' => $case->agreed_solution,
                        'source_order_id' => $case->source_order_id,
                    ],
                ]);
            } elseif ($action === 'REJECT_WITH_REASON') {
                if (empty(trim((string) $reason))) {
                    throw new InvalidArgumentException("Penolakan kasus wajib disertai alasan yang sah.");
                }

                $case->main_status = 'REJECTED';
                $case->rejected_at = $now;
                $case->reject_reason = $reason;
                $case->substate = 'NONE';
                $case->version += 1;
                $case->save();

                // Jika klaim ditolak namun masa garansi masih berlaku, kembalikan kuota klaim
                // dan pertahankan status entitlement ACTIVE agar pelanggan dapat mengajukan ulang.
                if ($case->entitlement_id) {
                    $entModel = \App\Models\OrderWarrantyEntitlement::where('id', $case->entitlement_id)->lockForUpdate()->first();
                    if ($entModel) {
                        $claimedInCase = max(1, (int) $case->items()->sum('quantity_requested'));
                        $restoredClaimedQty = max(0, (int) $entModel->claimed_quantity - $claimedInCase);
                        $isNotExpired = !$entModel->expires_at || $now->lte($entModel->expires_at);
                        $nextStatus = ($isNotExpired && ($entModel->quantity - $restoredClaimedQty) > 0)
                            ? 'ACTIVE'
                            : ($isNotExpired ? 'CONSUMED' : 'EXPIRED');
                        $entModel->update([
                            'status' => $nextStatus,
                            'claimed_quantity' => $restoredClaimedQty,
                        ]);
                    }
                }

                // Mark any pending proposals as declined
                SolutionProposal::where('case_id', $case->id)
                    ->where('state', 'PENDING_CONSENT')
                    ->update(['state' => 'DECLINED']);

                CaseEvent::create([
                    'case_id' => $case->id,
                    'sequence' => $newSeq,
                    'event_type' => 'BUSINESS_REJECTED',
                    'from_state' => $previousStatus,
                    'to_state' => 'REJECTED',
                    'actor_kind' => $actorKind,
                    'actor_id' => $actorId,
                    'reason' => $reason,
                    'data_json' => ['reject_reason' => $reason],
                    'occurred_at' => $now,
                ]);

                OutboxEvent::create([
                    'event_type' => 'after_sales.case.rejected.v1',
                    'aggregate_type' => 'AFTER_SALES_CASE',
                    'aggregate_id' => $case->id,
                    'payload' => [
                        'case_id' => $case->id,
                        'reject_reason' => $reason,
                    ],
                ]);
            } elseif ($action === 'PROPOSE_ALTERNATIVE') {
                if (empty($alternativeSolution)) {
                    throw new InvalidArgumentException("Solusi alternatif wajib dipilih.");
                }
                $alternativeSolution = strtoupper($alternativeSolution);

                // Validation of alternative solution
                if ($case->source_order_kind === 'GOODS') {
                    if (!in_array($alternativeSolution, ['REPLACEMENT', 'REFUND', 'REPAIR_GOODS'], true)) {
                        throw new InvalidArgumentException("Solusi alternatif barang yang valid adalah REPLACEMENT, REFUND, atau REPAIR_GOODS.");
                    }
                } elseif ($case->source_order_kind === 'SERVICE') {
                    if (!in_array($alternativeSolution, ['REWORK', 'REFUND'], true)) {
                        throw new InvalidArgumentException("Solusi alternatif jasa yang valid adalah REWORK atau REFUND.");
                    }
                }

                // Supercede previous pending proposals
                SolutionProposal::where('case_id', $case->id)
                    ->where('state', 'PENDING_CONSENT')
                    ->update(['state' => 'SUPERSEDED']);

                $case->main_status = 'UNDER_REVIEW';
                $case->substate = 'AWAITING_CUSTOMER_CONSENT';
                $case->version += 1;
                $case->save();

                $latestVer = (int) $case->proposals()->max('proposal_version');
                $newProposalVer = $latestVer + 1;

                $proposal = SolutionProposal::create([
                    'case_id' => $case->id,
                    'proposal_version' => $newProposalVer,
                    'proposal_type' => 'ALTERNATIVE',
                    'solution_code' => $alternativeSolution,
                    'reason' => $reason ?: 'Pelaku usaha menawarkan solusi alternatif.',
                    'proposed_by_actor_kind' => $actorKind,
                    'proposed_by_id' => $actorId,
                    'state' => 'PENDING_CONSENT',
                ]);

                CaseEvent::create([
                    'case_id' => $case->id,
                    'sequence' => $newSeq,
                    'event_type' => 'ALTERNATIVE_PROPOSED',
                    'from_state' => $previousStatus,
                    'to_state' => 'UNDER_REVIEW',
                    'actor_kind' => $actorKind,
                    'actor_id' => $actorId,
                    'reason' => $reason,
                    'data_json' => [
                        'alternative_solution' => $alternativeSolution,
                        'proposal_id' => $proposal->id,
                        'proposal_version' => $newProposalVer,
                    ],
                    'occurred_at' => $now,
                ]);

                OutboxEvent::create([
                    'event_type' => 'after_sales.case.alternative_proposed.v1',
                    'aggregate_type' => 'AFTER_SALES_CASE',
                    'aggregate_id' => $case->id,
                    'payload' => [
                        'case_id' => $case->id,
                        'alternative_solution' => $alternativeSolution,
                        'proposal_id' => $proposal->id,
                    ],
                ]);
            } elseif ($action === 'REQUEST_SCHEDULE_REVISION') {
                if ($case->case_type !== 'SERVICE_WARRANTY') {
                    throw new InvalidArgumentException("Revisi jadwal hanya berlaku untuk klaim garansi jasa.");
                }
                $cleaned = array_values(array_unique(array_filter(array_map(
                    static fn ($s) => trim((string) $s),
                    $suggestedSchedules ?? []
                ))));
                if (empty($cleaned)) {
                    throw new InvalidArgumentException("Berikan minimal 1 saran jadwal perbaikan ulang.");
                }

                $case->main_status = 'UNDER_REVIEW';
                $case->substate = 'AWAITING_CUSTOMER_CONSENT';
                $case->suggested_schedules = $cleaned;
                $case->schedule_status = 'REVISION_REQUESTED';
                $case->schedule_revision_note = $reason ? trim($reason) : null;
                $case->version += 1;
                $case->save();

                CaseEvent::create([
                    'case_id' => $case->id,
                    'sequence' => $newSeq,
                    'event_type' => 'SCHEDULE_REVISION_REQUESTED',
                    'from_state' => $previousStatus,
                    'to_state' => 'UNDER_REVIEW',
                    'actor_kind' => $actorKind,
                    'actor_id' => $actorId,
                    'reason' => $reason ?: 'Penyedia jasa meminta revisi jadwal perbaikan ulang.',
                    'data_json' => [
                        'suggested_schedules' => $cleaned,
                        'previous_requested_schedule' => $case->requested_schedule,
                    ],
                    'occurred_at' => $now,
                ]);

                OutboxEvent::create([
                    'event_type' => 'after_sales.case.schedule_revision_requested.v1',
                    'aggregate_type' => 'AFTER_SALES_CASE',
                    'aggregate_id' => $case->id,
                    'payload' => [
                        'case_id' => $case->id,
                        'suggested_schedules' => $cleaned,
                        'reason' => $reason,
                    ],
                ]);
            } elseif ($action === 'REQUEST_EVIDENCE') {
                $case->main_status = 'UNDER_REVIEW';
                $case->substate = 'AWAITING_CUSTOMER_INFO';
                $case->version += 1;
                $case->save();

                CaseEvent::create([
                    'case_id' => $case->id,
                    'sequence' => $newSeq,
                    'event_type' => 'EVIDENCE_REQUESTED',
                    'from_state' => $previousStatus,
                    'to_state' => 'UNDER_REVIEW',
                    'actor_kind' => $actorKind,
                    'actor_id' => $actorId,
                    'reason' => $reason ?: 'Pelaku usaha meminta bukti relevan tambahan.',
                    'data_json' => ['request_reason' => $reason],
                    'occurred_at' => $now,
                ]);
            } else {
                throw new InvalidArgumentException("Aksi keputusan '{$action}' tidak dikenal.");
            }

            $targetRoute = $case->case_type === 'GOODS_RETURN'
                ? "/returns/{$case->id}"
                : "/warranties/{$case->id}";

            [$eventType, $title, $summary, $badgeLabel, $dedupSuffix] = match ($action) {
                'ACCEPT_INITIAL' => [
                    'after_sales.case.decision_accepted',
                    'Pengajuan Klaim / Retur Disetujui',
                    "Pelaku usaha menyetujui solusi {$case->agreed_solution} untuk kasus {$case->case_number}.",
                    'Disetujui',
                    "accept_initial:v{$case->version}",
                ],
                'REJECT_WITH_REASON' => [
                    'after_sales.case.decision_rejected',
                    'Pengajuan Klaim / Retur Ditolak',
                    "Pengajuan {$case->case_number} ditolak: {$reason}.",
                    'Ditolak',
                    "rejected:v{$case->version}",
                ],
                'PROPOSE_ALTERNATIVE' => [
                    'after_sales.case.alternative_proposed',
                    'Solusi Alternatif Ditawarkan',
                    "Pelaku usaha menawarkan solusi alternatif {$alternativeSolution} untuk kasus {$case->case_number}. Mohon konfirmasi Anda.",
                    'Perlu Aksi',
                    "alternative:v{$case->version}",
                ],
                'REQUEST_SCHEDULE_REVISION' => [
                    'after_sales.case.schedule_revision_requested',
                    'Revisi Jadwal Perbaikan Garansi',
                    "Penyedia jasa menyarankan opsi jadwal perbaikan baru untuk kasus {$case->case_number}. Silakan pilih saran atau ajukan jadwal ulang.",
                    'Perlu Aksi',
                    "schedule_revision:v{$case->version}",
                ],
                'REQUEST_EVIDENCE' => [
                    'after_sales.case.evidence_requested',
                    'Bukti Tambahan Diminta',
                    "Pelaku usaha meminta bukti tambahan untuk kasus {$case->case_number}. Mohon unggah bukti pendukung.",
                    'Perlu Aksi',
                    "request_evidence:v{$case->version}",
                ],
            };

            $this->notificationClient->dispatch(
                recipientUserId: (string) $case->customer_id,
                recipientRole: 'CUSTOMER',
                category: 'WARRANTY',
                eventType: $eventType,
                title: $title,
                summary: $summary,
                targetRoute: $targetRoute,
                badgeLabel: $badgeLabel,
                metadata: [
                    'case_id' => $case->id,
                    'case_number' => $case->case_number,
                    'action' => $action,
                    'main_status' => $case->main_status,
                ],
                dedupKey: "after_sales:{$case->id}:decision:{$dedupSuffix}",
            );

            return $case->load(['proposals', 'events', 'resolution']);
        });
    }

    public function handleCustomerConsent(
        string $caseId,
        string $proposalId,
        string $customerId,
        string $decision, // ACCEPT or DECLINE
        ?string $reason = null,
        ?string $idempotencyKey = null
    ): AfterSalesCase {
        $decision = strtoupper($decision);
        if (!in_array($decision, ['ACCEPT', 'DECLINE'], true)) {
            throw new InvalidArgumentException("Keputusan consent pelanggan harus 'ACCEPT' atau 'DECLINE'.");
        }

        return DB::transaction(function () use ($caseId, $proposalId, $customerId, $decision, $reason, $idempotencyKey) {
            /** @var AfterSalesCase $case */
            $case = AfterSalesCase::where('id', $caseId)
                ->where('customer_id', $customerId)
                ->lockForUpdate()
                ->firstOrFail();

            if (in_array($case->main_status, ['COMPLETED', 'REJECTED', 'CANCELLED'], true)) {
                throw new InvalidArgumentException("Kasus berstatus '{$case->main_status}' tidak dapat diberikan persetujuan lagi.");
            }

            /** @var SolutionProposal $proposal */
            $proposal = SolutionProposal::where('id', $proposalId)
                ->where('case_id', $case->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($proposal->state !== 'PENDING_CONSENT') {
                throw new RuntimeException("Proposal solusi ini sudah tidak dalam status menunggu persetujuan (Status saat ini: {$proposal->state}).");
            }

            $now = now();
            $lastSeq = (int) $case->events()->max('sequence');
            $newSeq = $lastSeq + 1;

            // Record customer consent
            CustomerSolutionConsent::create([
                'proposal_id' => $proposal->id,
                'case_id' => $case->id,
                'customer_id' => $customerId,
                'decision' => $decision,
                'reason' => $reason,
                'decided_at' => $now,
                'idempotency_key' => $idempotencyKey,
            ]);

            if ($decision === 'ACCEPT') {
                $proposal->update(['state' => 'ACCEPTED']);

                $case->agreed_solution = $proposal->solution_code;
                $case->main_status = 'IN_RESOLUTION';
                $case->substate = 'NONE';
                $case->version += 1;
                $case->save();

                CaseResolution::updateOrCreate(
                    ['case_id' => $case->id],
                    [
                        'solution_code' => $proposal->solution_code,
                        'agreed_at' => $now,
                        'agreed_by_customer_at' => $now,
                        'status' => 'NOT_STARTED',
                    ]
                );

                CaseEvent::create([
                    'case_id' => $case->id,
                    'sequence' => $newSeq,
                    'event_type' => 'CUSTOMER_CONSENTED_ALTERNATIVE',
                    'from_state' => 'UNDER_REVIEW',
                    'to_state' => 'IN_RESOLUTION',
                    'actor_kind' => 'CUSTOMER',
                    'actor_id' => $customerId,
                    'reason' => 'Konsumen menyetujui solusi alternatif yang diajukan.',
                    'data_json' => [
                        'proposal_id' => $proposal->id,
                        'agreed_solution' => $proposal->solution_code,
                    ],
                    'occurred_at' => $now,
                ]);

                OutboxEvent::create([
                    'event_type' => 'after_sales.case.solution_agreed.v1',
                    'aggregate_type' => 'AFTER_SALES_CASE',
                    'aggregate_id' => $case->id,
                    'payload' => [
                        'case_id' => $case->id,
                        'agreed_solution' => $proposal->solution_code,
                        'source_order_id' => $case->source_order_id,
                    ],
                ]);
            } else {
                $proposal->update(['state' => 'DECLINED']);

                // Customer declined: remains in review/unresolved, does NOT auto-accept refund
                $case->substate = 'NONE';
                $case->version += 1;
                $case->save();

                CaseEvent::create([
                    'case_id' => $case->id,
                    'sequence' => $newSeq,
                    'event_type' => 'CUSTOMER_DECLINED_ALTERNATIVE',
                    'from_state' => 'UNDER_REVIEW',
                    'to_state' => 'UNDER_REVIEW',
                    'actor_kind' => 'CUSTOMER',
                    'actor_id' => $customerId,
                    'reason' => $reason ?: 'Konsumen menolak solusi alternatif yang ditawarkan.',
                    'data_json' => [
                        'proposal_id' => $proposal->id,
                        'declined_solution' => $proposal->solution_code,
                    ],
                    'occurred_at' => $now,
                ]);

                OutboxEvent::create([
                    'event_type' => 'after_sales.case.alternative_declined.v1',
                    'aggregate_type' => 'AFTER_SALES_CASE',
                    'aggregate_id' => $case->id,
                    'payload' => [
                        'case_id' => $case->id,
                        'proposal_id' => $proposal->id,
                    ],
                ]);
            }

            $targetRoute = $case->case_type === 'GOODS_RETURN'
                ? "/returns/{$case->id}"
                : "/warranties/{$case->id}";
            $isAccepted = ($decision === 'ACCEPT');

            $this->notificationClient->dispatch(
                recipientUserId: (string) $case->customer_id,
                recipientRole: 'CUSTOMER',
                category: 'WARRANTY',
                eventType: $isAccepted ? 'after_sales.case.consent_accepted' : 'after_sales.case.consent_declined',
                title: $isAccepted ? 'Solusi Alternatif Disetujui' : 'Solusi Alternatif Ditolak',
                summary: $isAccepted
                    ? "Anda menyetujui solusi {$proposal->solution_code} untuk kasus {$case->case_number}. Penanganan akan segera diproses."
                    : "Anda menolak solusi alternatif untuk kasus {$case->case_number}.",
                targetRoute: $targetRoute,
                badgeLabel: $isAccepted ? 'Disetujui' : null,
                metadata: [
                    'case_id' => $case->id,
                    'case_number' => $case->case_number,
                    'proposal_id' => $proposal->id,
                    'decision' => $decision,
                ],
                dedupKey: "after_sales:{$case->id}:consent:{$proposal->id}:" . strtolower($decision),
            );

            return $case->load(['proposals.consent', 'events', 'resolution']);
        });
    }

    public function handleCustomerScheduleResponse(
        string $caseId,
        string $customerId,
        string $decision, // ACCEPT_SUGGESTED or PROPOSE_NEW
        ?string $selectedSchedule = null,
        ?string $requestedSchedule = null,
        ?string $reason = null
    ): AfterSalesCase {
        $decision = strtoupper($decision);
        if (!in_array($decision, ['ACCEPT_SUGGESTED', 'PROPOSE_NEW'], true)) {
            throw new InvalidArgumentException("Keputusan jadwal harus 'ACCEPT_SUGGESTED' atau 'PROPOSE_NEW'.");
        }

        return DB::transaction(function () use ($caseId, $customerId, $decision, $selectedSchedule, $requestedSchedule, $reason) {
            /** @var AfterSalesCase $case */
            $case = AfterSalesCase::where('id', $caseId)
                ->where('customer_id', $customerId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($case->case_type !== 'SERVICE_WARRANTY') {
                throw new InvalidArgumentException("Respons jadwal hanya berlaku untuk klaim garansi jasa.");
            }

            if (in_array($case->main_status, ['COMPLETED', 'REJECTED', 'CANCELLED', 'IN_RESOLUTION'], true)) {
                throw new InvalidArgumentException("Jadwal tidak dapat diubah pada status kasus '{$case->main_status}'.");
            }

            if ($case->schedule_status !== 'REVISION_REQUESTED') {
                throw new RuntimeException("Tidak ada permintaan revisi jadwal aktif untuk kasus ini.");
            }

            $now = now();
            $lastSeq = (int) $case->events()->max('sequence');
            $previousStatus = (string) $case->main_status;

            if ($decision === 'ACCEPT_SUGGESTED') {
                $chosen = trim((string) $selectedSchedule);
                $allowed = array_map('strval', is_array($case->suggested_schedules) ? $case->suggested_schedules : []);
                if ($chosen === '' || !in_array($chosen, $allowed, true)) {
                    throw new InvalidArgumentException("Pilih salah satu jadwal yang disarankan oleh penyedia jasa.");
                }

                $case->agreed_schedule = $chosen;
                $case->agreed_solution = $case->agreed_solution ?: 'REWORK';
                $case->schedule_status = 'SCHEDULE_CONFIRMED';
                $case->main_status = 'IN_RESOLUTION';
                $case->substate = 'NONE';
                $case->version += 1;
                $case->save();

                CaseResolution::updateOrCreate(
                    ['case_id' => $case->id],
                    [
                        'solution_code' => 'REWORK',
                        'agreed_at' => $now,
                        'agreed_by_customer_at' => $now,
                        'status' => 'NOT_STARTED',
                    ]
                );

                CaseEvent::create([
                    'case_id' => $case->id,
                    'sequence' => $lastSeq + 1,
                    'event_type' => 'CUSTOMER_ACCEPTED_SUGGESTED_SCHEDULE',
                    'from_state' => $previousStatus,
                    'to_state' => 'IN_RESOLUTION',
                    'actor_kind' => 'CUSTOMER',
                    'actor_id' => $customerId,
                    'reason' => $reason ?: "Pelanggan menyetujui saran jadwal perbaikan: {$chosen}.",
                    'data_json' => [
                        'agreed_schedule' => $chosen,
                    ],
                    'occurred_at' => $now,
                ]);

                OutboxEvent::create([
                    'event_type' => 'after_sales.case.solution_agreed.v1',
                    'aggregate_type' => 'AFTER_SALES_CASE',
                    'aggregate_id' => $case->id,
                    'payload' => [
                        'case_id' => $case->id,
                        'agreed_solution' => 'REWORK',
                        'agreed_schedule' => $chosen,
                        'source_order_id' => $case->source_order_id,
                    ],
                ]);
            } else {
                $newSchedule = trim((string) $requestedSchedule);
                if ($newSchedule === '') {
                    throw new InvalidArgumentException("Jadwal perbaikan ulang baru wajib diisi.");
                }

                $case->requested_schedule = $newSchedule;
                $case->suggested_schedules = null;
                $case->schedule_status = 'PENDING_PROVIDER_REVIEW';
                $case->schedule_revision_note = $reason ? trim($reason) : null;
                $case->main_status = 'UNDER_REVIEW';
                $case->substate = 'NONE';
                $case->response_state = 'WAITING';
                $case->response_due_at = $now->copy()->addHours(72);
                $case->version += 1;
                $case->save();

                CaseEvent::create([
                    'case_id' => $case->id,
                    'sequence' => $lastSeq + 1,
                    'event_type' => 'CUSTOMER_PROPOSED_NEW_SCHEDULE',
                    'from_state' => $previousStatus,
                    'to_state' => 'UNDER_REVIEW',
                    'actor_kind' => 'CUSTOMER',
                    'actor_id' => $customerId,
                    'reason' => $reason ?: "Pelanggan mengajukan jadwal perbaikan ulang baru: {$newSchedule}.",
                    'data_json' => [
                        'requested_schedule' => $newSchedule,
                    ],
                    'occurred_at' => $now,
                ]);

                OutboxEvent::create([
                    'event_type' => 'after_sales.case.schedule_resubmitted.v1',
                    'aggregate_type' => 'AFTER_SALES_CASE',
                    'aggregate_id' => $case->id,
                    'payload' => [
                        'case_id' => $case->id,
                        'requested_schedule' => $newSchedule,
                        'reason' => $reason,
                    ],
                ]);
            }

            try {
                $ownerUserId = \App\Support\UnifiedTables::table('identity', 'memberships')
                    ->where('organization_id', (string) $case->owner_org_id)
                    ->where('status', 'ACTIVE')
                    ->orderByRaw("CASE WHEN kind = 'OWNER' THEN 0 ELSE 1 END")
                    ->value('user_id');
                if ($ownerUserId) {
                    $isAccepted = ($decision === 'ACCEPT_SUGGESTED');
                    $this->notificationClient->dispatch(
                        recipientUserId: (string) $ownerUserId,
                        recipientRole: 'PROVIDER',
                        category: 'WARRANTY',
                        eventType: $isAccepted
                            ? 'after_sales.case.schedule_accepted'
                            : 'after_sales.case.schedule_resubmitted',
                        title: $isAccepted
                            ? 'Pelanggan Menyetujui Jadwal Perbaikan'
                            : 'Pelanggan Mengajukan Jadwal Perbaikan Baru',
                        summary: $isAccepted
                            ? "Pelanggan memilih jadwal {$case->agreed_schedule} untuk kasus {$case->case_number}. Pekerjaan garansi otomatis masuk jadwal teknisi."
                            : "Pelanggan mengajukan jadwal baru ({$case->requested_schedule}) untuk kasus {$case->case_number}. Silakan tinjau kembali.",
                        targetRoute: '/provider/warranty',
                        badgeLabel: $isAccepted ? 'Terjadwal' : 'Perlu Tinjau',
                        metadata: [
                            'case_id' => $case->id,
                            'case_number' => $case->case_number,
                            'decision' => $decision,
                            'schedule' => $isAccepted ? $case->agreed_schedule : $case->requested_schedule,
                        ],
                        dedupKey: "after_sales:{$case->id}:schedule_resp:v{$case->version}",
                    );
                }
            } catch (\Throwable) {
                // Best-effort notification.
            }

            return $case->load(['proposals.consent', 'events', 'resolution']);
        });
    }
}

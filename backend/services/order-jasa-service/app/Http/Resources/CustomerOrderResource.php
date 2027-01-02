<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Contracts\IdentityServiceClientInterface;
use App\Models\ServiceOrder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ServiceOrder
 */
class CustomerOrderResource extends JsonResource
{
    private static array $workerProfileCache = [];

    private function resolveWorkerIdentity(string $workerId, mixed $membershipSnapshot): array
    {
        $snap = is_array($membershipSnapshot) ? $membershipSnapshot : [];
        $name = $snap['name'] ?? $snap['worker_name'] ?? $snap['full_name'] ?? $snap['display_name'] ?? null;
        $phone = $snap['phone'] ?? $snap['phone_e164'] ?? null;

        if (($name === null || trim((string) $name) === '' || $phone === null || trim((string) $phone) === '') && $workerId !== '') {
            if (!array_key_exists($workerId, self::$workerProfileCache)) {
                $dbName = null;
                $dbPhone = null;
                try {
                    $dbName = \App\Support\UnifiedTables::table('identity', 'user_profiles')
                        ->where('user_id', $workerId)
                        ->value('display_name');
                    $dbPhone = \App\Support\UnifiedTables::table('identity', 'users')
                        ->where('id', $workerId)
                        ->value('phone_e164');
                } catch (\Throwable) {
                    // Best-effort lookup only.
                }
                self::$workerProfileCache[$workerId] = [
                    'name' => is_string($dbName) && trim($dbName) !== '' ? trim($dbName) : null,
                    'phone' => is_string($dbPhone) && trim($dbPhone) !== '' ? trim($dbPhone) : null,
                ];
            }
            $cached = self::$workerProfileCache[$workerId];
            $name = ($name !== null && trim((string) $name) !== '') ? trim((string) $name) : $cached['name'];
            $phone = ($phone !== null && trim((string) $phone) !== '') ? trim((string) $phone) : $cached['phone'];
        }

        return [
            'name' => $name !== null && trim((string) $name) !== '' ? trim((string) $name) : null,
            'phone' => $phone !== null && trim((string) $phone) !== '' ? trim((string) $phone) : null,
        ];
    }

    public function toArray(Request $request): array
    {
        $booking = $this->booking;
        $activeAssignment = $booking?->activeAssignment;
        $attempt = $activeAssignment?->attempt;
        $providerOwnerUserId = null;
        if ($this->provider_org_id) {
            $providerOwnerUserId = $this->hasCachedProviderOwnerUserId()
                ? $this->resolveCachedProviderOwnerUserId()
                : app(IdentityServiceClientInterface::class)->getOrganizationOwnerUserId((string) $this->provider_org_id);
        }
        $followupDraft = $this->relationLoaded('followupDraft')
            ? $this->followupDraft
            : $this->followupDraft()->first();
        $isActiveTransit = in_array($this->status, ['WORKER_ON_THE_WAY', 'WORKER_ARRIVED'], true);

        // V2 Business Lock & Security Rule:
        // Worker identity MUST BE ABSENT from customer serialization before assignment is ACCEPTED!
        $completedFallbackWorkerId = in_array($this->status, ['COMPLETED', 'COMPLETED_NORMAL', 'AUTO_COMPLETED_72H', 'WORK_FINISHED', 'WORKER_FINISHED', 'EXECUTION_PAID', 'VISIT_CLOSED', 'AWAITING_CUSTOMER_CONFIRMATION'], true)
            ? ($this->execution?->worker_id ?: $this->visit?->worker_id ?: $activeAssignment?->worker_id)
            : null;
        $isWorkerAccepted = ($attempt && $attempt->status === 'ACCEPTED') || !empty($completedFallbackWorkerId);

        $workerData = null;
        $resolvedWorkerId = null;
        $resolvedWorkerName = null;
        if ($isWorkerAccepted) {
            $resolvedWorkerId = (string) ($attempt?->worker_id ?: $completedFallbackWorkerId ?: '');
            $snap = is_array($attempt?->worker_membership_snapshot) ? $attempt->worker_membership_snapshot : [];
            $workerIdentity = $this->resolveWorkerIdentity($resolvedWorkerId, $snap);
            $resolvedWorkerName = $workerIdentity['name'];
            if ($resolvedWorkerName !== null && empty($snap['name'])) {
                $snap['name'] = $resolvedWorkerName;
            }
            if ($workerIdentity['phone'] !== null && empty($snap['phone'])) {
                $snap['phone'] = $workerIdentity['phone'];
            }
            $workerData = [
                'worker_id' => $resolvedWorkerId !== '' ? $resolvedWorkerId : null,
                'worker_name' => $resolvedWorkerName,
                'name' => $resolvedWorkerName,
                'phone' => $workerIdentity['phone'],
                'status' => $attempt?->status ?? 'ACCEPTED',
                'accepted_at' => $attempt?->accepted_at?->toIso8601String(),
                'membership_snapshot' => $snap,
            ];
        }

        return [
            'id' => $this->id,
            'order_no' => $this->order_no,
            'customer_id' => $this->customer_id,
            'provider_org_id' => $this->provider_org_id,
            'provider_owner_user_id' => $providerOwnerUserId,
            'provider_name' => $this->resolveProviderName(),
            'service_offering_id' => $this->service_offering_id,
            'service_snapshot' => $this->service_snapshot,
            'recipient_snapshot' => $this->recipient_snapshot,
            'address_snapshot' => $this->resolveFormattedAddressSnapshot(),
            'complaint_text' => $this->complaint_text,
            'symptoms' => $this->symptoms_json,
            'customer_media_refs' => $this->customer_media_refs ?? [],
            'diagnosis_fee_idr' => $this->diagnosis_fee_idr,
            'diagnosis_fee_exemption_type' => $this->diagnosis_fee_exemption_type,
            'status' => $this->status,
            'phase' => $this->phase,
            'provider_decision_status' => $this->provider_decision_status ?? 'PENDING',
            'provider_decision_at' => $this->provider_decision_at?->toIso8601String(),
            'provider_rejection_reason' => $this->provider_rejection_reason,
            'cancel_reason_code' => $this->cancel_reason_code,
            'original_order_id' => $this->original_order_id,
            'version' => $this->version,
            'schedule' => $booking ? [
                'start_at' => $booking->scheduled_start_at?->toIso8601String(),
                'end_at' => $booking->scheduled_end_at?->toIso8601String(),
                'timezone' => $booking->timezone,
                'status' => $booking->status,
            ] : null,
            'assigned_worker' => $workerData, // Masked if not ACCEPTED!
            'worker_id' => $workerData['worker_id'] ?? null,
            'worker_name' => $workerData['worker_name'] ?? null,
            'assignment_id' => $attempt?->id,
            'assignment_status' => $attempt?->status,
            'assigned_at' => $attempt?->assigned_at?->toIso8601String(),
            'response_due_at' => $attempt?->response_due_at?->toIso8601String(),
            'reschedule_proposal' => ($booking && $booking->relationLoaded('revisions') && ($latestRev = $booking->revisions->firstWhere('status', 'PENDING'))) ? [
                'id' => $latestRev->id,
                'revision_no' => $latestRev->revision_no,
                'proposed_by_type' => $latestRev->proposed_by_type,
                'old_start_at' => $latestRev->old_start_at?->toIso8601String(),
                'old_end_at' => $latestRev->old_end_at?->toIso8601String(),
                'new_start_at' => $latestRev->new_start_at?->toIso8601String(),
                'new_end_at' => $latestRev->new_end_at?->toIso8601String(),
                'reason' => $latestRev->reason,
                'status' => $latestRev->status,
            ] : null,
            'visit' => $this->relationLoaded('visit') && $this->visit ? [
                'id' => $this->visit->id,
                'status' => $this->visit->status,
                'worker_id' => $this->visit->worker_id,
                'otw_at' => $this->visit->otw_at?->toIso8601String(),
                'arrived_at' => $this->visit->arrived_at?->toIso8601String(),
                'diagnosis_started_at' => $this->visit->diagnosis_started_at?->toIso8601String(),
                'diagnosis_submitted_at' => $this->visit->diagnosis_submitted_at?->toIso8601String(),
                'visit_closed_at' => $this->visit->visit_closed_at?->toIso8601String(),
                'last_worker_lat' => ($isActiveTransit && $this->visit->last_worker_lat !== null) ? (float) $this->visit->last_worker_lat : null,
                'last_worker_lng' => ($isActiveTransit && $this->visit->last_worker_lng !== null) ? (float) $this->visit->last_worker_lng : null,
                'last_location_at' => $isActiveTransit ? $this->visit->last_location_at?->toIso8601String() : null,
                'eta_minutes' => $this->visit->eta_minutes !== null ? (int) $this->visit->eta_minutes : null,
                'distance_km' => $this->visit->distance_km !== null ? (float) $this->visit->distance_km : null,
                'delay_minutes' => $this->visit->delay_minutes !== null ? (int) $this->visit->delay_minutes : null,
                'delay_reason' => $this->visit->delay_reason,
                'delayed_at' => $this->visit->delayed_at?->toIso8601String(),
            ] : null,
            'diagnosis' => $this->relationLoaded('diagnosisVersions') && ($latestDiag = $this->diagnosisVersions->sortByDesc('version_no')->first()) ? [
                'id' => $latestDiag->id,
                'version_no' => $latestDiag->version_no,
                'findings_summary' => $latestDiag->findings_summary ?? $latestDiag->findings,
                'root_cause' => $latestDiag->root_cause ?? $latestDiag->suspected_cause,
                'recommended_action' => $latestDiag->recommended_action ?? $latestDiag->recommended_actions,
                'diagnosis_photos' => $latestDiag->diagnosis_photo_refs ?? $latestDiag->diagnosis_photos ?? [],
                'work_subtotal_idr' => $latestDiag->work_subtotal_idr,
                'provider_part_subtotal_idr' => $latestDiag->provider_part_subtotal_idr,
                'grand_total_idr' => $latestDiag->service_total_base_idr,
                'status' => $latestDiag->status,
                'revision_notes' => $latestDiag->revision_notes,
                'revision_requested_at' => $latestDiag->revision_requested_at?->toIso8601String(),
                'published_to_customer_at' => $latestDiag->published_to_customer_at?->toIso8601String(),
                'remote_response_due_at' => $latestDiag->remote_response_due_at?->toIso8601String(),
                'work_items' => $latestDiag->relationLoaded('workItems') ? $latestDiag->workItems->map(function ($w) use ($latestDiag) {
                    $meta = is_array($latestDiag->client_visibility_evidence_json['work_item_meta'][(string) $w->line_no] ?? null)
                        ? $latestDiag->client_visibility_evidence_json['work_item_meta'][(string) $w->line_no]
                        : [];
                    return [
                        'id' => $w->id,
                        'title' => $w->name ?? $w->item_name ?? 'Item Pekerjaan',
                        'description' => $w->description,
                        'estimated_minutes' => isset($meta['estimated_minutes']) ? (int) $meta['estimated_minutes'] : null,
                        'qty' => (int) ($w->quantity ?? $w->qty ?? 1),
                        'unit_price' => (int) ($w->unit_price_idr ?? $w->unit_price ?? 0),
                        'subtotal' => (int) ($w->subtotal_idr ?? $w->total_price_idr ?? 0),
                    ];
                }) : [],
                'spareparts' => $latestDiag->relationLoaded('partItems') ? $latestDiag->partItems->map(function ($p) use ($latestDiag) {
                    $meta = is_array($latestDiag->client_visibility_evidence_json['part_item_meta'][(string) $p->line_no] ?? null)
                        ? $latestDiag->client_visibility_evidence_json['part_item_meta'][(string) $p->line_no]
                        : [];
                    return [
                        'id' => $p->id,
                        'name' => $p->part_name ?? $p->name ?? 'Suku Cadang',
                        'sku' => $meta['sku'] ?? null,
                        'source' => $p->source ?? $p->part_source ?? 'PROVIDER',
                        'qty' => (int) ($p->quantity ?? $p->qty ?? 1),
                        'unit_price' => (int) ($p->unit_price_idr ?? $p->unit_price ?? 0),
                        'subtotal' => (int) ($p->subtotal_idr ?? $p->total_price_idr ?? 0),
                    ];
                }) : [],
            ] : null,
            'consent' => $this->relationLoaded('consents') && ($latestConsent = $this->consents->sortByDesc('created_at')->first()) ? [
                'id' => $latestConsent->id,
                'method' => $latestConsent->method,
                'decision' => $latestConsent->decision,
                'submitted_at' => $latestConsent->submitted_at?->toIso8601String(),
                'statement_acknowledged' => (bool) $latestConsent->statement_acknowledged,
                'customer_present_reported' => (bool) $latestConsent->customer_present_reported,
                'notes' => is_array($latestConsent->client_context_json) ? ($latestConsent->client_context_json['notes'] ?? null) : null,
            ] : null,
            'execution' => $this->relationLoaded('execution') && $this->execution ? [
                'id' => $this->execution->id,
                'status' => $this->execution->status,
                'proof_review_status' => $this->execution->proof_review_status ?? 'PENDING',
                'revision_notes' => $this->execution->revision_notes,
                'revision_requested_at' => $this->execution->revision_requested_at?->toIso8601String(),
                'started_at' => $this->execution->started_at?->toIso8601String(),
                'finished_at' => $this->execution->finished_at?->toIso8601String(),
                'summary' => $this->execution->summary,
                'notes' => $this->execution->notes,
                'execution_notes' => $this->execution->notes,
                'evidences' => $this->execution->relationLoaded('evidences') ? $this->execution->evidences->map(fn ($ev) => [
                    'type' => $ev->evidence_type,
                    'url' => $ev->media_reference,
                ]) : [],
            ] : null,
            'timeline' => $this->relationLoaded('events') ? $this->events->sortBy('sequence_no')->map(fn ($e) => [
                'sequence_no' => $e->sequence_no,
                'event_type' => $e->event_type,
                'from_status' => $e->from_state,
                'to_status' => $e->to_state,
                'actor_role' => $e->actor_type,
                'actor_id' => $e->actor_id,
                'metadata' => $e->metadata_json,
                'occurred_at' => $e->occurred_at?->toIso8601String(),
            ])->values() : [],
            'operational_issues' => $this->relationLoaded('issues') ? $this->issues->sortByDesc('created_at')->map(fn ($issue) => [
                'id' => $issue->id,
                'issue_no' => $issue->issue_no,
                'issue_kind' => $issue->issue_kind,
                'status' => $issue->status,
                'description' => $issue->description,
                'reported_by_role' => $issue->reported_by_role,
                'reported_by_id' => $issue->reported_by_id,
                'evidence_refs' => $issue->evidence_refs ?? [],
                'affects_completion' => (bool) $issue->affects_completion,
                'affects_funds' => (bool) $issue->affects_funds,
                'resolution_code' => $issue->resolution_code,
                'resolved_at' => $issue->resolved_at?->toIso8601String(),
                'created_at' => $issue->created_at?->toIso8601String(),
            ])->values() : [],
            'payment_obligations' => $this->relationLoaded('paymentObligations') ? $this->paymentObligations->map(fn ($o) => [
                'id' => $o->id,
                'purpose' => $o->purpose,
                'principal_idr' => $o->principal_idr,
                'fee_snapshot' => $o->fee_snapshot,
                'state' => $o->state,
                'paid_at' => $o->paid_at?->toIso8601String(),
                'active_finance_payment_id' => $o->active_finance_payment_id,
                'attempts' => $o->relationLoaded('attempts') ? $o->attempts->map(fn ($a) => [
                    'id' => $a->id,
                    'attempt_no' => $a->attempt_no,
                    'finance_payment_id' => $a->finance_payment_id,
                    'finance_invoice_ref' => $a->finance_invoice_ref,
                    'method' => $a->method,
                    'amount_due_idr' => $a->amount_due_idr,
                    'reported_status' => $a->reported_status,
                    'expires_at' => $a->expires_at?->toIso8601String(),
                    'is_current' => $a->is_current,
                ]) : [],
            ]) : [],
            'follow_up_draft' => $followupDraft?->toPayload(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}

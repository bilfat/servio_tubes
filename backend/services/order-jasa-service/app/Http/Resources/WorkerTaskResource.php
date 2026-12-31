<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Contracts\IdentityServiceClientInterface;
use App\Models\WorkerAssignmentAttempt;
use App\Support\UnifiedTables;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin WorkerAssignmentAttempt
 */
class WorkerTaskResource extends JsonResource
{
    /** @var array<string, array{name: ?string, phone: ?string}> */
    private static array $workerProfileCache = [];

    private function resolveWorkerIdentity(string $workerId, mixed $membershipSnapshot): array
    {
        $snap = is_array($membershipSnapshot) ? $membershipSnapshot : [];
        $name = $snap['name'] ?? $snap['full_name'] ?? $snap['display_name'] ?? null;
        $phone = $snap['phone'] ?? $snap['phone_e164'] ?? null;

        if (($name === null || $name === '' || $phone === null || $phone === '') && $workerId !== '') {
            if (!array_key_exists($workerId, self::$workerProfileCache)) {
                $dbName = null;
                $dbPhone = null;
                try {
                    $dbName = UnifiedTables::table('identity', 'user_profiles')
                        ->where('user_id', $workerId)
                        ->value('display_name');
                    $dbPhone = UnifiedTables::table('identity', 'users')
                        ->where('id', $workerId)
                        ->value('phone_e164');
                } catch (\Throwable) {
                    // Best-effort enrichment only.
                }
                self::$workerProfileCache[$workerId] = [
                    'name' => is_string($dbName) && trim($dbName) !== '' ? trim($dbName) : null,
                    'phone' => is_string($dbPhone) && trim($dbPhone) !== '' ? trim($dbPhone) : null,
                ];
            }
            $cached = self::$workerProfileCache[$workerId];
            $name = ($name !== null && trim((string) $name) !== '') ? (string) $name : $cached['name'];
            $phone = ($phone !== null && trim((string) $phone) !== '') ? (string) $phone : $cached['phone'];
        }

        return [
            'name' => $name !== null && trim((string) $name) !== '' ? trim((string) $name) : null,
            'phone' => $phone !== null && trim((string) $phone) !== '' ? trim((string) $phone) : null,
        ];
    }

    public function toArray(Request $request): array
    {
        $order = $this->order;
        $booking = $this->booking;
        $orgId = (string) ($order?->provider_org_id ?? $this->provider_org_id ?? '');
        $providerOwnerUserId = $orgId !== ''
            ? app(IdentityServiceClientInterface::class)->getOrganizationOwnerUserId($orgId)
            : null;
        $followupDraft = $order
            ? ($order->relationLoaded('followupDraft') ? $order->followupDraft : $order->followupDraft()->first())
            : null;

        $workerIdentity = $this->resolveWorkerIdentity((string) $this->worker_id, $this->worker_membership_snapshot);
        $assignedWorker = [
            'worker_id' => $this->worker_id,
            'name' => $workerIdentity['name'],
            'phone' => $workerIdentity['phone'],
            'status' => $this->status,
            'accepted_at' => $this->accepted_at?->toIso8601String(),
            'membership_snapshot' => $this->worker_membership_snapshot,
        ];

        $latestDiag = ($order && $order->relationLoaded('diagnosisVersions'))
            ? $order->diagnosisVersions->sortByDesc('version_no')->first()
            : null;
        $diagMeta = is_array($latestDiag?->client_visibility_evidence_json)
            ? $latestDiag->client_visibility_evidence_json
            : [];
        $workItemMeta = is_array($diagMeta['work_item_meta'] ?? null) ? $diagMeta['work_item_meta'] : [];
        $partItemMeta = is_array($diagMeta['part_item_meta'] ?? null) ? $diagMeta['part_item_meta'] : [];

        $latestConsent = ($order && $order->relationLoaded('consents'))
            ? $order->consents->sortByDesc('created_at')->first()
            : null;
        $consentContext = is_array($latestConsent?->client_context_json) ? $latestConsent->client_context_json : [];

        $execution = ($order && $order->relationLoaded('execution')) ? $order->execution : null;
        $execUsage = is_array($execution?->actual_part_usage_json) ? $execution->actual_part_usage_json : [];
        $execReadings = is_array($execUsage['technical_readings'] ?? null) ? $execUsage['technical_readings'] : [];

        $events = ($order && $order->relationLoaded('events'))
            ? $order->events->sortBy('sequence_no')->values()
            : collect();
        $issues = ($order && $order->relationLoaded('issues'))
            ? $order->issues->sortByDesc('created_at')->values()
            : collect();

        $serviceSnapshot = is_array($order?->service_snapshot) ? $order->service_snapshot : null;

        return [
            'assignment_id' => $this->id,
            'attempt_no' => $this->attempt_no,
            'worker_id' => $this->worker_id,
            'worker_name' => $workerIdentity['name'],
            'worker_phone' => $workerIdentity['phone'],
            'assigned_worker' => $assignedWorker,
            'provider_org_id' => $this->provider_org_id,
            'provider_owner_user_id' => $providerOwnerUserId,
            'status' => $this->status, // ASSIGNED, ACCEPTED, REJECTED, EXPIRED, CANCELLED
            'assigned_at' => $this->assigned_at?->toIso8601String(),
            'response_due_at' => $this->response_due_at?->toIso8601String(),
            'accepted_at' => $this->accepted_at?->toIso8601String(),
            'rejected_at' => $this->rejected_at?->toIso8601String(),
            'order' => $order ? [
                'id' => $order->id,
                'order_no' => $order->order_no,
                'customer_id' => $order->customer_id,
                'provider_org_id' => $order->provider_org_id,
                'provider_owner_user_id' => $providerOwnerUserId,
                'provider_name' => $order->resolveProviderName(),
                'worker_name' => $workerIdentity['name'],
                'worker_phone' => $workerIdentity['phone'],
                'assigned_worker' => $assignedWorker,
                'service_offering_id' => $order->service_offering_id,
                'service_snapshot' => $serviceSnapshot ? array_merge($serviceSnapshot, [
                    'category_name' => $serviceSnapshot['category_name'] ?? null,
                    'subcategory_name' => $serviceSnapshot['subcategory_name'] ?? $serviceSnapshot['subcategory'] ?? null,
                    'mode' => $serviceSnapshot['mode'] ?? null,
                    'thumbnail_url' => $serviceSnapshot['thumbnail_url'] ?? $serviceSnapshot['image_url'] ?? null,
                ]) : null,
                'recipient_snapshot' => $order->recipient_snapshot,
                'address_snapshot' => $order->address_snapshot,
                'complaint_text' => $order->complaint_text,
                'symptoms' => $order->symptoms_json,
                'customer_media_refs' => $order->customer_media_refs ?? [],
                'diagnosis_fee_idr' => $order->diagnosis_fee_idr,
                'diagnosis_fee_exemption_type' => $order->diagnosis_fee_exemption_type,
                'status' => $order->status,
                'phase' => $order->phase,
                'cancel_reason_code' => $order->cancel_reason_code,
                'created_at' => $order->created_at?->toIso8601String(),
                'updated_at' => $order->updated_at?->toIso8601String(),
                'diagnosis' => $latestDiag ? [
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
                    'work_items' => $latestDiag->relationLoaded('workItems') ? $latestDiag->workItems->map(function ($w) use ($workItemMeta) {
                        $meta = is_array($workItemMeta[(string) $w->line_no] ?? null) ? $workItemMeta[(string) $w->line_no] : [];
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
                    'spareparts' => $latestDiag->relationLoaded('partItems') ? $latestDiag->partItems->map(function ($p) use ($partItemMeta) {
                        $meta = is_array($partItemMeta[(string) $p->line_no] ?? null) ? $partItemMeta[(string) $p->line_no] : [];
                        return [
                            'id' => $p->id,
                            'name' => $p->part_name ?? $p->name ?? 'Suku Cadang',
                            'sku' => $meta['sku'] ?? null,
                            'specification' => $p->specification,
                            'source' => $p->source ?? $p->part_source ?? 'PROVIDER',
                            'qty' => (int) ($p->quantity ?? $p->qty ?? 1),
                            'unit_price' => (int) ($p->unit_price_idr ?? $p->unit_price ?? 0),
                            'subtotal' => (int) ($p->subtotal_idr ?? $p->total_price_idr ?? 0),
                        ];
                    }) : [],
                ] : null,
                'consent' => $latestConsent ? [
                    'id' => $latestConsent->id,
                    'method' => $latestConsent->method,
                    'decision' => $latestConsent->decision,
                    'submitted_at' => $latestConsent->submitted_at?->toIso8601String(),
                    'statement_acknowledged' => (bool) $latestConsent->statement_acknowledged,
                    'customer_present_reported' => (bool) $latestConsent->customer_present_reported,
                    'notes' => isset($consentContext['notes']) && is_string($consentContext['notes']) ? $consentContext['notes'] : null,
                ] : null,
                'execution' => $execution ? [
                    'id' => $execution->id,
                    'status' => $execution->status,
                    'proof_review_status' => $execution->proof_review_status ?? 'PENDING',
                    'revision_notes' => $execution->revision_notes,
                    'revision_requested_at' => $execution->revision_requested_at?->toIso8601String(),
                    'started_at' => $execution->started_at?->toIso8601String(),
                    'finished_at' => $execution->finished_at?->toIso8601String(),
                    'summary' => $execution->summary,
                    'test_result' => $execution->test_result,
                    'execution_notes' => $execUsage['execution_notes'] ?? $execUsage['notes'] ?? null,
                    'notes' => $execUsage['notes'] ?? $execUsage['execution_notes'] ?? null,
                    'used_spareparts' => is_array($execUsage['used_spareparts'] ?? null) ? $execUsage['used_spareparts'] : [],
                    'voltage' => $execReadings['voltage'] ?? $execUsage['voltage'] ?? null,
                    'current_ampere' => $execReadings['current_ampere'] ?? $execUsage['current_ampere'] ?? null,
                    'freon_psi' => $execReadings['freon_psi'] ?? $execUsage['freon_psi'] ?? null,
                    'output_temp' => $execReadings['output_temp'] ?? $execUsage['output_temp'] ?? null,
                    'evidences' => $execution->relationLoaded('evidences') ? $execution->evidences->map(fn ($ev) => [
                        'type' => $ev->evidence_type,
                        'url' => $ev->media_reference,
                    ]) : [],
                ] : null,
                'payment_obligations' => $order->relationLoaded('paymentObligations') ? $order->paymentObligations->map(function ($o) {
                    $attempts = $o->relationLoaded('attempts') ? $o->attempts : collect();
                    $currentAttempt = $attempts->firstWhere('is_current', true) ?? $attempts->sortByDesc('attempt_no')->first();
                    return [
                        'id' => $o->id,
                        'purpose' => $o->purpose,
                        'principal_idr' => $o->principal_idr,
                        'state' => $o->state,
                        'payment_method' => $currentAttempt?->method,
                        'paid_at' => $o->paid_at?->toIso8601String(),
                        'attempts' => $attempts->map(fn ($a) => [
                            'id' => $a->id,
                            'finance_payment_id' => $a->finance_payment_id,
                            'finance_invoice_ref' => $a->finance_invoice_ref,
                            'method' => $a->method,
                            'payment_method' => $a->method,
                            'reported_status' => $a->reported_status,
                            'amount_due_idr' => $a->amount_due_idr,
                            'is_current' => (bool) $a->is_current,
                            'expires_at' => $a->expires_at?->toIso8601String(),
                        ]),
                    ];
                }) : [],
                'timeline' => $events->map(fn ($e) => [
                    'sequence_no' => $e->sequence_no,
                    'event_type' => $e->event_type,
                    'from_status' => $e->from_state,
                    'to_status' => $e->to_state,
                    'actor_role' => $e->actor_type,
                    'actor_id' => $e->actor_id,
                    'metadata' => $e->metadata_json,
                    'occurred_at' => $e->occurred_at?->toIso8601String(),
                ])->values(),
                'operational_issues' => $issues->map(fn ($issue) => [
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
                ])->values(),
                'follow_up_draft' => $followupDraft?->toPayload(),
            ] : null,
            'schedule' => $booking ? [
                'start_at' => $booking->scheduled_start_at?->toIso8601String(),
                'end_at' => $booking->scheduled_end_at?->toIso8601String(),
                'timezone' => $booking->timezone,
            ] : null,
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
            'visit' => $order?->visit ? [
                'id' => $order->visit->id,
                'status' => $order->visit->status,
                'otw_at' => $order->visit->otw_at?->toIso8601String(),
                'arrived_at' => $order->visit->arrived_at?->toIso8601String(),
                'diagnosis_started_at' => $order->visit->diagnosis_started_at?->toIso8601String(),
                'diagnosis_submitted_at' => $order->visit->diagnosis_submitted_at?->toIso8601String(),
                'visit_closed_at' => $order->visit->visit_closed_at?->toIso8601String(),
                'last_worker_lat' => $order->visit->last_worker_lat !== null ? (float) $order->visit->last_worker_lat : null,
                'last_worker_lng' => $order->visit->last_worker_lng !== null ? (float) $order->visit->last_worker_lng : null,
                'last_location_at' => $order->visit->last_location_at?->toIso8601String(),
                'eta_minutes' => $order->visit->eta_minutes !== null ? (int) $order->visit->eta_minutes : null,
                'distance_km' => $order->visit->distance_km !== null ? (float) $order->visit->distance_km : null,
                'delay_minutes' => $order->visit->delay_minutes !== null ? (int) $order->visit->delay_minutes : null,
                'delay_reason' => $order->visit->delay_reason,
                'delayed_at' => $order->visit->delayed_at?->toIso8601String(),
            ] : null,
        ];
    }
}

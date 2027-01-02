<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\AfterSales\Contracts\OrderEligibilityVerifierInterface;
use App\Domain\AfterSales\Contracts\ResolutionCoordinatorInterface;
use App\Domain\AfterSales\Integrations\InMemoryOrderEligibilityVerifier;
use App\Domain\AfterSales\Integrations\InMemoryResolutionCoordinator;
use App\Models\AfterSalesCase;
use App\Models\OrderWarrantyEntitlement;
use Tests\TestCase;

class ServiceWarrantyReworkAndRefundTest extends TestCase
{
    private function seedServiceOrderAndEntitlement(string $orderId, string $customerId, string $providerOrgId): OrderWarrantyEntitlement
    {
        /** @var InMemoryOrderEligibilityVerifier $verifier */
        $verifier = app(OrderEligibilityVerifierInterface::class);
        $verifier->registerOrder(
            orderId: $orderId,
            customerId: $customerId,
            orderKind: 'SERVICE',
            ownerOrgId: $providerOrgId,
            ownerOrgType: 'PROVIDER',
            status: 'COMPLETED',
            items: [
                [
                    'item_id' => 'srv-item-1',
                    'source_ref' => 'srv-item-1',
                    'quantity' => 1,
                    'remaining_quantity' => 1,
                    'catalog_snapshot' => [
                        'title' => 'Servis AC Split 1 PK',
                        'price' => 250000,
                        'service_id' => 'srv-item-1',
                    ],
                ],
            ]
        );

        return OrderWarrantyEntitlement::create([
            'source_kind' => 'SERVICE',
            'order_id' => $orderId,
            'order_item_key' => 'srv-item-1',
            'customer_id' => $customerId,
            'owner_org_type' => 'PROVIDER',
            'owner_org_id' => $providerOrgId,
            'catalog_ref' => 'srv-item-1',
            'snapshot_name' => 'Garansi Servis 30 Hari',
            'snapshot_duration_days' => 30,
            'quantity' => 1,
            'claimed_quantity' => 0,
            'status' => 'ACTIVE',
            'starts_at' => now()->subDay(),
            'expires_at' => now()->addDays(29),
        ]);
    }

    public function test_service_warranty_rework_schedule_acc_and_completion_consumes_entitlement(): void
    {
        $entitlement = $this->seedServiceOrderAndEntitlement('ord-srv-rwk-1', 'cust-rwk-1', 'org-prov-1');
        $custHeaders = $this->customerHeaders('cust-rwk-1');
        $provHeaders = $this->providerHeaders('prov-1', 'org-prov-1');

        // 1. Customer submits SERVICE_WARRANTY REWORK with custom schedule
        $submitRes = $this->postJson('/api/v1/after-sales/cases', [
            'source_order_kind' => 'SERVICE',
            'source_order_id' => 'ord-srv-rwk-1',
            'case_type' => 'SERVICE_WARRANTY',
            'initial_solution' => 'REWORK',
            'reason_code' => 'SAME_ISSUE_RECURRED',
            'description' => 'AC kembali tidak dingin setelah 3 hari servis.',
            'entitlement_id' => $entitlement->id,
            'requested_schedule' => 'Sabtu, 03 Jan 2027, 10:00 WIB',
        ], $custHeaders);

        $submitRes->assertStatus(201)
            ->assertJsonPath('data.requested_schedule', 'Sabtu, 03 Jan 2027, 10:00 WIB')
            ->assertJsonPath('data.schedule_status', 'PENDING_PROVIDER_REVIEW');

        $caseId = $submitRes->json('data.id');

        // 2. Provider ACCs customer schedule -> SCHEDULE_CONFIRMED + IN_RESOLUTION + WARRANTY_JOB auto-started
        $accRes = $this->postJson("/api/v1/after-sales/business/cases/{$caseId}/decision", [
            'action' => 'ACCEPT_INITIAL',
            'reason' => 'Jadwal cocok, langsung diteruskan ke teknisi asal.',
            'case_version' => 1,
        ], $provHeaders);

        $accRes->assertStatus(200)
            ->assertJsonPath('data.main_status', 'IN_RESOLUTION')
            ->assertJsonPath('data.agreed_schedule', 'Sabtu, 03 Jan 2027, 10:00 WIB')
            ->assertJsonPath('data.schedule_status', 'SCHEDULE_CONFIRMED');

        $this->assertDatabaseHas('case_external_refs', [
            'case_id' => $caseId,
            'target_service' => '05B',
            'purpose' => 'WARRANTY_JOB',
        ]);

        // 3. Customer confirms completion -> COMPLETED + entitlement CONSUMED
        $confirmRes = $this->postJson("/api/v1/after-sales/cases/{$caseId}/confirm-completion", [
            'notes' => 'Perbaikan ulang rapi dan AC sudah dingin.',
        ], $custHeaders);

        $confirmRes->assertStatus(200)
            ->assertJsonPath('data.main_status', 'COMPLETED');

        $entitlement->refresh();
        $this->assertEquals('CONSUMED', $entitlement->status);
    }

    public function test_service_warranty_rework_multi_slot_revision_loop_and_accept(): void
    {
        $entitlement = $this->seedServiceOrderAndEntitlement('ord-srv-rwk-2', 'cust-rwk-2', 'org-prov-2');
        $custHeaders = $this->customerHeaders('cust-rwk-2');
        $provHeaders = $this->providerHeaders('prov-2', 'org-prov-2');

        $submitRes = $this->postJson('/api/v1/after-sales/cases', [
            'source_order_kind' => 'SERVICE',
            'source_order_id' => 'ord-srv-rwk-2',
            'case_type' => 'SERVICE_WARRANTY',
            'initial_solution' => 'REWORK',
            'reason_code' => 'SAME_ISSUE_RECURRED',
            'description' => 'Unit masih bocor halus di bagian indoor.',
            'entitlement_id' => $entitlement->id,
            'requested_schedule' => 'Sabtu, 03 Jan 2027, 09:00 WIB',
        ], $custHeaders);
        $submitRes->assertStatus(201);
        $caseId = $submitRes->json('data.id');

        // Provider requests revision with multiple slots
        $rev1 = $this->postJson("/api/v1/after-sales/business/cases/{$caseId}/decision", [
            'action' => 'REQUEST_SCHEDULE_REVISION',
            'reason' => 'Teknisi penuh di jam 09:00, pilih salah satu slot berikut.',
            'suggested_schedules' => [
                'Minggu, 04 Jan 2027, 10:00 WIB',
                'Senin, 05 Jan 2027, 14:00 WIB',
            ],
            'case_version' => 1,
        ], $provHeaders);

        $rev1->assertStatus(200)
            ->assertJsonPath('data.schedule_status', 'REVISION_REQUESTED')
            ->assertJsonCount(2, 'data.suggested_schedules');

        // Customer proposes own new schedule -> loops back to provider review
        $propose = $this->postJson("/api/v1/after-sales/cases/{$caseId}/schedule-response", [
            'decision' => 'PROPOSE_NEW',
            'requested_schedule' => 'Selasa, 06 Jan 2027, 13:00 WIB',
            'reason' => 'Saya baru bisa hari Selasa siang.',
        ], $custHeaders);

        $propose->assertStatus(200)
            ->assertJsonPath('data.main_status', 'UNDER_REVIEW')
            ->assertJsonPath('data.schedule_status', 'PENDING_PROVIDER_REVIEW')
            ->assertJsonPath('data.requested_schedule', 'Selasa, 06 Jan 2027, 13:00 WIB');

        // Provider sends 2nd revision with multiple options
        $case = AfterSalesCase::findOrFail($caseId);
        $rev2 = $this->postJson("/api/v1/after-sales/business/cases/{$caseId}/decision", [
            'action' => 'REQUEST_SCHEDULE_REVISION',
            'reason' => 'Selasa siang penuh, tersedia sore atau Rabu pagi.',
            'suggested_schedules' => [
                'Selasa, 06 Jan 2027, 16:00 WIB',
                'Rabu, 07 Jan 2027, 09:30 WIB',
            ],
            'case_version' => $case->version,
        ], $provHeaders);
        $rev2->assertStatus(200);

        // Customer accepts provider suggestion #2 -> immediately SCHEDULE_CONFIRMED + IN_RESOLUTION + WARRANTY_JOB
        $accept = $this->postJson("/api/v1/after-sales/cases/{$caseId}/schedule-response", [
            'decision' => 'ACCEPT_SUGGESTED',
            'selected_schedule' => 'Rabu, 07 Jan 2027, 09:30 WIB',
        ], $custHeaders);

        $accept->assertStatus(200)
            ->assertJsonPath('data.main_status', 'IN_RESOLUTION')
            ->assertJsonPath('data.schedule_status', 'SCHEDULE_CONFIRMED')
            ->assertJsonPath('data.agreed_schedule', 'Rabu, 07 Jan 2027, 09:30 WIB');

        $this->assertDatabaseHas('case_external_refs', [
            'case_id' => $caseId,
            'target_service' => '05B',
            'purpose' => 'WARRANTY_JOB',
        ]);
    }

    public function test_service_warranty_refund_auto_dispatches_to_finance_and_completes(): void
    {
        $entitlement = $this->seedServiceOrderAndEntitlement('ord-srv-ref-1', 'cust-ref-1', 'org-prov-3');
        $custHeaders = $this->customerHeaders('cust-ref-1');
        $provHeaders = $this->providerHeaders('prov-3', 'org-prov-3');

        // 1. Customer submits SERVICE_WARRANTY with REFUND
        $submitRes = $this->postJson('/api/v1/after-sales/cases', [
            'source_order_kind' => 'SERVICE',
            'source_order_id' => 'ord-srv-ref-1',
            'case_type' => 'SERVICE_WARRANTY',
            'initial_solution' => 'REFUND',
            'reason_code' => 'SERVICE_NOT_RESOLVED',
            'description' => 'Masalah tidak teratasi, mohon pengembalian dana ke S-Pay.',
            'entitlement_id' => $entitlement->id,
        ], $custHeaders);

        $submitRes->assertStatus(201)
            ->assertJsonPath('data.initial_solution', 'REFUND');

        $caseId = $submitRes->json('data.id');

        // 2. Provider ACCs refund -> IN_RESOLUTION + auto-dispatches REFUND_DECISION to Finance 06
        $accRes = $this->postJson("/api/v1/after-sales/business/cases/{$caseId}/decision", [
            'action' => 'ACCEPT_INITIAL',
            'reason' => 'Refund garansi jasa disetujui.',
            'case_version' => 1,
        ], $provHeaders);

        $accRes->assertStatus(200)
            ->assertJsonPath('data.main_status', 'IN_RESOLUTION')
            ->assertJsonPath('data.agreed_solution', 'REFUND');

        $this->assertDatabaseHas('case_external_refs', [
            'case_id' => $caseId,
            'target_service' => '06',
            'purpose' => 'REFUND_DECISION',
        ]);

        // 3. Finance completes refund (SUCCEEDED) -> Provider completes case -> COMPLETED + entitlement CONSUMED
        /** @var InMemoryResolutionCoordinator $coordinator */
        $coordinator = app(ResolutionCoordinatorInterface::class);
        $coordinator->setExternalStatus($caseId, 'SUCCEEDED');

        $completeRes = $this->postJson("/api/v1/after-sales/business/cases/{$caseId}/complete", [
            'evidence_ref' => 'finance/refund-spay-verified',
        ], $provHeaders);

        $completeRes->assertStatus(200)
            ->assertJsonPath('data.main_status', 'COMPLETED');

        $entitlement->refresh();
        $this->assertEquals('CONSUMED', $entitlement->status);
    }
}

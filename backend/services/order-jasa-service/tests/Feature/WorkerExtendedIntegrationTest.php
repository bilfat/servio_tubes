<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Contracts\IdentityServiceClientInterface;
use App\Infrastructure\Identity\IdentityServiceClient;
use App\Models\BookingActiveAssignment;
use App\Models\DiagnosisVersion;
use App\Models\FollowupOrderDraft;
use App\Models\ServiceBooking;
use App\Models\ServiceOrder;
use App\Models\ServiceOrderEvent;
use App\Models\ServicePartItem;
use App\Models\ServiceVisit;
use App\Models\ServiceWarrantyJob;
use App\Models\ServiceWorkItem;
use App\Models\WorkerAssignmentAttempt;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class WorkerExtendedIntegrationTest extends TestCase
{
    protected function setUp(): void
    {
        // Guard against prior tests (e.g. RealMicroserviceE2EIntegrationTest) leaking FORCE_REAL_MICROSERVICES=true
        putenv('FORCE_REAL_MICROSERVICES');
        unset($_ENV['FORCE_REAL_MICROSERVICES'], $_SERVER['FORCE_REAL_MICROSERVICES']);

        parent::setUp();
    }

    public function test_worker_can_upload_media_without_idempotency_key_and_receives_public_storage_url(): void
    {
        Storage::fake('public');

        $workerHeaders = $this->workerHeaders('WORKER-MEDIA-01', 'ORG-PROVIDER-01');
        $file = $this->fakePng('diagnosis-ac.png');

        $res = $this->post('/api/v1/order-jasa/worker/media', [
            'file' => $file,
            'purpose' => 'DIAGNOSIS',
        ], $workerHeaders);

        $res->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.purpose', 'DIAGNOSIS');

        $path = $res->json('data.path');
        $url = $res->json('data.url');

        $this->assertNotEmpty($path);
        $this->assertStringStartsWith('worker_media/', $path);
        $this->assertSame('/storage/' . $path, $url);
        Storage::disk('public')->assertExists($path);
    }

    public function test_worker_media_rejects_invalid_file_or_purpose_and_blocks_customer(): void
    {
        Storage::fake('public');

        $workerHeaders = $this->workerHeaders('WORKER-MEDIA-02', 'ORG-PROVIDER-01');
        $badFile = UploadedFile::fake()->create('malware.txt', 10, 'text/plain');

        $this->post('/api/v1/order-jasa/worker/media', [
            'file' => $badFile,
            'purpose' => 'DIAGNOSIS',
        ], $workerHeaders)->assertStatus(422);

        $goodFile = $this->fakePng('valid.png');
        $this->post('/api/v1/order-jasa/worker/media', [
            'file' => $goodFile,
            'purpose' => 'INVALID_PURPOSE',
        ], $workerHeaders)->assertStatus(422);

        $custHeaders = $this->customerHeaders('CUST-MEDIA-01');
        $this->post('/api/v1/order-jasa/worker/media', [
            'file' => $goodFile,
            'purpose' => 'DIAGNOSIS',
        ], $custHeaders)->assertStatus(403);
    }

    public function test_internal_create_warranty_job_never_uses_hardcoded_dev_uuid(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['success' => true], 201),
        ]);

        // 1. Source order with active assignment worker
        $orderWithWorker = $this->seedOrderGraph('CUST-W-1', 'ORG-WARR-1', 'WORKER-ORIG-99', 'COMPLETED');

        $res1 = $this->postJson('/internal/v1/order-jasa/warranty-jobs', [
            'case_id' => 'CASE-NO-DEV-UUID-1',
            'source_order_id' => $orderWithWorker->id,
            'provider_org_id' => 'ORG-WARR-1',
            'customer_id' => 'CUST-W-1',
            'scope_description' => 'Cek ulang kebocoran freon',
        ], $this->internalHeaders());

        $res1->assertStatus(201);
        $this->assertSame('WORKER-ORIG-99', $res1->json('data.worker_id'));
        $this->assertNotSame('acfdfc27-9ba5-472f-bec1-3c372f47fff6', $res1->json('data.worker_id'));

        // 2. Source order with NO worker assigned -> worker_id must stay null
        $orderWithoutWorker = $this->seedOrderGraph('CUST-W-2', 'ORG-WARR-1', null, 'COMPLETED');

        $res2 = $this->postJson('/internal/v1/order-jasa/warranty-jobs', [
            'case_id' => 'CASE-NO-DEV-UUID-2',
            'source_order_id' => $orderWithoutWorker->id,
            'provider_org_id' => 'ORG-WARR-1',
            'customer_id' => 'CUST-W-2',
            'scope_description' => 'Klaim garansi tanpa teknisi awal',
        ], $this->internalHeaders());

        $res2->assertStatus(201);
        $this->assertNull($res2->json('data.worker_id'));
    }

    public function test_worker_warranty_jobs_filters_by_worker_or_unassigned_same_org_and_enriches_order_fields(): void
    {
        $sourceOrder = $this->seedOrderGraph('CUST-ENRICH-1', 'ORG-A', 'WORKER-A1', 'COMPLETED');

        $jobOwn = ServiceWarrantyJob::create([
            'case_id' => 'CASE-OWN-1',
            'source_order_id' => $sourceOrder->id,
            'provider_org_id' => 'ORG-A',
            'customer_id' => 'CUST-ENRICH-1',
            'scope_description' => 'Perbaikan ulang kipas outdoor',
            'price_idr' => 0,
            'status' => 'ASSIGNED',
            'worker_id' => 'WORKER-A1',
            'worker_name' => 'Teknisi A1',
        ]);

        $jobUnassignedSameOrg = ServiceWarrantyJob::create([
            'case_id' => 'CASE-POOL-A',
            'source_order_id' => $sourceOrder->id,
            'provider_org_id' => 'ORG-A',
            'customer_id' => 'CUST-ENRICH-1',
            'scope_description' => 'Pool org A',
            'price_idr' => 0,
            'status' => 'ASSIGNED',
            'worker_id' => null,
        ]);

        ServiceWarrantyJob::create([
            'case_id' => 'CASE-OTHER-WORKER',
            'source_order_id' => $sourceOrder->id,
            'provider_org_id' => 'ORG-A',
            'customer_id' => 'CUST-ENRICH-1',
            'scope_description' => 'Milik worker lain',
            'price_idr' => 0,
            'status' => 'ASSIGNED',
            'worker_id' => 'WORKER-A2',
        ]);

        ServiceWarrantyJob::create([
            'case_id' => 'CASE-OTHER-ORG',
            'source_order_id' => $sourceOrder->id,
            'provider_org_id' => 'ORG-B',
            'customer_id' => 'CUST-ENRICH-1',
            'scope_description' => 'Pool org B',
            'price_idr' => 0,
            'status' => 'ASSIGNED',
            'worker_id' => null,
        ]);

        $res = $this->getJson('/api/v1/order-jasa/worker/warranty-jobs', $this->workerHeaders('WORKER-A1', 'ORG-A'));
        $res->assertStatus(200);

        $items = $res->json('data');
        $ids = array_column($items, 'id');

        $this->assertContains($jobOwn->id, $ids);
        $this->assertContains($jobUnassignedSameOrg->id, $ids);
        $this->assertCount(2, $ids);

        $ownPayload = collect($items)->firstWhere('id', $jobOwn->id);
        $this->assertSame($sourceOrder->order_no, $ownPayload['order_no']);
        $this->assertSame('Cuci & Servis AC Split', $ownPayload['service_title']);
        $this->assertSame('Budi Pelanggan', $ownPayload['customer_name']);
        $this->assertSame('+628111222333', $ownPayload['customer_phone']);
        $this->assertSame('Jl. Merdeka No. 10', $ownPayload['address_street']);
        $this->assertSame('Jakarta Selatan', $ownPayload['city_label']);
        $this->assertSame($sourceOrder->complaint_text, $ownPayload['complaint_text']);
        $this->assertIsArray($ownPayload['evidence_photos']);
    }

    public function test_warranty_job_mutations_enforce_403_cross_org_or_worker_and_lock_worker_on_accept(): void
    {
        Http::fake([
            '*' => Http::response(['success' => true], 200),
        ]);

        $sourceOrder = $this->seedOrderGraph('CUST-W-SEC', 'ORG-SEC-A', null, 'COMPLETED');
        $job = ServiceWarrantyJob::create([
            'case_id' => 'CASE-SEC-1',
            'source_order_id' => $sourceOrder->id,
            'provider_org_id' => 'ORG-SEC-A',
            'customer_id' => 'CUST-W-SEC',
            'scope_description' => 'Garansi keamanan akses',
            'price_idr' => 0,
            'status' => 'ASSIGNED',
            'worker_id' => null,
        ]);

        // Cross-org worker blocked on accept/otw/start-work/complete
        $otherOrgHeaders = $this->workerHeaders('WORKER-INTRUDER', 'ORG-SEC-B');
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/accept", [], $otherOrgHeaders)->assertStatus(403);
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/otw", [], $otherOrgHeaders)->assertStatus(403);
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/start-work", [], $otherOrgHeaders)->assertStatus(403);

        $otherOrgCompleteHeaders = $otherOrgHeaders;
        $otherOrgCompleteHeaders['Idempotency-Key'] = 'idemp-warr-403-org';
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/complete", [
            'completion_evidence' => '/storage/worker_media/hack.jpg',
        ], $otherOrgCompleteHeaders)->assertStatus(403);

        // Legitimate worker in ORG-SEC-A accepts -> locks worker_id
        $w1Headers = $this->workerHeaders('WORKER-SEC-1', 'ORG-SEC-A');
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/accept", [], $w1Headers)
            ->assertStatus(200)
            ->assertJsonPath('data.worker_id', 'WORKER-SEC-1')
            ->assertJsonPath('data.status', 'ACCEPTED');

        // Another worker in SAME org is now blocked (403) because worker_id is locked to WORKER-SEC-1
        $w2Headers = $this->workerHeaders('WORKER-SEC-2', 'ORG-SEC-A');
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/otw", [], $w2Headers)->assertStatus(403);

        $w2CompleteHeaders = $w2Headers;
        $w2CompleteHeaders['Idempotency-Key'] = 'idemp-warr-403-w2';
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/complete", [
            'completion_evidence' => '/storage/worker_media/w2.jpg',
        ], $w2CompleteHeaders)->assertStatus(403);
    }

    public function test_provider_dispatch_blocks_unavailable_worker_with_422_and_identity_client_maps_availability(): void
    {
        Http::fake([
            'http://127.0.0.1:8001/internal/v1/users/W-123/access-context' => Http::response([
                'success' => true,
                'data' => [
                    'status' => 'ACTIVE',
                    'memberships' => [
                        [
                            'organization_id' => 'ORG-DISP-1',
                            'status' => 'ACTIVE',
                            'availability_status' => 'UNAVAILABLE',
                            'owner_user_id' => 'OWNER-DISP-1',
                        ],
                    ],
                ],
            ], 200),
            '*' => Http::response(['success' => true], 200),
        ]);

        $order = $this->seedOrderGraph('CUST-DISP-1', 'ORG-DISP-1', null, 'PAID_WAITING_DISPATCH', 'ACCEPTED');

        $provHeaders = $this->providerHeaders('PROV-DISP-1', 'ORG-DISP-1');
        $provHeaders['Idempotency-Key'] = 'idemp-disp-unavail-01';

        $this->postJson("/api/v1/order-jasa/provider/orders/{$order->id}/assign", [
            'worker_id' => 'WORKER-UNAVAILABLE-01',
        ], $provHeaders)
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        // Available worker succeeds
        $provHeaders['Idempotency-Key'] = 'idemp-disp-avail-01';
        $this->postJson("/api/v1/order-jasa/provider/orders/{$order->id}/assign", [
            'worker_id' => 'WORKER-AVAILABLE-01',
        ], $provHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.worker_id', 'WORKER-AVAILABLE-01');

        // Verify real IdentityServiceClient maps availability_status from :8001
        $realClient = new IdentityServiceClient();
        $eligibility = $realClient->verifyWorkerEligibility('W-123', 'ORG-DISP-1');
        $this->assertTrue($eligibility['is_active']);
        $this->assertTrue($eligibility['is_member']);
        $this->assertSame('UNAVAILABLE', $eligibility['availability_status']);
        $this->assertSame('OWNER-DISP-1', $eligibility['owner_user_id']);
    }

    public function test_tracking_privacy_and_live_gps_location_updates(): void
    {
        Http::fake([
            '*' => Http::response(['success' => true], 200),
        ]);

        $order = $this->seedOrderGraph('CUST-TRK-1', 'ORG-TRK-1', 'WORKER-TRK-1', 'WORKER_ACCEPTED');
        $attempt = WorkerAssignmentAttempt::where('order_id', $order->id)->firstOrFail();

        $custHeaders = $this->customerHeaders('CUST-TRK-1');
        $otherCustHeaders = $this->customerHeaders('CUST-TRK-OTHER');
        $workerHeaders = $this->workerHeaders('WORKER-TRK-1', 'ORG-TRK-1');
        $otherWorkerHeaders = $this->workerHeaders('WORKER-TRK-OTHER', 'ORG-TRK-1');

        // 1. Before OTW, tracking must hide worker_location (null)
        $this->getJson("/api/v1/order-jasa/orders/{$order->id}/tracking", $custHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.order_id', $order->id)
            ->assertJsonPath('data.status', 'WORKER_ACCEPTED')
            ->assertJsonPath('data.worker_location', null)
            ->assertJsonPath('data.destination.lat', -6.2146)
            ->assertJsonPath('data.destination.lng', 106.8451);

        // 2. Location update rejected before OTW/ARRIVED (422)
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/location", [
            'latitude' => -6.2000,
            'longitude' => 106.8100,
        ], $workerHeaders)->assertStatus(422);

        // 3. Transition to OTW
        $otwHeaders = $workerHeaders;
        $otwHeaders['Idempotency-Key'] = 'idemp-trk-otw-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/visit", ['action' => 'OTW'], $otwHeaders)
            ->assertStatus(200);

        // 4. Other worker cannot push location (403)
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/location", [
            'latitude' => -6.2000,
            'longitude' => 106.8100,
        ], $otherWorkerHeaders)->assertStatus(403);

        // 5. Assigned worker pushes live GPS location
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/location", [
            'latitude' => -6.2088123,
            'longitude' => 106.8455991,
            'accuracy_m' => 15,
            'eta_minutes' => 12,
            'distance_km' => 3.4,
        ], $workerHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.eta_minutes', 12);

        // 6. Customer sees worker_location while OTW
        $trkRes = $this->getJson("/api/v1/order-jasa/orders/{$order->id}/tracking", $custHeaders);
        $trkRes->assertStatus(200)
            ->assertJsonPath('data.status', 'WORKER_ON_THE_WAY')
            ->assertJsonPath('data.eta_minutes', 12);

        $this->assertEqualsWithDelta(-6.2088123, (float) $trkRes->json('data.worker_location.lat'), 0.0001);
        $this->assertEqualsWithDelta(106.8455991, (float) $trkRes->json('data.worker_location.lng'), 0.0001);
        $this->assertNotEmpty($trkRes->json('data.worker_location.updated_at'));

        // 7. IDOR: other customer gets 404
        $this->getJson("/api/v1/order-jasa/orders/{$order->id}/tracking", $otherCustHeaders)->assertStatus(404);

        // 8. Transition to ARRIVED -> still visible, then START_DIAGNOSIS -> worker_location becomes null again!
        $arrHeaders = $workerHeaders;
        $arrHeaders['Idempotency-Key'] = 'idemp-trk-arr-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/visit", ['action' => 'ARRIVED'], $arrHeaders)
            ->assertStatus(200);

        $this->getJson("/api/v1/order-jasa/orders/{$order->id}/tracking", $custHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'WORKER_ARRIVED');
        $this->assertNotNull($this->getJson("/api/v1/order-jasa/orders/{$order->id}/tracking", $custHeaders)->json('data.worker_location'));

        $diagStartHeaders = $workerHeaders;
        $diagStartHeaders['Idempotency-Key'] = 'idemp-trk-diag-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/visit", ['action' => 'START_DIAGNOSIS'], $diagStartHeaders)
            ->assertStatus(200);

        $this->getJson("/api/v1/order-jasa/orders/{$order->id}/tracking", $custHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'DIAGNOSIS_IN_PROGRESS')
            ->assertJsonPath('data.worker_location', null);
    }

    public function test_worker_report_delay_updates_visit_creates_event_notifies_and_handles_repeated_delay(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['success' => true], 201),
            '*' => Http::response(['success' => true], 200),
        ]);

        $order = $this->seedOrderGraph('CUST-DLY-1', 'ORG-DLY-1', 'WORKER-DLY-1', 'WORKER_ON_THE_WAY');
        $attempt = WorkerAssignmentAttempt::where('order_id', $order->id)->firstOrFail();

        ServiceVisit::where('order_id', $order->id)->update(['eta_minutes' => 20]);

        $workerHeaders = $this->workerHeaders('WORKER-DLY-1', 'ORG-DLY-1');
        $workerHeaders['Idempotency-Key'] = 'idemp-delay-visit-01';

        $res1 = $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/delay", [
            'delay_minutes' => 15,
            'reason' => 'Macet lalu lintas di tol dalam kota',
        ], $workerHeaders);

        $res1->assertStatus(200)
            ->assertJsonPath('data.visit.delay_minutes', 15)
            ->assertJsonPath('data.visit.delay_reason', 'Macet lalu lintas di tol dalam kota')
            ->assertJsonPath('data.visit.eta_minutes', 35);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === 'CUST-DLY-1'
            && ($req['category'] ?? null) === 'ORDER'
            && ($req['event_type'] ?? null) === 'order_jasa.visit.delayed'
        );

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_role'] ?? null) === 'PROVIDER'
            && ($req['category'] ?? null) === 'ORDER'
            && ($req['event_type'] ?? null) === 'order_jasa.visit.delayed'
        );

        // Repeated delay updates active fields and adds second timeline event
        $workerHeaders['Idempotency-Key'] = 'idemp-delay-visit-02';
        $res2 = $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/delay", [
            'delay_minutes' => 30,
            'reason' => 'Hujan deras dan banjir lokal',
        ], $workerHeaders);

        $res2->assertStatus(200)
            ->assertJsonPath('data.visit.delay_minutes', 30)
            ->assertJsonPath('data.visit.delay_reason', 'Hujan deras dan banjir lokal')
            ->assertJsonPath('data.visit.eta_minutes', 50);

        $delayEvents = ServiceOrderEvent::where('order_id', $order->id)
            ->where('event_type', 'VISIT_DELAYED')
            ->orderBy('sequence_no')
            ->get();
        $this->assertCount(2, $delayEvents);

        // Tracking endpoint exposes delay info
        $this->getJson("/api/v1/order-jasa/orders/{$order->id}/tracking", $this->customerHeaders('CUST-DLY-1'))
            ->assertStatus(200)
            ->assertJsonPath('data.delay.minutes', 30)
            ->assertJsonPath('data.delay.reason', 'Hujan deras dan banjir lokal');
    }

    public function test_follow_up_draft_requires_diagnosis_and_auto_closes_open_visit_and_customer_confirm_creates_rp0_order_once(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['success' => true], 201),
            '*' => Http::response(['success' => true], 200),
        ]);

        $order = $this->seedOrderGraph('CUST-FU-1', 'ORG-FU-1', 'WORKER-FU-1', 'DIAGNOSIS_IN_PROGRESS');
        $attempt = WorkerAssignmentAttempt::where('order_id', $order->id)->firstOrFail();

        $workerHeaders = $this->workerHeaders('WORKER-FU-1', 'ORG-FU-1');

        // 1. Missing DiagnosisVersion -> 422
        $workerHeaders['Idempotency-Key'] = 'idemp-fu-draft-nodiag';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/follow-up-draft", [
            'notes' => 'Sparepart belum tersedia',
        ], $workerHeaders)->assertStatus(422);

        // 2. Submit diagnosis first
        $diagHeaders = $workerHeaders;
        $diagHeaders['Idempotency-Key'] = 'idemp-fu-diag-01';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/diagnosis", [
            'findings' => 'Kompresor AC mati total',
            'suspected_cause' => 'Spool terbakar',
            'recommended_actions' => 'Ganti kompresor 1PK',
            'work_items' => [
                ['name' => 'Jasa Ganti Kompresor', 'quantity' => 1, 'unit_price_idr' => 350000],
            ],
            'part_items' => [
                ['part_name' => 'Kompresor Panasonic 1PK', 'source' => 'PROVIDER_SUPPLIED', 'quantity' => 1, 'unit_price_idr' => 1200000],
            ],
        ], $diagHeaders)->assertStatus(201);

        $order->refresh();
        $this->assertSame('DIAGNOSIS_SUBMITTED', $order->status);

        // 3. Create follow-up draft -> auto-closes origin visit & releases BookingActiveAssignment
        $workerHeaders['Idempotency-Key'] = 'idemp-fu-draft-01';
        $draftRes = $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/follow-up-draft", [
            'notes' => 'Menunggu stok kompresor 1PK dari gudang mitra',
            'recommended_parts' => ['Kompresor Panasonic 1PK'],
            'recommended_date' => '2026-12-20',
            'recommended_slot' => '10:00 - 12:00 WIB',
        ], $workerHeaders);

        $draftRes->assertStatus(201)
            ->assertJsonPath('data.status', 'DRAFT')
            ->assertJsonPath('data.eligibility_reason', 'SPAREPART_OR_FOLLOWUP');

        $order->refresh();
        $visit = ServiceVisit::where('order_id', $order->id)->firstOrFail();
        $this->assertSame('VISIT_CLOSED', $order->status);
        $this->assertSame('CLOSED', $visit->status);
        $this->assertNull(BookingActiveAssignment::where('booking_id', $order->booking->id)->first());

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && ($req['recipient_user_id'] ?? null) === 'CUST-FU-1'
            && ($req['category'] ?? null) === 'ORDER'
            && ($req['event_type'] ?? null) === 'order_jasa.followup.proposed'
            && ($req['target_route'] ?? null) === "/orders/{$order->id}"
        );

        // 4. Resources include follow_up_draft & provider_owner_user_id
        $custHeaders = $this->customerHeaders('CUST-FU-1');
        $custOrderRes = $this->getJson("/api/v1/order-jasa/orders/{$order->id}", $custHeaders)->assertStatus(200);
        $this->assertNotNull($custOrderRes->json('data.follow_up_draft'));
        $this->assertNotEmpty($custOrderRes->json('data.provider_owner_user_id'));

        $workerTaskRes = $this->getJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}", $workerHeaders)->assertStatus(200);
        $this->assertNotNull($workerTaskRes->json('data.order.follow_up_draft'));
        $this->assertNotEmpty($workerTaskRes->json('data.order.provider_owner_user_id'));

        // 5. Non-customer role cannot confirm follow-up (403)
        $workerConfirmHeaders = $workerHeaders;
        $workerConfirmHeaders['Idempotency-Key'] = 'idemp-fu-confirm-w';
        $this->postJson("/api/v1/order-jasa/orders/{$order->id}/follow-up-confirm", [
            'scheduled_start_at' => now()->addDays(2)->format('Y-m-d 10:00:00'),
        ], $workerConfirmHeaders)->assertStatus(403);

        // 6. Customer confirms follow-up -> creates new Rp 0 order
        $custConfirmHeaders = $custHeaders;
        $custConfirmHeaders['Idempotency-Key'] = 'idemp-fu-confirm-01';
        $confirmRes = $this->postJson("/api/v1/order-jasa/orders/{$order->id}/follow-up-confirm", [
            'scheduled_start_at' => now()->addDays(2)->format('Y-m-d 10:00:00'),
            'scheduled_end_at' => now()->addDays(2)->format('Y-m-d 12:00:00'),
        ], $custConfirmHeaders);

        $confirmRes->assertStatus(201)
            ->assertJsonPath('data.diagnosis_fee_idr', 0)
            ->assertJsonPath('data.diagnosis_fee_exemption_type', 'FOLLOWUP_REUSE')
            ->assertJsonPath('data.original_order_id', $order->id)
            ->assertJsonPath('data.status', 'PAID_WAITING_DISPATCH')
            ->assertJsonPath('data.provider_decision_status', 'ACCEPTED');

        $newOrderId = $confirmRes->json('data.id');
        $this->assertNotSame($order->id, $newOrderId);

        $draft = FollowupOrderDraft::where('origin_order_id', $order->id)->firstOrFail();
        $this->assertSame('ACTIVATED', $draft->status);
        $this->assertSame($newOrderId, $draft->activated_order_id);

        // Copied diagnosis + work items + part items exist on new order
        $copiedDiag = DiagnosisVersion::where('order_id', $newOrderId)->first();
        $this->assertNotNull($copiedDiag);
        $this->assertCount(1, ServiceWorkItem::where('diagnosis_version_id', $copiedDiag->id)->get());
        $this->assertCount(1, ServicePartItem::where('diagnosis_version_id', $copiedDiag->id)->get());

        // 7. Duplicate confirm (new Idempotency-Key) returns 409
        $custConfirmHeaders['Idempotency-Key'] = 'idemp-fu-confirm-02';
        $this->postJson("/api/v1/order-jasa/orders/{$order->id}/follow-up-confirm", [
            'scheduled_start_at' => now()->addDays(3)->format('Y-m-d 10:00:00'),
        ], $custConfirmHeaders)->assertStatus(409);
    }

    public function test_follow_up_confirm_rejects_expired_draft_with_422(): void
    {
        $order = $this->seedOrderGraph('CUST-FU-EXP', 'ORG-FU-EXP', 'WORKER-FU-EXP', 'VISIT_CLOSED');
        $visit = ServiceVisit::where('order_id', $order->id)->firstOrFail();
        $diag = DiagnosisVersion::forceCreate([
            'id' => (string) Str::ulid(),
            'order_id' => $order->id,
            'visit_id' => $visit->id,
            'version_no' => 1,
            'status' => 'SUBMITTED',
            'worker_id' => 'WORKER-FU-EXP',
            'findings' => 'Perlu part',
            'work_subtotal_idr' => 100000,
            'provider_part_subtotal_idr' => 0,
            'service_total_base_idr' => 100000,
            'currency' => 'IDR',
            'submitted_at' => now()->subDays(8),
            'created_at' => now()->subDays(8),
            'updated_at' => now()->subDays(8),
        ]);

        FollowupOrderDraft::forceCreate([
            'id' => (string) Str::ulid(),
            'origin_order_id' => $order->id,
            'customer_id' => 'CUST-FU-EXP',
            'provider_org_id' => 'ORG-FU-EXP',
            'diagnosis_version_id' => $diag->id,
            'service_offering_id' => 'srv-ac-01',
            'draft_snapshot' => ['notes' => 'Expired draft'],
            'diagnosis_reuse_entitlement_hash' => hash('sha256', "followup:{$order->id}:{$diag->id}"),
            'status' => 'DRAFT',
            'eligibility_reason' => 'SPAREPART_OR_FOLLOWUP',
            'expires_at' => now()->subMinute(),
            'created_at' => now()->subDays(8),
            'updated_at' => now()->subDays(8),
        ]);

        $custHeaders = $this->customerHeaders('CUST-FU-EXP');
        $custHeaders['Idempotency-Key'] = 'idemp-followup-exp-01';

        $this->postJson("/api/v1/order-jasa/orders/{$order->id}/follow-up-confirm", [
            'scheduled_start_at' => now()->addDay()->format('Y-m-d 10:00:00'),
        ], $custHeaders)->assertStatus(422);
    }

    public function test_follow_up_draft_rejects_invalid_and_terminal_origin_statuses_even_with_diagnosis(): void
    {
        $invalidStatuses = ['CANCELLED', 'EXECUTION_IN_PROGRESS', 'COMPLETED', 'ASSIGNED_WAITING_WORKER'];

        foreach ($invalidStatuses as $idx => $status) {
            $workerId = "WORKER-GUARD-{$idx}";
            $order = $this->seedOrderGraph("CUST-GUARD-{$idx}", "ORG-GUARD-{$idx}", $workerId, $status);
            $visit = ServiceVisit::where('order_id', $order->id)->firstOrFail();
            $attempt = WorkerAssignmentAttempt::where('order_id', $order->id)->firstOrFail();

            DiagnosisVersion::forceCreate([
                'id' => (string) Str::ulid(),
                'order_id' => $order->id,
                'visit_id' => $visit->id,
                'version_no' => 1,
                'status' => 'SUBMITTED',
                'worker_id' => $workerId,
                'findings' => 'Temuan awal',
                'work_subtotal_idr' => 100000,
                'provider_part_subtotal_idr' => 0,
                'service_total_base_idr' => 100000,
                'currency' => 'IDR',
                'submitted_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $headers = $this->workerHeaders($workerId, "ORG-GUARD-{$idx}");
            $headers['Idempotency-Key'] = 'idemp-fu-guard-' . $idx . '-' . Str::random(8);

            $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt->id}/follow-up-draft", [
                'notes' => 'Mencoba buat draft pada status terlarang',
            ], $headers)->assertStatus(422);
        }
    }

    public function test_provider_name_resolution_is_batched_without_n_plus_one_queries(): void
    {
        $workerId = 'WORKER-BATCH-' . Str::random(4);
        $customerId = 'CUST-BATCH-' . Str::random(4);

        for ($i = 1; $i <= 3; $i++) {
            $orgId = "ORG-BATCH-{$i}-" . Str::random(6);
            $order = $this->seedOrderGraph($customerId, $orgId, $workerId, 'COMPLETED');

            ServiceWarrantyJob::create([
                'case_id' => 'CASE-BATCH-' . $i . '-' . Str::random(6),
                'source_order_id' => $order->id,
                'provider_org_id' => $orgId,
                'customer_id' => $customerId,
                'scope_description' => "Batch warranty check {$i}",
                'price_idr' => 0,
                'status' => 'ASSIGNED',
                'worker_id' => $workerId,
            ]);
        }

        DB::enableQueryLog();
        DB::flushQueryLog();

        $this->getJson('/api/v1/order-jasa/worker/warranty-jobs', $this->workerHeaders($workerId, 'ORG-BATCH-1'))
            ->assertStatus(200)
            ->assertJsonCount(3, 'data');

        $orgQueriesAfterWarranty = collect(DB::getQueryLog())
            ->filter(fn (array $q) => str_contains($q['query'], 'organization_profiles'))
            ->count();
        $this->assertLessThanOrEqual(1, $orgQueriesAfterWarranty);

        // Fresh orgs for worker/tasks & orders index collections
        $workerId2 = 'WORKER-BATCH2-' . Str::random(4);
        $customerId2 = 'CUST-BATCH2-' . Str::random(4);
        for ($i = 1; $i <= 3; $i++) {
            $this->seedOrderGraph($customerId2, "ORG-BATCH2-{$i}-" . Str::random(6), $workerId2, 'WORKER_ACCEPTED');
        }

        DB::flushQueryLog();
        $this->getJson('/api/v1/order-jasa/worker/tasks', $this->workerHeaders($workerId2, 'ORG-BATCH2-1'))
            ->assertStatus(200);
        $orgQueriesAfterTasks = collect(DB::getQueryLog())
            ->filter(fn (array $q) => str_contains($q['query'], 'organization_profiles'))
            ->count();
        $this->assertLessThanOrEqual(1, $orgQueriesAfterTasks);

        $customerId3 = 'CUST-BATCH3-' . Str::random(4);
        for ($i = 1; $i <= 3; $i++) {
            $this->seedOrderGraph($customerId3, "ORG-BATCH3-{$i}-" . Str::random(6), $workerId2, 'WORKER_ACCEPTED');
        }

        DB::flushQueryLog();
        $this->getJson('/api/v1/order-jasa/orders', $this->customerHeaders($customerId3))
            ->assertStatus(200);
        $orgQueriesAfterOrders = collect(DB::getQueryLog())
            ->filter(fn (array $q) => str_contains($q['query'], 'organization_profiles'))
            ->count();
        $this->assertLessThanOrEqual(1, $orgQueriesAfterOrders);

        DB::disableQueryLog();
    }

    public function test_stale_rejected_attempt_cannot_mutate_reassigned_order_via_lifecycle_endpoints(): void
    {
        Http::fake([
            '*' => Http::response(['success' => true], 200),
        ]);

        $order = $this->seedOrderGraph('CUST-OWN-1', 'ORG-OWN-1', null, 'PAID_WAITING_DISPATCH');
        $booking = ServiceBooking::where('order_id', $order->id)->firstOrFail();

        $provHeaders = $this->providerHeaders('PROV-OWN-1', 'ORG-OWN-1');
        $wAHeaders = $this->workerHeaders('WORKER-OWN-A', 'ORG-OWN-1');
        $wBHeaders = $this->workerHeaders('WORKER-OWN-B', 'ORG-OWN-1');

        // 1. Assign Worker A (attempt1) -> Worker A rejects
        $assignA = $provHeaders;
        $assignA['Idempotency-Key'] = 'idemp-assign-own-a-001';
        $resAssignA = $this->postJson("/api/v1/order-jasa/provider/orders/{$order->id}/assign", [
            'worker_id' => 'WORKER-OWN-A',
        ], $assignA)->assertStatus(200);
        $attempt1Id = $resAssignA->json('data.attempt_id');

        $rejectA = $wAHeaders;
        $rejectA['Idempotency-Key'] = 'idemp-reject-own-a-001';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt1Id}/respond", [
            'decision' => 'REJECT',
            'reason' => 'SCHEDULE_CONFLICT',
        ], $rejectA)->assertStatus(200);

        // 2. Reassign to Worker B (attempt2) -> Worker B accepts & goes OTW
        $assignB = $provHeaders;
        $assignB['Idempotency-Key'] = 'idemp-assign-own-b-001';
        $resAssignB = $this->postJson("/api/v1/order-jasa/provider/orders/{$order->id}/assign", [
            'worker_id' => 'WORKER-OWN-B',
        ], $assignB)->assertStatus(200);
        $attempt2Id = $resAssignB->json('data.attempt_id');

        $acceptB = $wBHeaders;
        $acceptB['Idempotency-Key'] = 'idemp-accept-own-b-001';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt2Id}/respond", [
            'decision' => 'ACCEPT',
        ], $acceptB)->assertStatus(200);

        $otwB = $wBHeaders;
        $otwB['Idempotency-Key'] = 'idemp-otw-own-b-0001';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt2Id}/visit", [
            'action' => 'OTW',
        ], $otwB)->assertStatus(200);

        // 3. Worker A tries to mutate using stale attempt1Id -> all rejected cleanly without mutating order/visit
        $staleOtw = $wAHeaders;
        $staleOtw['Idempotency-Key'] = 'idemp-stale-otw-a-001';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt1Id}/visit", [
            'action' => 'OTW',
        ], $staleOtw)->assertStatus(422);

        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt1Id}/location", [
            'latitude' => -6.2000,
            'longitude' => 106.8000,
        ], $wAHeaders)->assertStatus(422);

        $staleDelay = $wAHeaders;
        $staleDelay['Idempotency-Key'] = 'idemp-stale-delay-a-001';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt1Id}/delay", [
            'delay_minutes' => 20,
            'reason' => 'Fake stale delay',
        ], $staleDelay)->assertStatus(422);

        $staleFollowUp = $wAHeaders;
        $staleFollowUp['Idempotency-Key'] = 'idemp-stale-fu-a-001';
        $this->postJson("/api/v1/order-jasa/worker/tasks/{$attempt1Id}/follow-up-draft", [
            'notes' => 'Fake stale follow-up',
        ], $staleFollowUp)->assertStatus(422);

        // Verify order, visit, and active assignment still belong untouched to Worker B
        $order->refresh();
        $visit = ServiceVisit::where('order_id', $order->id)->firstOrFail();
        $active = BookingActiveAssignment::where('booking_id', $booking->id)->firstOrFail();

        $this->assertSame('WORKER_ON_THE_WAY', $order->status);
        $this->assertSame('WORKER-OWN-B', $visit->worker_id);
        $this->assertNull($visit->last_worker_lat);
        $this->assertNull($visit->delay_minutes);
        $this->assertSame($attempt2Id, $active->attempt_id);
        $this->assertSame('WORKER-OWN-B', $active->worker_id);
    }

    public function test_warranty_job_enforces_strict_status_transitions_and_blocks_double_claim_or_terminal_mutations(): void
    {
        Http::fake([
            '*' => Http::response(['success' => true], 200),
        ]);

        $sourceOrder = $this->seedOrderGraph('CUST-W-GUARD', 'ORG-WG-1', null, 'COMPLETED');
        $job = ServiceWarrantyJob::create([
            'case_id' => 'CASE-GUARD-1',
            'source_order_id' => $sourceOrder->id,
            'provider_org_id' => 'ORG-WG-1',
            'customer_id' => 'CUST-W-GUARD',
            'scope_description' => 'Perbaikan kebocoran katup',
            'price_idr' => 0,
            'status' => 'ASSIGNED',
            'worker_id' => null,
        ]);

        $w1Headers = $this->workerHeaders('WORKER-WG-1', 'ORG-WG-1');
        $w2Headers = $this->workerHeaders('WORKER-WG-2', 'ORG-WG-1');

        // Cannot OTW, start-work, or complete before accept
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/otw", [], $w1Headers)->assertStatus(409);
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/start-work", [], $w1Headers)->assertStatus(409);
        $compEarlyHeaders = $w1Headers;
        $compEarlyHeaders['Idempotency-Key'] = 'idemp-wg-early-comp-01';
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/complete", [
            'completion_evidence' => '/storage/worker_media/early.jpg',
        ], $compEarlyHeaders)->assertStatus(409);

        // Worker 1 accepts -> locks worker_id and status ACCEPTED
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/accept", [], $w1Headers)
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'ACCEPTED')
            ->assertJsonPath('data.worker_id', 'WORKER-WG-1');

        // Double-claim by Worker 2 or duplicate accept by Worker 1 rejected
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/accept", [], $w2Headers)->assertStatus(403);
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/accept", [], $w1Headers)->assertStatus(409);

        // Worker 1 OTW -> cannot complete directly from OTW without start-work
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/otw", [], $w1Headers)
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'OTW');

        $compOtwHeaders = $w1Headers;
        $compOtwHeaders['Idempotency-Key'] = 'idemp-wg-otw-comp-01';
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/complete", [
            'completion_evidence' => '/storage/worker_media/otw.jpg',
        ], $compOtwHeaders)->assertStatus(409);

        // Worker 1 start-work -> IN_PROGRESS -> complete -> COMPLETED
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/start-work", [], $w1Headers)
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'IN_PROGRESS');

        $compHeaders = $w1Headers;
        $compHeaders['Idempotency-Key'] = 'idemp-wg-comp-0001';
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/complete", [
            'completion_evidence' => '/storage/worker_media/done.jpg',
            'notes' => 'Katup sudah diganti',
        ], $compHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'COMPLETED');

        // Same Idempotency-Key replays cached 200; new Idempotency-Key or otw/start-work on COMPLETED rejected (409)
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/complete", [
            'completion_evidence' => '/storage/worker_media/done.jpg',
            'notes' => 'Katup sudah diganti',
        ], $compHeaders)->assertStatus(200);

        $compDupHeaders = $w1Headers;
        $compDupHeaders['Idempotency-Key'] = 'idemp-wg-comp-0002';
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/complete", [
            'completion_evidence' => '/storage/worker_media/done2.jpg',
        ], $compDupHeaders)->assertStatus(409);

        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/otw", [], $w1Headers)->assertStatus(409);
        $this->postJson("/api/v1/order-jasa/worker/warranty-jobs/{$job->id}/start-work", [], $w1Headers)->assertStatus(409);
    }

    public function test_provider_order_show_exposes_visit_telemetry_delay_and_follow_up_draft(): void
    {
        $order = $this->seedOrderGraph('CUST-PROV-EXP-1', 'ORG-PROV-EXP-1', 'WORKER-PROV-EXP-1', 'WORKER_ON_THE_WAY');
        $visit = ServiceVisit::where('order_id', $order->id)->firstOrFail();

        $visit->forceFill([
            'last_worker_lat' => -6.2088123,
            'last_worker_lng' => 106.8455991,
            'last_location_at' => now(),
            'eta_minutes' => 42,
            'distance_km' => 4.75,
            'delay_minutes' => 20,
            'delay_reason' => 'Kemacetan parah di jalan protokol',
            'delayed_at' => now(),
        ])->save();

        $diag = DiagnosisVersion::forceCreate([
            'id' => (string) Str::ulid(),
            'order_id' => $order->id,
            'visit_id' => $visit->id,
            'version_no' => 1,
            'status' => 'SUBMITTED',
            'worker_id' => 'WORKER-PROV-EXP-1',
            'findings' => 'Modul PCB rusak',
            'work_subtotal_idr' => 150000,
            'provider_part_subtotal_idr' => 350000,
            'service_total_base_idr' => 500000,
            'currency' => 'IDR',
            'submitted_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        FollowupOrderDraft::forceCreate([
            'id' => (string) Str::ulid(),
            'origin_order_id' => $order->id,
            'customer_id' => 'CUST-PROV-EXP-1',
            'provider_org_id' => 'ORG-PROV-EXP-1',
            'diagnosis_version_id' => $diag->id,
            'service_offering_id' => 'srv-ac-01',
            'draft_snapshot' => [
                'notes' => 'Menunggu modul PCB dari gudang',
                'recommended_parts' => ['Modul PCB AC'],
                'recommended_date' => '2026-12-22',
                'recommended_slot' => '13:00 - 15:00 WIB',
            ],
            'diagnosis_reuse_entitlement_hash' => hash('sha256', "followup:{$order->id}:{$diag->id}"),
            'status' => 'DRAFT',
            'eligibility_reason' => 'SPAREPART_OR_FOLLOWUP',
            'expires_at' => now()->addDays(7),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $provHeaders = $this->providerHeaders('PROV-EXP-1', 'ORG-PROV-EXP-1');

        $showRes = $this->getJson("/api/v1/order-jasa/provider/orders/{$order->id}", $provHeaders);
        $showRes->assertStatus(200)
            ->assertJsonPath('data.visit.delay_minutes', 20)
            ->assertJsonPath('data.visit.delay_reason', 'Kemacetan parah di jalan protokol')
            ->assertJsonPath('data.visit.eta_minutes', 42)
            ->assertJsonPath('data.follow_up_draft.origin_order_id', $order->id)
            ->assertJsonPath('data.follow_up_draft.draft_snapshot.notes', 'Menunggu modul PCB dari gudang');

        $this->assertEqualsWithDelta(-6.2088123, (float) $showRes->json('data.visit.last_worker_lat'), 0.0001);
        $this->assertEqualsWithDelta(106.8455991, (float) $showRes->json('data.visit.last_worker_lng'), 0.0001);
        $this->assertNotEmpty($showRes->json('data.visit.last_location_at'));
        $this->assertNotEmpty($showRes->json('data.visit.delayed_at'));

        $indexRes = $this->getJson('/api/v1/order-jasa/provider/orders', $provHeaders);
        $indexRes->assertStatus(200);
        $first = collect($indexRes->json('data'))->firstWhere('id', $order->id);
        $this->assertNotNull($first);
        $this->assertSame(20, $first['visit']['delay_minutes']);
        $this->assertSame('Kemacetan parah di jalan protokol', $first['visit']['delay_reason']);
        $this->assertNotNull($first['follow_up_draft']);
    }

    private function seedOrderGraph(
        string $customerId,
        string $providerOrgId,
        ?string $workerId,
        string $status,
        string $providerDecisionStatus = 'ACCEPTED',
    ): ServiceOrder {
        $now = now();
        $orderId = (string) Str::ulid();

        $order = ServiceOrder::forceCreate([
            'id' => $orderId,
            'order_no' => 'SO-TEST-' . strtoupper(Str::random(6)),
            'customer_id' => $customerId,
            'provider_org_id' => $providerOrgId,
            'service_offering_id' => 'srv-ac-01',
            'service_offering_version' => '1',
            'service_snapshot' => [
                'id' => 'srv-ac-01',
                'title' => 'Cuci & Servis AC Split',
                'provider_org_id' => $providerOrgId,
            ],
            'recipient_snapshot' => [
                'name' => 'Budi Pelanggan',
                'phone' => '+628111222333',
            ],
            'address_snapshot' => [
                'address_line' => 'Jl. Merdeka No. 10',
                'city' => 'Jakarta Selatan',
                'district' => 'Kebayoran Baru',
                'latitude' => -6.2146,
                'longitude' => 106.8451,
            ],
            'complaint_text' => 'AC tidak dingin dan bocor',
            'customer_media_refs' => ['/storage/customer_media/sample.jpg'],
            'diagnosis_fee_idr' => 50000,
            'status' => $status,
            'phase' => $status,
            'provider_decision_status' => $providerDecisionStatus,
            'provider_decision_at' => $providerDecisionStatus === 'ACCEPTED' ? $now : null,
            'version' => 1,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $booking = ServiceBooking::forceCreate([
            'id' => (string) Str::ulid(),
            'order_id' => $orderId,
            'customer_id' => $customerId,
            'provider_org_id' => $providerOrgId,
            'scheduled_start_at' => $now->copy()->addDay(),
            'scheduled_end_at' => $now->copy()->addDay()->addHours(2),
            'timezone' => 'Asia/Jakarta',
            'status' => 'CONFIRMED',
            'schedule_revision' => 0,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $attemptId = null;
        if ($workerId !== null) {
            $attemptId = (string) Str::ulid();
            WorkerAssignmentAttempt::forceCreate([
                'id' => $attemptId,
                'booking_id' => $booking->id,
                'order_id' => $orderId,
                'attempt_no' => 1,
                'worker_id' => $workerId,
                'provider_org_id' => $providerOrgId,
                'status' => 'ACCEPTED',
                'assigned_by_id' => 'PROV-USER-1',
                'assigned_at' => $now,
                'response_due_at' => $now->copy()->addMinutes(30),
                'accepted_at' => $now,
                'worker_capability_snapshot' => ['REPAIR_AC'],
                'worker_membership_snapshot' => ['worker_id' => $workerId, 'name' => 'Teknisi Uji'],
                'version' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            BookingActiveAssignment::forceCreate([
                'booking_id' => $booking->id,
                'attempt_id' => $attemptId,
                'worker_id' => $workerId,
                'status' => 'ACCEPTED',
                'assigned_at' => $now,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        ServiceVisit::forceCreate([
            'id' => (string) Str::ulid(),
            'order_id' => $orderId,
            'assignment_id' => $attemptId,
            'worker_id' => $workerId,
            'status' => $status === 'WORKER_ON_THE_WAY' ? 'ON_THE_WAY' : ($status === 'DIAGNOSIS_IN_PROGRESS' ? 'DIAGNOSING' : 'NOT_STARTED'),
            'otw_at' => $status === 'WORKER_ON_THE_WAY' ? $now : null,
            'version' => 1,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return $order;
    }

    private function fakePng(string $filename): UploadedFile
    {
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');

        return UploadedFile::fake()->createWithContent($filename, $pngBytes);
    }
}

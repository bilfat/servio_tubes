<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Membership;
use App\Models\Organization;
use App\Models\OrganizationProfile;
use App\Models\Role;
use App\Models\RoleAssignment;
use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class WorkerOperationalAndCheckInTest extends TestCase
{
    use DatabaseTransactions;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function seedProviderWithWorker(string $suffix = 'A'): array
    {
        $providerRole = Role::firstOrCreate(['code' => 'SERVICE_PROVIDER'], ['id' => (string) Str::uuid(), 'name' => 'Penyedia Jasa']);
        $workerRole = Role::firstOrCreate(['code' => 'WORKER_TECHNICIAN'], ['id' => (string) Str::uuid(), 'name' => 'Teknisi']);

        $ownerUser = User::create([
            'id' => (string) Str::uuid(),
            'email' => "owner_{$suffix}_" . uniqid() . '@servio.test',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'ACTIVE',
            'authz_version' => 1,
        ]);

        UserProfile::create([
            'user_id' => $ownerUser->id,
            'display_name' => "Owner Bengkel {$suffix}",
        ]);

        $org = Organization::create([
            'id' => (string) Str::uuid(),
            'type' => 'PROVIDER',
            'status' => 'ACTIVE',
            'operational_status' => 'ONLINE_ACCEPTING',
        ]);

        OrganizationProfile::create([
            'organization_id' => $org->id,
            'legal_name' => "PT Bengkel {$suffix} Sejahtera",
            'display_name' => "Bengkel {$suffix} Jaya",
        ]);

        $ownerMembership = Membership::create([
            'id' => (string) Str::uuid(),
            'user_id' => $ownerUser->id,
            'organization_id' => $org->id,
            'kind' => 'OWNER',
            'status' => 'ACTIVE',
            'started_at' => now(),
        ]);

        RoleAssignment::create([
            'id' => (string) Str::uuid(),
            'user_id' => $ownerUser->id,
            'membership_id' => $ownerMembership->id,
            'role_id' => $providerRole->id,
            'status' => 'ACTIVE',
        ]);

        $workerUser = User::create([
            'id' => (string) Str::uuid(),
            'email' => "worker_{$suffix}_" . uniqid() . '@servio.test',
            'password_hash' => Hash::make('Teknisi123!'),
            'status' => 'ACTIVE',
            'authz_version' => 1,
        ]);

        UserProfile::create([
            'user_id' => $workerUser->id,
            'display_name' => "Teknisi {$suffix}",
            'employee_id' => "BGL-TEK-{$suffix}" . random_int(10, 99),
            'photo_path' => '/storage/avatars/initial.jpg',
            'bio' => 'Teknisi HVAC berpengalaman',
        ]);

        $workerMembership = Membership::create([
            'id' => (string) Str::uuid(),
            'user_id' => $workerUser->id,
            'organization_id' => $org->id,
            'kind' => 'WORKER',
            'status' => 'ACTIVE',
            'started_at' => now(),
        ]);

        RoleAssignment::create([
            'id' => (string) Str::uuid(),
            'user_id' => $workerUser->id,
            'membership_id' => $workerMembership->id,
            'role_id' => $workerRole->id,
            'status' => 'ACTIVE',
        ]);

        return [
            'ownerUser' => $ownerUser,
            'ownerMembership' => $ownerMembership,
            'workerUser' => $workerUser,
            'workerMembership' => $workerMembership,
            'org' => $org,
        ];
    }

    public function test_patch_profile_me_can_clear_avatar_with_clear_avatar_flag_or_empty_photo_path(): void
    {
        $ctx = $this->seedProviderWithWorker('AVT');
        $workerAuth = $this->authenticateAs($ctx['workerUser'], 'WORKER_TECHNICIAN', $ctx['org']->id);

        $res1 = $this->withHeaders($workerAuth['headers'])
            ->patchJson('/api/v1/profiles/me', [
                'clear_avatar' => true,
            ]);

        $res1->assertStatus(200)
            ->assertJson([
                'success' => true,
                'code' => 'IDENTITY_PROFILE_UPDATED',
                'data' => [
                    'name' => 'Teknisi AVT',
                    'bio' => 'Teknisi HVAC berpengalaman',
                    'photo_url' => null,
                ],
            ]);

        $this->assertDatabaseHas('user_profiles', [
            'user_id' => $ctx['workerUser']->id,
            'display_name' => 'Teknisi AVT',
            'bio' => 'Teknisi HVAC berpengalaman',
            'photo_path' => null,
        ]);

        // Set avatar again, then clear via photo_path: ""
        $ctx['workerUser']->profile()->update(['photo_path' => '/storage/avatars/second.jpg']);

        $res2 = $this->withHeaders($workerAuth['headers'])
            ->patchJson('/api/v1/profiles/me', [
                'photo_path' => '',
            ]);

        $res2->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'photo_url' => null,
                ],
            ]);

        $this->assertDatabaseHas('user_profiles', [
            'user_id' => $ctx['workerUser']->id,
            'photo_path' => null,
        ]);
    }

    public function test_worker_can_get_and_update_availability_and_dispatch_owner_notification(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['success' => true], 201),
        ]);

        $ctx = $this->seedProviderWithWorker('AVL');
        $workerAuth = $this->authenticateAs($ctx['workerUser'], 'WORKER_TECHNICIAN', $ctx['org']->id);

        $getRes = $this->withHeaders($workerAuth['headers'])
            ->getJson('/api/v1/worker/availability');

        $getRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'status' => 'AVAILABLE',
                    'organization_id' => $ctx['org']->id,
                    'organization_name' => 'Bengkel AVL Jaya',
                ],
            ]);

        $patchInvalid = $this->withHeaders($workerAuth['headers'])
            ->patchJson('/api/v1/worker/availability', [
                'status' => 'BUSY',
            ]);
        $patchInvalid->assertStatus(422);

        $patchRes = $this->withHeaders($workerAuth['headers'])
            ->patchJson('/api/v1/worker/availability', [
                'status' => 'UNAVAILABLE',
            ]);

        $patchRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'status' => 'UNAVAILABLE',
                    'organization_id' => $ctx['org']->id,
                ],
            ]);

        $this->assertDatabaseHas('memberships', [
            'id' => $ctx['workerMembership']->id,
            'availability_status' => 'UNAVAILABLE',
        ]);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && $req->hasHeader('X-Source-Service', 'identity-service')
            && $req['recipient_user_id'] === $ctx['ownerUser']->id
            && $req['category'] === 'SYSTEM'
            && $req['event_type'] === 'worker.availability.changed'
            && $req['target_route'] === '/provider/workers'
        );

        // Owner or customer without WORKER membership is forbidden
        $ownerAuth = $this->authenticateAs($ctx['ownerUser'], 'SERVICE_PROVIDER', $ctx['org']->id);
        $this->withHeaders($ownerAuth['headers'])
            ->getJson('/api/v1/worker/availability')
            ->assertStatus(403);
    }

    public function test_worker_check_in_validates_gps_calculates_on_time_and_late_and_rejects_duplicate(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['success' => true], 201),
        ]);

        $ctx = $this->seedProviderWithWorker('CHK');
        $workerAuth = $this->authenticateAs($ctx['workerUser'], 'WORKER_TECHNICIAN', $ctx['org']->id);

        // Missing GPS fails 422
        $this->withHeaders($workerAuth['headers'])
            ->postJson('/api/v1/worker/check-in', [
                'location_label' => 'Workshop',
            ])
            ->assertStatus(422);

        // Before H-1 hour (07:29 WIB for rule 08:30 WIB) => 422 WORKER_CHECKIN_TOO_EARLY
        Carbon::setTestNow(Carbon::create(2026, 12, 11, 7, 29, 0, 'Asia/Jakarta'));

        $this->withHeaders($workerAuth['headers'])
            ->postJson('/api/v1/worker/check-in', [
                'latitude' => -6.208763,
                'longitude' => 106.845599,
                'accuracy_m' => 10,
                'location_label' => 'Jl. Sudirman Kav 10',
            ])
            ->assertStatus(422)
            ->assertJson([
                'success' => false,
                'code' => 'WORKER_CHECKIN_TOO_EARLY',
            ]);

        // GET /worker/check-ins exposes H-1 window metadata
        $windowRes = $this->withHeaders($workerAuth['headers'])
            ->getJson('/api/v1/worker/check-ins?month=12&year=2026');
        $windowRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'schedule_rule' => [
                        'expected_time' => '08:30',
                        'earliest_time' => '07:30',
                        'window_before_minutes' => 60,
                    ],
                    'checkin_window' => [
                        'earliest_time' => '07:30',
                        'can_check_in_now' => false,
                    ],
                ],
            ]);

        // Day 1: 08:40 WIB (rule 08:30 + 15m grace = 08:45 deadline) => ON_TIME
        Carbon::setTestNow(Carbon::create(2026, 12, 11, 8, 40, 0, 'Asia/Jakarta'));

        $onTimeRes = $this->withHeaders($workerAuth['headers'])
            ->postJson('/api/v1/worker/check-in', [
                'latitude' => -6.208763,
                'longitude' => 106.845599,
                'accuracy_m' => 10,
                'location_label' => 'Jl. Sudirman Kav 10',
                'notes' => 'Siap shift pagi',
            ]);

        $onTimeRes->assertStatus(201)
            ->assertJson([
                'success' => true,
                'data' => [
                    'checkin' => [
                        'work_date' => '2026-12-11',
                        'expected_time' => '08:30',
                        'grace_minutes' => 15,
                        'status' => 'ON_TIME',
                        'late_minutes' => 0,
                        'location_label' => 'Jl. Sudirman Kav 10',
                    ],
                    'summary' => [
                        'total_days' => 1,
                        'on_time_count' => 1,
                        'late_count' => 0,
                        'punctuality_rate_percent' => 100,
                    ],
                ],
            ]);

        Http::assertSent(fn (HttpClientRequest $req) =>
            $req->url() === 'http://127.0.0.1:8010/internal/v1/notifications'
            && $req['recipient_user_id'] === $ctx['ownerUser']->id
            && $req['category'] === 'SYSTEM'
            && $req['event_type'] === 'worker.checkin.recorded'
        );

        // Duplicate check-in on same work_date => 409 WORKER_ALREADY_CHECKED_IN
        $dupRes = $this->withHeaders($workerAuth['headers'])
            ->postJson('/api/v1/worker/check-in', [
                'latitude' => -6.208763,
                'longitude' => 106.845599,
            ]);

        $dupRes->assertStatus(409)
            ->assertJson([
                'success' => false,
                'code' => 'WORKER_ALREADY_CHECKED_IN',
            ]);

        // Day 2: 08:50 WIB (past 08:45 deadline, expected 08:30) => LATE (20 mins)
        Carbon::setTestNow(Carbon::create(2026, 12, 12, 8, 50, 0, 'Asia/Jakarta'));

        $lateRes = $this->withHeaders($workerAuth['headers'])
            ->postJson('/api/v1/worker/check-in', [
                'latitude' => -6.210000,
                'longitude' => 106.850000,
                'accuracy_m' => 15,
                'location_label' => 'Jl. Thamrin',
            ]);

        $lateRes->assertStatus(201)
            ->assertJson([
                'success' => true,
                'data' => [
                    'checkin' => [
                        'work_date' => '2026-12-12',
                        'status' => 'LATE',
                        'late_minutes' => 20,
                    ],
                    'summary' => [
                        'total_days' => 2,
                        'on_time_count' => 1,
                        'late_count' => 1,
                        'punctuality_rate_percent' => 50,
                    ],
                ],
            ]);

        $historyRes = $this->withHeaders($workerAuth['headers'])
            ->getJson('/api/v1/worker/check-ins?month=12&year=2026');

        $historyRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'schedule_rule' => [
                        'expected_time' => '08:30',
                        'grace_minutes' => 15,
                        'timezone' => 'Asia/Jakarta',
                    ],
                    'summary' => [
                        'total_days' => 2,
                        'on_time_count' => 1,
                        'late_count' => 1,
                        'punctuality_rate_percent' => 50,
                    ],
                ],
            ]);

        $this->assertCount(2, $historyRes->json('data.items'));
        $this->assertSame('2026-12-12', $historyRes->json('data.today_checkin.work_date'));

        // Check-in also syncs membership GPS telemetry so provider Radar immediately shows worker position
        $this->assertDatabaseHas('memberships', [
            'id' => $ctx['workerMembership']->id,
            'is_gps_tracking' => true,
            'last_gps_address' => 'Jl. Thamrin',
        ]);
    }

    public function test_worker_gps_location_and_availability_are_exposed_on_provider_workers_endpoint(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['success' => true], 201),
        ]);

        Carbon::setTestNow(Carbon::create(2026, 12, 11, 8, 20, 0, 'Asia/Jakarta'));

        $ctx = $this->seedProviderWithWorker('GPS');
        $workerAuth = $this->authenticateAs($ctx['workerUser'], 'WORKER_TECHNICIAN', $ctx['org']->id);
        $ownerAuth = $this->authenticateAs($ctx['ownerUser'], 'SERVICE_PROVIDER', $ctx['org']->id);

        // Update GPS location
        $locPost = $this->withHeaders($workerAuth['headers'])
            ->postJson('/api/v1/worker/location', [
                'is_tracking' => true,
                'latitude' => -6.214620,
                'longitude' => 106.845130,
                'accuracy_m' => 12,
                'address' => 'Tebet, Jakarta Selatan',
            ]);

        $locPost->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'is_tracking' => true,
                    'accuracy_m' => 12,
                    'address' => 'Tebet, Jakarta Selatan',
                ],
            ]);

        $locGet = $this->withHeaders($workerAuth['headers'])
            ->getJson('/api/v1/worker/location');
        $locGet->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'is_tracking' => true,
                    'address' => 'Tebet, Jakarta Selatan',
                ],
            ]);

        // Check in today so today_checkin is also populated
        $this->withHeaders($workerAuth['headers'])
            ->postJson('/api/v1/worker/check-in', [
                'latitude' => -6.214620,
                'longitude' => 106.845130,
                'location_label' => 'Tebet',
            ])
            ->assertStatus(201);

        // Toggle UNAVAILABLE -> isOnline becomes false
        $this->withHeaders($workerAuth['headers'])
            ->patchJson('/api/v1/worker/availability', ['status' => 'UNAVAILABLE'])
            ->assertStatus(200);

        $workersList = $this->withHeaders($ownerAuth['headers'])
            ->getJson('/api/v1/provider/workers');

        $workersList->assertStatus(200);
        $workers = $workersList->json('data.items');
        $this->assertCount(1, $workers);

        $w = $workers[0];
        $this->assertSame('UNAVAILABLE', $w['availability_status']);
        $this->assertNotNull($w['availability_updated_at']);
        $this->assertFalse($w['isOnline']);
        $this->assertTrue($w['is_gps_tracking']);
        $this->assertEqualsWithDelta(-6.214620, (float) $w['last_gps_lat'], 0.0001);
        $this->assertEqualsWithDelta(106.845130, (float) $w['last_gps_lng'], 0.0001);
        $this->assertSame(12, $w['last_gps_accuracy_m']);
        $this->assertSame('Tebet, Jakarta Selatan', $w['last_gps_address']);
        $this->assertNotNull($w['last_gps_updated_at']);
        $this->assertSame('ON_TIME', $w['today_checkin']['status']);
    }

    public function test_provider_attendance_settings_recap_and_cross_org_isolation(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => Http::response(['success' => true], 201),
        ]);

        $ctxA = $this->seedProviderWithWorker('ORGA');
        $ctxB = $this->seedProviderWithWorker('ORGB');

        $ownerAAuth = $this->authenticateAs($ctxA['ownerUser'], 'SERVICE_PROVIDER', $ctxA['org']->id);
        $workerAAuth = $this->authenticateAs($ctxA['workerUser'], 'WORKER_TECHNICIAN', $ctxA['org']->id);
        $workerBAuth = $this->authenticateAs($ctxB['workerUser'], 'WORKER_TECHNICIAN', $ctxB['org']->id);

        // Worker cannot access provider attendance endpoints (403)
        $this->withHeaders($workerAAuth['headers'])
            ->getJson('/api/v1/provider/attendance-settings')
            ->assertStatus(403);

        $this->withHeaders($workerAAuth['headers'])
            ->getJson('/api/v1/provider/workers/attendance-recap')
            ->assertStatus(403);

        // Provider A updates attendance settings
        $this->withHeaders($ownerAAuth['headers'])
            ->patchJson('/api/v1/provider/attendance-settings', [
                'worker_checkin_time' => '09:00',
                'worker_checkin_grace_minutes' => 10,
            ])
            ->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'worker_checkin_time' => '09:00',
                    'worker_checkin_grace_minutes' => 10,
                    'worker_checkin_timezone' => 'Asia/Jakarta',
                    'worker_checkin_earliest_time' => '08:00',
                    'worker_checkin_window_before_minutes' => 60,
                ],
            ]);

        $this->withHeaders($ownerAAuth['headers'])
            ->getJson('/api/v1/provider/attendance-settings')
            ->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'worker_checkin_time' => '09:00',
                    'worker_checkin_grace_minutes' => 10,
                ],
            ]);

        // Invalid time format or grace > 120 => 422
        $this->withHeaders($ownerAAuth['headers'])
            ->patchJson('/api/v1/provider/attendance-settings', [
                'worker_checkin_time' => '25:99',
                'worker_checkin_grace_minutes' => 150,
            ])
            ->assertStatus(422);

        // Worker A and Worker B check in on same date
        Carbon::setTestNow(Carbon::create(2026, 12, 11, 9, 5, 0, 'Asia/Jakarta'));

        $this->withHeaders($workerAAuth['headers'])
            ->postJson('/api/v1/worker/check-in', ['latitude' => -6.2, 'longitude' => 106.8])
            ->assertStatus(201);

        $this->withHeaders($workerBAuth['headers'])
            ->postJson('/api/v1/worker/check-in', ['latitude' => -6.3, 'longitude' => 106.9])
            ->assertStatus(201);

        // Provider A recap only contains Worker A (and Worker A is ON_TIME under 09:00+10m rule)
        $recapRes = $this->withHeaders($ownerAAuth['headers'])
            ->getJson('/api/v1/provider/workers/attendance-recap?month=12&year=2026');

        $recapRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'schedule_rule' => [
                        'expected_time' => '09:00',
                        'grace_minutes' => 10,
                        'timezone' => 'Asia/Jakarta',
                    ],
                ],
            ]);

        $items = $recapRes->json('data.items');
        $this->assertCount(1, $items);
        $this->assertSame($ctxA['workerUser']->id, $items[0]['worker_user_id']);
        $this->assertSame(1, $items[0]['total_check_ins']);
        $this->assertSame(1, $items[0]['on_time_count']);
        $this->assertSame(0, $items[0]['late_count']);
        $this->assertSame(100, $items[0]['punctuality_rate_percent']);
        $this->assertSame('ON_TIME', $items[0]['today_checkin']['status']);
    }

    public function test_internal_s2s_endpoints_expose_availability_status_and_owner_user_id_and_notification_client_is_resilient(): void
    {
        Http::fake([
            'http://127.0.0.1:8010/internal/v1/notifications' => function () {
                throw new ConnectionException('Notification service down');
            },
        ]);

        $ctx = $this->seedProviderWithWorker('S2S');
        $workerAuth = $this->authenticateAs($ctx['workerUser'], 'WORKER_TECHNICIAN', $ctx['org']->id);

        // Even when notification-service throws ConnectionException, availability update succeeds (never throws)
        $this->withHeaders($workerAuth['headers'])
            ->patchJson('/api/v1/worker/availability', ['status' => 'UNAVAILABLE'])
            ->assertStatus(200);

        $internalKey = 'testing_internal_service_key_2026';

        // Internal access-context exposes availability_status and owner_user_id on worker membership
        $accessRes = $this->withHeaders(['X-Internal-Service-Key' => $internalKey])
            ->getJson("/api/internal/v1/users/{$ctx['workerUser']->id}/access-context");

        $accessRes->assertStatus(200);
        $memberships = $accessRes->json('data.memberships');
        $this->assertNotEmpty($memberships);
        $this->assertSame('UNAVAILABLE', $memberships[0]['availability_status']);
        $this->assertSame($ctx['ownerUser']->id, $memberships[0]['owner_user_id']);

        // Internal organization status & public-profile expose owner_user_id
        $orgStatusRes = $this->withHeaders(['X-Internal-Service-Key' => $internalKey])
            ->getJson("/api/internal/v1/organizations/{$ctx['org']->id}/status");
        $orgStatusRes->assertStatus(200)
            ->assertJson([
                'data' => [
                    'organization_id' => $ctx['org']->id,
                    'owner_user_id' => $ctx['ownerUser']->id,
                ],
            ]);

        $orgPubRes = $this->withHeaders(['X-Internal-Service-Key' => $internalKey])
            ->getJson("/api/internal/v1/organizations/{$ctx['org']->id}/public-profile");
        $orgPubRes->assertStatus(200)
            ->assertJson([
                'data' => [
                    'organization_id' => $ctx['org']->id,
                    'owner_user_id' => $ctx['ownerUser']->id,
                ],
            ]);
    }
}

<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Membership;
use App\Models\WorkerCheckIn;
use App\Services\NotificationClient;
use App\Support\ApiResponse;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class WorkerOperationalController extends Controller
{
    public function __construct(
        private readonly NotificationClient $notificationClient
    ) {}

    public function getAvailability(): JsonResponse
    {
        $membership = $this->resolveActiveWorkerMembership();
        if ($membership instanceof JsonResponse) {
            return $membership;
        }

        return ApiResponse::success(
            $this->formatAvailabilityPayload($membership),
            'IDENTITY_WORKER_AVAILABILITY_LOADED',
            200
        );
    }

    public function updateAvailability(Request $request): JsonResponse
    {
        $membership = $this->resolveActiveWorkerMembership();
        if ($membership instanceof JsonResponse) {
            return $membership;
        }

        $validated = $request->validate([
            'status' => 'required|string|in:AVAILABLE,UNAVAILABLE',
        ]);

        $membership->availability_status = $validated['status'];
        $membership->availability_updated_at = now();
        $membership->save();

        $workerName = $membership->user?->profile?->display_name ?? 'Teknisi';
        $isAvailable = $validated['status'] === 'AVAILABLE';

        $this->notificationClient->dispatchToOrganizationOwner(
            organizationId: $membership->organization_id,
            category: 'SYSTEM',
            eventType: 'worker.availability.changed',
            title: $isAvailable ? "{$workerName} Kini Siap Bertugas" : "{$workerName} Sedang Istirahat",
            summary: $isAvailable
                ? "{$workerName} mengubah status kesiapan menjadi Siap Bertugas."
                : "{$workerName} mengubah status kesiapan menjadi Istirahat.",
            targetRoute: '/provider/workers',
            badgeLabel: $isAvailable ? 'Siap Bertugas' : 'Istirahat',
            metadata: [
                'membership_id' => $membership->id,
                'worker_user_id' => $membership->user_id,
                'availability_status' => $membership->availability_status,
                'updated_at' => $membership->availability_updated_at?->toIso8601String(),
            ],
            dedupKey: "worker_availability:{$membership->id}:" . now()->timestamp
        );

        return ApiResponse::success(
            $this->formatAvailabilityPayload($membership),
            'IDENTITY_WORKER_AVAILABILITY_UPDATED',
            200
        );
    }

    public function checkIn(Request $request): JsonResponse
    {
        $membership = $this->resolveActiveWorkerMembership();
        if ($membership instanceof JsonResponse) {
            return $membership;
        }

        $validated = $request->validate([
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
            'accuracy_m' => 'nullable|integer|min:0',
            'location_label' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:500',
        ]);

        $rule = WorkerCheckIn::resolveScheduleRule($membership->organization?->profile);
        $nowTz = Carbon::now($rule['timezone']);
        $workDate = $nowTz->toDateString();

        $existing = WorkerCheckIn::where('worker_user_id', $membership->user_id)
            ->whereDate('work_date', $workDate)
            ->first();

        if ($existing) {
            return ApiResponse::error(
                'WORKER_ALREADY_CHECKED_IN',
                'Anda sudah melakukan check-in shift hari ini.',
                409
            );
        }

        $expectedAt = Carbon::createFromFormat('Y-m-d H:i', "{$workDate} {$rule['expected_time']}", $rule['timezone']);
        $window = WorkerCheckIn::computeCheckInWindow($rule, $nowTz);
        if (!$window['can_check_in_now']) {
            return ApiResponse::error(
                'WORKER_CHECKIN_TOO_EARLY',
                "Check-in belum dibuka. Anda baru dapat check-in mulai pukul {$window['earliest_time']} WIB (1 jam sebelum batas check-in {$rule['expected_time']} WIB).",
                422,
                [],
                [
                    'checkin_window' => $window,
                    'schedule_rule' => $rule,
                ]
            );
        }

        $deadlineAt = $expectedAt->copy()->addMinutes($rule['grace_minutes']);

        $isOnTime = $nowTz->lte($deadlineAt);
        $status = $isOnTime ? 'ON_TIME' : 'LATE';
        $lateMinutes = $isOnTime ? 0 : (int) $expectedAt->diffInMinutes($nowTz);

        try {
            $checkIn = DB::transaction(function () use ($membership, $workDate, $nowTz, $rule, $status, $lateMinutes, $validated) {
                $record = WorkerCheckIn::create([
                    'organization_id' => $membership->organization_id,
                    'membership_id' => $membership->id,
                    'worker_user_id' => $membership->user_id,
                    'work_date' => $workDate,
                    'checked_in_at' => $nowTz->copy()->utc(),
                    'expected_time' => $rule['expected_time'],
                    'grace_minutes' => $rule['grace_minutes'],
                    'status' => $status,
                    'late_minutes' => $lateMinutes,
                    'latitude' => (float) $validated['latitude'],
                    'longitude' => (float) $validated['longitude'],
                    'accuracy_m' => isset($validated['accuracy_m']) ? (int) $validated['accuracy_m'] : null,
                    'location_label' => $validated['location_label'] ?? null,
                    'notes' => $validated['notes'] ?? null,
                ]);

                // Sync worker GPS telemetry so provider immediately sees check-in location in Radar.
                $membership->is_gps_tracking = true;
                $membership->last_gps_lat = (float) $validated['latitude'];
                $membership->last_gps_lng = (float) $validated['longitude'];
                if (isset($validated['accuracy_m'])) {
                    $membership->last_gps_accuracy_m = (int) $validated['accuracy_m'];
                }
                if (!empty($validated['location_label'])) {
                    $membership->last_gps_address = $validated['location_label'];
                }
                $membership->last_gps_updated_at = $nowTz->copy()->utc();
                $membership->save();

                return $record;
            });
        } catch (QueryException $e) {
            if ($this->isUniqueConstraintViolation($e)) {
                return ApiResponse::error(
                    'WORKER_ALREADY_CHECKED_IN',
                    'Anda sudah melakukan check-in shift hari ini.',
                    409
                );
            }
            throw $e;
        }

        $workerName = $membership->user?->profile?->display_name ?? 'Teknisi';
        $this->notificationClient->dispatchToOrganizationOwner(
            organizationId: $membership->organization_id,
            category: 'SYSTEM',
            eventType: 'worker.checkin.recorded',
            title: $status === 'ON_TIME' ? "{$workerName} Check-In Tepat Waktu" : "{$workerName} Check-In Terlambat {$lateMinutes} Menit",
            summary: $status === 'ON_TIME'
                ? "{$workerName} melakukan check-in shift pada {$nowTz->format('H:i')} WIB (Tepat Waktu)."
                : "{$workerName} melakukan check-in shift pada {$nowTz->format('H:i')} WIB (Terlambat {$lateMinutes} menit).",
            targetRoute: '/provider/workers',
            badgeLabel: $status === 'ON_TIME' ? 'Tepat Waktu' : "Terlambat {$lateMinutes}m",
            metadata: [
                'checkin_id' => $checkIn->id,
                'membership_id' => $membership->id,
                'worker_user_id' => $membership->user_id,
                'work_date' => $workDate,
                'status' => $status,
                'late_minutes' => $lateMinutes,
            ],
            dedupKey: "worker_checkin:{$membership->user_id}:{$workDate}"
        );

        $monthRecords = WorkerCheckIn::where('worker_user_id', $membership->user_id)
            ->whereYear('work_date', $nowTz->year)
            ->whereMonth('work_date', $nowTz->month)
            ->get();

        return ApiResponse::success([
            'checkin' => $checkIn->toPayload(),
            'summary' => WorkerCheckIn::summarize($monthRecords),
            'location' => $this->formatLocationPayload($membership),
        ], 'IDENTITY_WORKER_CHECKED_IN', 201);
    }

    public function checkIns(Request $request): JsonResponse
    {
        $membership = $this->resolveActiveWorkerMembership();
        if ($membership instanceof JsonResponse) {
            return $membership;
        }

        $validated = $request->validate([
            'month' => 'nullable|integer|min:1|max:12',
            'year' => 'nullable|integer|min:2000|max:2100',
        ]);

        $rule = WorkerCheckIn::resolveScheduleRule($membership->organization?->profile);
        $nowTz = Carbon::now($rule['timezone']);
        $month = (int) ($validated['month'] ?? $nowTz->month);
        $year = (int) ($validated['year'] ?? $nowTz->year);
        $todayDate = $nowTz->toDateString();

        $records = WorkerCheckIn::where('worker_user_id', $membership->user_id)
            ->whereYear('work_date', $year)
            ->whereMonth('work_date', $month)
            ->orderBy('work_date', 'desc')
            ->get();

        $todayCheckIn = WorkerCheckIn::where('worker_user_id', $membership->user_id)
            ->whereDate('work_date', $todayDate)
            ->first();

        return ApiResponse::success([
            'today_checkin' => $todayCheckIn?->toPayload(),
            'schedule_rule' => $rule,
            'checkin_window' => WorkerCheckIn::computeCheckInWindow($rule, $nowTz),
            'summary' => WorkerCheckIn::summarize($records),
            'items' => $records->map(fn (WorkerCheckIn $c) => $c->toPayload())->values()->all(),
        ], 'IDENTITY_WORKER_CHECKINS_LOADED', 200);
    }

    public function getLocation(): JsonResponse
    {
        $membership = $this->resolveActiveWorkerMembership();
        if ($membership instanceof JsonResponse) {
            return $membership;
        }

        return ApiResponse::success(
            $this->formatLocationPayload($membership),
            'IDENTITY_WORKER_LOCATION_LOADED',
            200
        );
    }

    public function updateLocation(Request $request): JsonResponse
    {
        $membership = $this->resolveActiveWorkerMembership();
        if ($membership instanceof JsonResponse) {
            return $membership;
        }

        $validated = $request->validate([
            'is_tracking' => 'required|boolean',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
            'accuracy_m' => 'nullable|integer|min:0',
            'address' => 'nullable|string|max:255',
        ]);

        $membership->is_gps_tracking = (bool) $validated['is_tracking'];
        if (array_key_exists('latitude', $validated) && $validated['latitude'] !== null) {
            $membership->last_gps_lat = (float) $validated['latitude'];
        }
        if (array_key_exists('longitude', $validated) && $validated['longitude'] !== null) {
            $membership->last_gps_lng = (float) $validated['longitude'];
        }
        if (array_key_exists('accuracy_m', $validated)) {
            $membership->last_gps_accuracy_m = $validated['accuracy_m'] !== null ? (int) $validated['accuracy_m'] : null;
        }
        if (array_key_exists('address', $validated)) {
            $membership->last_gps_address = $validated['address'];
        }
        $membership->last_gps_updated_at = now();
        $membership->save();

        return ApiResponse::success(
            $this->formatLocationPayload($membership),
            'IDENTITY_WORKER_LOCATION_UPDATED',
            200
        );
    }

    private function resolveActiveWorkerMembership(): Membership|JsonResponse
    {
        $user = Auth::user();
        if (!$user || !$user->hasRole('WORKER_TECHNICIAN')) {
            return ApiResponse::error(
                'IDENTITY_PERMISSION_DENIED',
                'Hanya akun teknisi aktif yang dapat mengakses fitur operasional worker.',
                403
            );
        }

        $membership = Membership::where('user_id', $user->id)
            ->where('kind', 'WORKER')
            ->where('status', 'ACTIVE')
            ->with(['user.profile', 'organization.profile'])
            ->first();

        if (!$membership) {
            return ApiResponse::error(
                'IDENTITY_PERMISSION_DENIED',
                'Anda tidak memiliki keanggotaan teknisi aktif pada organisasi penyedia jasa.',
                403
            );
        }

        return $membership;
    }

    private function formatAvailabilityPayload(Membership $membership): array
    {
        $orgProfile = $membership->organization?->profile;
        $orgName = $orgProfile?->display_name ?? $orgProfile?->legal_name ?? 'Mitra Penyedia Jasa';

        return [
            'status' => $membership->availability_status ?? 'AVAILABLE',
            'updated_at' => $membership->availability_updated_at?->toIso8601String(),
            'organization_id' => $membership->organization_id,
            'organization_name' => $orgName,
        ];
    }

    private function formatLocationPayload(Membership $membership): array
    {
        return [
            'is_tracking' => (bool) $membership->is_gps_tracking,
            'latitude' => $membership->last_gps_lat !== null ? (float) $membership->last_gps_lat : null,
            'longitude' => $membership->last_gps_lng !== null ? (float) $membership->last_gps_lng : null,
            'accuracy_m' => $membership->last_gps_accuracy_m !== null ? (int) $membership->last_gps_accuracy_m : null,
            'address' => $membership->last_gps_address,
            'updated_at' => $membership->last_gps_updated_at?->toIso8601String(),
        ];
    }

    private function isUniqueConstraintViolation(QueryException $e): bool
    {
        $sqlState = $e->errorInfo[0] ?? null;
        $driverCode = (int) ($e->errorInfo[1] ?? 0);

        return $sqlState === '23000' || $driverCode === 1062 || $driverCode === 19;
    }
}

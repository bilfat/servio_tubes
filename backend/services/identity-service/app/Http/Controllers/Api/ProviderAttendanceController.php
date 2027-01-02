<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Membership;
use App\Models\OrganizationProfile;
use App\Models\WorkerCheckIn;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;

class ProviderAttendanceController extends Controller
{
    public function getSettings(): JsonResponse
    {
        $providerMembership = $this->resolveOwnerProviderMembership();
        if ($providerMembership instanceof JsonResponse) {
            return $providerMembership;
        }

        $rule = WorkerCheckIn::resolveScheduleRule($providerMembership->organization?->profile);

        return ApiResponse::success([
            'worker_checkin_time' => $rule['expected_time'],
            'worker_checkin_grace_minutes' => $rule['grace_minutes'],
            'worker_checkin_timezone' => $rule['timezone'],
            'worker_checkin_earliest_time' => $rule['earliest_time'],
            'worker_checkin_window_before_minutes' => $rule['window_before_minutes'],
        ], 'IDENTITY_PROVIDER_ATTENDANCE_SETTINGS_LOADED', 200);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $providerMembership = $this->resolveOwnerProviderMembership();
        if ($providerMembership instanceof JsonResponse) {
            return $providerMembership;
        }

        $validated = $request->validate([
            'worker_checkin_time' => 'required|date_format:H:i',
            'worker_checkin_grace_minutes' => 'required|integer|min:0|max:120',
        ]);

        $orgProfile = $providerMembership->organization?->profile;
        if (!$orgProfile) {
            $orgProfile = new OrganizationProfile([
                'organization_id' => $providerMembership->organization_id,
                'legal_name' => 'Penyedia Jasa SERVIO',
                'display_name' => 'Penyedia Jasa SERVIO',
            ]);
        }

        $orgProfile->worker_checkin_time = $validated['worker_checkin_time'];
        $orgProfile->worker_checkin_grace_minutes = (int) $validated['worker_checkin_grace_minutes'];
        if (empty($orgProfile->worker_checkin_timezone)) {
            $orgProfile->worker_checkin_timezone = 'Asia/Jakarta';
        }
        $orgProfile->save();

        $rule = WorkerCheckIn::resolveScheduleRule($orgProfile);

        return ApiResponse::success([
            'worker_checkin_time' => $rule['expected_time'],
            'worker_checkin_grace_minutes' => $rule['grace_minutes'],
            'worker_checkin_timezone' => $rule['timezone'],
            'worker_checkin_earliest_time' => $rule['earliest_time'],
            'worker_checkin_window_before_minutes' => $rule['window_before_minutes'],
        ], 'IDENTITY_PROVIDER_ATTENDANCE_SETTINGS_UPDATED', 200);
    }

    public function attendanceRecap(Request $request): JsonResponse
    {
        $providerMembership = $this->resolveOwnerProviderMembership();
        if ($providerMembership instanceof JsonResponse) {
            return $providerMembership;
        }

        $validated = $request->validate([
            'month' => 'nullable|integer|min:1|max:12',
            'year' => 'nullable|integer|min:2000|max:2100',
        ]);

        $rule = WorkerCheckIn::resolveScheduleRule($providerMembership->organization?->profile);
        $nowTz = Carbon::now($rule['timezone']);
        $month = (int) ($validated['month'] ?? $nowTz->month);
        $year = (int) ($validated['year'] ?? $nowTz->year);
        $todayDate = $nowTz->toDateString();

        $workers = Membership::where('organization_id', $providerMembership->organization_id)
            ->where('kind', 'WORKER')
            ->where('status', 'ACTIVE')
            ->with(['user.profile'])
            ->get();

        $monthCheckIns = WorkerCheckIn::where('organization_id', $providerMembership->organization_id)
            ->whereYear('work_date', $year)
            ->whereMonth('work_date', $month)
            ->orderBy('work_date', 'desc')
            ->get()
            ->groupBy('worker_user_id');

        $todayCheckIns = WorkerCheckIn::where('organization_id', $providerMembership->organization_id)
            ->whereDate('work_date', $todayDate)
            ->get()
            ->keyBy('worker_user_id');

        $items = $workers->map(function (Membership $worker) use ($monthCheckIns, $todayCheckIns): array {
            $records = $monthCheckIns->get($worker->user_id, collect());
            $summary = WorkerCheckIn::summarize($records);
            $today = $todayCheckIns->get($worker->user_id);
            $profile = $worker->user?->profile;

            return [
                'worker_user_id' => $worker->user_id,
                'membership_id' => $worker->id,
                'name' => $profile?->display_name ?? 'Teknisi',
                'employee_id' => $profile?->employee_id,
                'availability_status' => $worker->availability_status ?? 'AVAILABLE',
                'total_check_ins' => $summary['total_days'],
                'on_time_count' => $summary['on_time_count'],
                'late_count' => $summary['late_count'],
                'punctuality_rate_percent' => $summary['punctuality_rate_percent'],
                'today_checkin' => $today?->toPayload(),
                'items' => $records->map(fn (WorkerCheckIn $c) => $c->toPayload())->values()->all(),
            ];
        })->values()->all();

        return ApiResponse::success([
            'schedule_rule' => $rule,
            'items' => $items,
        ], 'IDENTITY_PROVIDER_ATTENDANCE_RECAP_LOADED', 200);
    }

    private function resolveOwnerProviderMembership(): Membership|JsonResponse
    {
        $user = Auth::user();
        if (!$user) {
            return ApiResponse::error('IDENTITY_AUTH_UNAUTHENTICATED', 'Sesi tidak valid.', 401);
        }

        $providerMembership = Membership::where('user_id', $user->id)
            ->where('kind', 'OWNER')
            ->where('status', 'ACTIVE')
            ->whereHas('organization', fn ($q) => $q->where('type', 'PROVIDER'))
            ->with('organization.profile')
            ->first();

        if (!$providerMembership) {
            return ApiResponse::error(
                'IDENTITY_PERMISSION_DENIED',
                'Hanya pemilik penyedia jasa (Provider) yang dapat mengelola aturan kehadiran teknisi.',
                403
            );
        }

        return $providerMembership;
    }
}

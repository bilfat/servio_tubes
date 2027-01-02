<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class WorkerCheckIn extends Model
{
    public const WINDOW_BEFORE_MINUTES = 60;

    protected $table = 'worker_check_ins';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'organization_id',
        'membership_id',
        'worker_user_id',
        'work_date',
        'checked_in_at',
        'expected_time',
        'grace_minutes',
        'status',
        'late_minutes',
        'latitude',
        'longitude',
        'accuracy_m',
        'location_label',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'work_date' => 'date:Y-m-d',
            'checked_in_at' => 'datetime',
            'grace_minutes' => 'integer',
            'late_minutes' => 'integer',
            'latitude' => 'float',
            'longitude' => 'float',
            'accuracy_m' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $model): void {
            if (empty($model->id)) {
                $model->id = (string) Str::uuid();
            }
        });
    }

    public function organization()
    {
        return $this->belongsTo(Organization::class, 'organization_id', 'id');
    }

    public function membership()
    {
        return $this->belongsTo(Membership::class, 'membership_id', 'id');
    }

    public function worker()
    {
        return $this->belongsTo(User::class, 'worker_user_id', 'id');
    }

    /**
     * Resolve effective attendance schedule rule for an organization profile.
     *
     * @return array{expected_time: string, grace_minutes: int, timezone: string, window_before_minutes: int, earliest_time: string}
     */
    public static function resolveScheduleRule(?OrganizationProfile $orgProfile): array
    {
        $expectedTime = $orgProfile?->worker_checkin_time ?: '08:30';
        $graceMinutes = (int) ($orgProfile?->worker_checkin_grace_minutes ?? 15);
        $timezone = $orgProfile?->worker_checkin_timezone ?: 'Asia/Jakarta';
        $windowBeforeMinutes = self::WINDOW_BEFORE_MINUTES;

        $earliestTime = Carbon::createFromFormat('H:i', $expectedTime, $timezone)
            ->subMinutes($windowBeforeMinutes)
            ->format('H:i');

        return [
            'expected_time' => $expectedTime,
            'grace_minutes' => $graceMinutes,
            'timezone' => $timezone,
            'window_before_minutes' => $windowBeforeMinutes,
            'earliest_time' => $earliestTime,
        ];
    }

    /**
     * Compute check-in open window (H-1 hour before expected_time) and deadline state.
     *
     * @param  array{expected_time: string, grace_minutes: int, timezone: string, window_before_minutes?: int}  $rule
     * @return array{earliest_time: string, earliest_at: string, expected_at: string, deadline_at: string, window_before_minutes: int, can_check_in_now: bool, seconds_until_open: int}
     */
    public static function computeCheckInWindow(array $rule, ?Carbon $now = null): array
    {
        $tz = $rule['timezone'] ?: 'Asia/Jakarta';
        $windowBefore = (int) ($rule['window_before_minutes'] ?? self::WINDOW_BEFORE_MINUTES);
        $nowTz = ($now ? $now->copy() : Carbon::now($tz))->timezone($tz);
        $workDate = $nowTz->toDateString();

        $expectedAt = Carbon::createFromFormat('Y-m-d H:i', "{$workDate} {$rule['expected_time']}", $tz);
        $earliestAt = $expectedAt->copy()->subMinutes($windowBefore);
        $deadlineAt = $expectedAt->copy()->addMinutes((int) $rule['grace_minutes']);
        $canCheckInNow = $nowTz->gte($earliestAt);
        $secondsUntilOpen = $canCheckInNow ? 0 : (int) $nowTz->diffInSeconds($earliestAt);

        return [
            'earliest_time' => $earliestAt->format('H:i'),
            'earliest_at' => $earliestAt->toIso8601String(),
            'expected_at' => $expectedAt->toIso8601String(),
            'deadline_at' => $deadlineAt->toIso8601String(),
            'window_before_minutes' => $windowBefore,
            'can_check_in_now' => $canCheckInNow,
            'seconds_until_open' => $secondsUntilOpen,
        ];
    }

    /**
     * Summarize a collection of check-in records into monthly punctuality metrics.
     *
     * @return array{total_days: int, on_time_count: int, late_count: int, punctuality_rate_percent: int}
     */
    public static function summarize(Collection $records): array
    {
        $totalDays = $records->count();
        $onTimeCount = $records->where('status', 'ON_TIME')->count();
        $lateCount = $records->where('status', 'LATE')->count();
        $rate = $totalDays > 0 ? (int) round(($onTimeCount / $totalDays) * 100) : 0;

        return [
            'total_days' => $totalDays,
            'on_time_count' => $onTimeCount,
            'late_count' => $lateCount,
            'punctuality_rate_percent' => $rate,
        ];
    }

    /**
     * Format check-in record consistently across worker and provider APIs.
     */
    public function toPayload(): array
    {
        $workDateStr = $this->work_date instanceof \DateTimeInterface
            ? $this->work_date->format('Y-m-d')
            : substr((string) $this->work_date, 0, 10);

        return [
            'id' => $this->id,
            'organization_id' => $this->organization_id,
            'membership_id' => $this->membership_id,
            'worker_user_id' => $this->worker_user_id,
            'work_date' => $workDateStr,
            'checked_in_at' => $this->checked_in_at?->toIso8601String(),
            'expected_time' => $this->expected_time,
            'grace_minutes' => (int) $this->grace_minutes,
            'status' => $this->status,
            'late_minutes' => (int) $this->late_minutes,
            'latitude' => (float) $this->latitude,
            'longitude' => (float) $this->longitude,
            'accuracy_m' => $this->accuracy_m !== null ? (int) $this->accuracy_m : null,
            'location_label' => $this->location_label,
            'notes' => $this->notes,
        ];
    }
}

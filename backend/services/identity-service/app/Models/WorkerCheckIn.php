<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class WorkerCheckIn extends Model
{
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
     * @return array{expected_time: string, grace_minutes: int, timezone: string}
     */
    public static function resolveScheduleRule(?OrganizationProfile $orgProfile): array
    {
        return [
            'expected_time' => $orgProfile?->worker_checkin_time ?: '08:30',
            'grace_minutes' => (int) ($orgProfile?->worker_checkin_grace_minutes ?? 15),
            'timezone' => $orgProfile?->worker_checkin_timezone ?: 'Asia/Jakarta',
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

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Membership extends Model
{
    protected $table = 'memberships';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'user_id',
        'organization_id',
        'kind',
        'status',
        'invitation_id',
        'started_at',
        'ended_at',
        'suspended_until',
        'suspension_reason',
        'availability_status',
        'availability_updated_at',
        'is_gps_tracking',
        'last_gps_lat',
        'last_gps_lng',
        'last_gps_accuracy_m',
        'last_gps_address',
        'last_gps_updated_at',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'suspended_until' => 'datetime',
            'availability_updated_at' => 'datetime',
            'is_gps_tracking' => 'boolean',
            'last_gps_lat' => 'float',
            'last_gps_lng' => 'float',
            'last_gps_accuracy_m' => 'integer',
            'last_gps_updated_at' => 'datetime',
        ];
    }

    protected static function booted()
    {
        static::creating(function ($model) {
            if (empty($model->id)) {
                $model->id = (string) Str::uuid();
            }
        });
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id', 'id');
    }

    public function organization()
    {
        return $this->belongsTo(Organization::class, 'organization_id', 'id');
    }

    public function roleAssignments()
    {
        return $this->hasMany(RoleAssignment::class, 'membership_id', 'id');
    }

    public function invitation()
    {
        return $this->belongsTo(Invitation::class, 'invitation_id', 'id');
    }

    public function checkIns()
    {
        return $this->hasMany(WorkerCheckIn::class, 'membership_id', 'id');
    }
}

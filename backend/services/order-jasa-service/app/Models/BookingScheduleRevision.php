<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BookingScheduleRevision extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    public $timestamps = false;

    protected $table = 'booking_schedule_revisions';

    protected $guarded = [];

    protected $casts = [
        'revision_no' => 'integer',
        'old_start_at' => 'datetime',
        'old_end_at' => 'datetime',
        'new_start_at' => 'datetime',
        'new_end_at' => 'datetime',
        'customer_decided_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function booking(): BelongsTo
    {
        return $this->belongsTo(ServiceBooking::class, 'booking_id');
    }
}

<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FollowupOrderDraft extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    public $timestamps = false;

    /**
     * Follow-up Order Draft: Server-authoritative draft entity.
     * All attributes are strictly protected against mass assignment.
     */
    protected $guarded = ['*'];
    protected $fillable = [];

    protected $casts = [
        'draft_snapshot' => 'array',
        'expires_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function originOrder(): BelongsTo
    {
        return $this->belongsTo(ServiceOrder::class, 'origin_order_id');
    }

    public function activatedOrder(): BelongsTo
    {
        return $this->belongsTo(ServiceOrder::class, 'activated_order_id');
    }

    public function diagnosisVersion(): BelongsTo
    {
        return $this->belongsTo(DiagnosisVersion::class, 'diagnosis_version_id');
    }

    public function toPayload(): array
    {
        return [
            'id' => $this->id,
            'origin_order_id' => $this->origin_order_id,
            'diagnosis_version_id' => $this->diagnosis_version_id,
            'service_offering_id' => $this->service_offering_id,
            'status' => $this->status,
            'activated_order_id' => $this->activated_order_id,
            'eligibility_reason' => $this->eligibility_reason,
            'draft_snapshot' => $this->draft_snapshot,
            'expires_at' => $this->expires_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}

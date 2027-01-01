<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class WithdrawalRequest extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'spay_account_id',
        'bank_destination_id',
        'requested_by_user_id',
        'requested_amount_idr',
        'transfer_fee_idr',
        'net_to_bank_idr',
        'fee_policy_snapshot',
        'status',
        'idempotency_key_hash',
        'provider',
        'is_mock',
        'provider_reference',
        'bank_transfer_reference',
        'transfer_proof_path',
        'transfer_proof_mime',
        'transfer_proof_original_name',
        'actual_bank_fee_idr',
        'admin_notes',
        'step_up_proof_reference',
        'bank_snapshot_masked',
        'initiated_at',
        'approved_by_user_id',
        'approved_at',
        'processing_by_user_id',
        'processing_at',
        'rejected_by_user_id',
        'rejected_at',
        'rejection_reason',
        'completed_at',
        'completed_by_user_id',
        'failure_code',
        'failed_by_user_id',
        'failed_at',
        'failure_reason',
    ];

    protected $casts = [
        'requested_amount_idr' => 'integer',
        'transfer_fee_idr' => 'integer',
        'net_to_bank_idr' => 'integer',
        'actual_bank_fee_idr' => 'integer',
        'is_mock' => 'boolean',
        'fee_policy_snapshot' => 'array',
        'bank_snapshot_masked' => 'array',
        'initiated_at' => 'datetime',
        'approved_at' => 'datetime',
        'processing_at' => 'datetime',
        'rejected_at' => 'datetime',
        'completed_at' => 'datetime',
        'failed_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function ($model) {
            if (empty($model->id)) {
                $model->id = (string) Str::ulid();
            }
        });
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(SPayAccount::class, 'spay_account_id');
    }

    public function spayAccount(): BelongsTo
    {
        return $this->account();
    }

    public function bankDestination(): BelongsTo
    {
        return $this->belongsTo(BankDestination::class, 'bank_destination_id');
    }

    public function payoutEvents(): HasMany
    {
        return $this->hasMany(PayoutEvent::class, 'withdrawal_request_id');
    }
}

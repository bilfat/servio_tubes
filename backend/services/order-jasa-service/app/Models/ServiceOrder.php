<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ServiceOrder extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    public $timestamps = false; // We use explicit UTC datetime(6) fields

    /**
     * Mass assignable attributes.
     * Only customer-submitted narrative inputs are mass-assignable.
     * All server-authoritative fields (order_no, owner IDs, provider IDs, service snapshots,
     * address/recipient snapshots, original order references, fees, state transitions, version, and timestamps)
     * are strictly protected and MUST be populated explicitly by server-side domain writers.
     */
    protected $fillable = [
        'complaint_text',
        'symptoms_json',
        'customer_media_refs',
    ];

    protected $guarded = [
        'id',
        'order_no',
        'customer_id',
        'provider_org_id',
        'service_offering_id',
        'service_offering_version',
        'service_snapshot',
        'recipient_snapshot',
        'address_snapshot',
        'original_order_id',
        'status',
        'phase',
        'provider_decision_status',
        'provider_decision_at',
        'provider_decision_by',
        'provider_rejection_reason',
        'diagnosis_fee_idr',
        'diagnosis_fee_exemption_type',
        'cancel_reason_code',
        'cancelled_at',
        'completed_at',
        'version',
        'created_at',
        'updated_at',
    ];

    protected $casts = [
        'service_snapshot' => 'array',
        'recipient_snapshot' => 'array',
        'address_snapshot' => 'array',
        'symptoms_json' => 'array',
        'customer_media_refs' => 'array',
        'diagnosis_fee_idr' => 'integer',
        'version' => 'integer',
        'provider_decision_at' => 'datetime',
        'completed_at' => 'datetime',
        'cancelled_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function booking(): HasOne
    {
        return $this->hasOne(ServiceBooking::class, 'order_id');
    }

    public function visit(): HasOne
    {
        return $this->hasOne(ServiceVisit::class, 'order_id');
    }

    public function diagnosisVersions(): HasMany
    {
        return $this->hasMany(DiagnosisVersion::class, 'order_id')->orderBy('version_no', 'desc');
    }

    public function execution(): HasOne
    {
        return $this->hasOne(ServiceExecution::class, 'order_id');
    }

    public function paymentObligations(): HasMany
    {
        return $this->hasMany(ServicePaymentObligation::class, 'order_id');
    }

    public function cancellation(): HasOne
    {
        return $this->hasOne(CancellationRecord::class, 'order_id');
    }

    public function issues(): HasMany
    {
        return $this->hasMany(OperationalIssue::class, 'order_id');
    }

    public function consents(): HasMany
    {
        return $this->hasMany(CustomerConsent::class, 'order_id')->orderBy('created_at', 'desc');
    }

    public function events(): HasMany
    {
        return $this->hasMany(ServiceOrderEvent::class, 'order_id')->orderBy('sequence_no', 'asc');
    }

    public function domainEvents(): HasMany
    {
        return $this->events();
    }

    public function followupDraft(): HasOne
    {
        return $this->hasOne(FollowupOrderDraft::class, 'origin_order_id')->latest('created_at');
    }

    /** @var array<string, string> */
    private static array $providerNameCache = [];

    /** @var array<string, ?string> */
    private static array $providerOwnerUserIdCache = [];

    public static function preloadProviderNames(iterable $orgIds): array
    {
        $missing = [];
        foreach ($orgIds as $orgId) {
            $key = trim((string) $orgId);
            if ($key !== '' && !array_key_exists($key, self::$providerNameCache)) {
                $missing[$key] = $key;
            }
        }

        if (!empty($missing)) {
            $ids = array_values($missing);
            $rows = [];
            try {
                $rows = \App\Support\UnifiedTables::table('identity', 'organization_profiles')
                    ->whereIn('organization_id', $ids)
                    ->pluck('display_name', 'organization_id')
                    ->all();
            } catch (\Throwable) {
                $rows = [];
            }

            foreach ($ids as $id) {
                $name = isset($rows[$id]) ? trim((string) $rows[$id]) : '';
                self::$providerNameCache[$id] = $name !== '' ? $name : 'Mitra Penyedia SERVIO';
            }
        }

        return self::$providerNameCache;
    }

    public static function preloadProviderOwnerUserIds(iterable $orgIds): array
    {
        $missing = [];
        foreach ($orgIds as $orgId) {
            $key = trim((string) $orgId);
            if ($key !== '' && !array_key_exists($key, self::$providerOwnerUserIdCache)) {
                $missing[$key] = $key;
            }
        }

        if (!empty($missing)) {
            $ids = array_values($missing);
            try {
                $rows = \App\Support\UnifiedTables::table('identity', 'memberships')
                    ->whereIn('organization_id', $ids)
                    ->where('kind', 'OWNER')
                    ->where('status', 'ACTIVE')
                    ->pluck('user_id', 'organization_id')
                    ->all();

                foreach ($ids as $id) {
                    $ownerId = isset($rows[$id]) ? trim((string) $rows[$id]) : '';
                    self::$providerOwnerUserIdCache[$id] = $ownerId !== '' ? $ownerId : null;
                }
            } catch (\Throwable) {
                // Isolated test schemas without identity tables fall back to IdentityServiceClient.
            }
        }

        return self::$providerOwnerUserIdCache;
    }

    public function resolveCachedProviderOwnerUserId(): ?string
    {
        $orgId = trim((string) ($this->provider_org_id ?? ''));
        if ($orgId === '') {
            return null;
        }
        return self::$providerOwnerUserIdCache[$orgId] ?? null;
    }

    public function hasCachedProviderOwnerUserId(): bool
    {
        $orgId = trim((string) ($this->provider_org_id ?? ''));
        return $orgId !== '' && array_key_exists($orgId, self::$providerOwnerUserIdCache);
    }

    public function resolveProviderName(): string
    {
        $orgId = trim((string) ($this->provider_org_id ?? ''));
        if ($orgId === '') {
            return 'Mitra Penyedia SERVIO';
        }

        if (!array_key_exists($orgId, self::$providerNameCache)) {
            self::preloadProviderNames([$orgId]);
        }

        return self::$providerNameCache[$orgId] ?? 'Mitra Penyedia SERVIO';
    }

    public function resolveFormattedAddressSnapshot(): array
    {
        $addr = is_array($this->address_snapshot) ? $this->address_snapshot : [];
        if (empty($addr)) {
            return [];
        }

        $street = trim((string) ($addr['street_address'] ?? $addr['address_line'] ?? $addr['street'] ?? $addr['addressLine'] ?? ''));
        $rtRw = trim((string) ($addr['rt_rw'] ?? $addr['rtRw'] ?? ''));
        $village = trim((string) ($addr['village'] ?? $addr['subdistrict'] ?? ''));
        $district = trim((string) ($addr['district'] ?? ''));
        $city = trim((string) ($addr['city'] ?? $addr['city_name'] ?? ''));
        $province = trim((string) ($addr['province'] ?? ''));
        $postalCode = trim((string) ($addr['postal_code'] ?? $addr['postalCode'] ?? ''));
        $notes = trim((string) ($addr['notes'] ?? $addr['landmark'] ?? ''));

        $provPostal = trim($province . ($postalCode !== '' ? ' ' . $postalCode : ''));
        $parts = array_values(array_filter([
            $street !== '' ? $street : null,
            $rtRw !== '' ? "RT/RW {$rtRw}" : null,
            $village !== '' ? "Kel. {$village}" : null,
            $district !== '' ? "Kec. {$district}" : null,
            $city !== '' ? $city : null,
            $provPostal !== '' ? $provPostal : null,
        ], fn ($v) => is_string($v) && $v !== ''));

        $fullAddress = count($parts) >= 2
            ? implode(', ', $parts)
            : trim((string) ($addr['full_address'] ?? $addr['fullAddress'] ?? $street));

        $enriched = $addr;
        if ($street !== '' && empty($enriched['street_address'])) {
            $enriched['street_address'] = $street;
        }
        if ($notes !== '' && empty($enriched['notes'])) {
            $enriched['notes'] = $notes;
        }
        if ($fullAddress !== '') {
            $enriched['full_address'] = $fullAddress;
        }

        return $enriched;
    }

    public function resolveFullAddressString(): ?string
    {
        $enriched = $this->resolveFormattedAddressSnapshot();
        $full = trim((string) ($enriched['full_address'] ?? $enriched['street_address'] ?? $enriched['address_line'] ?? ''));
        return $full !== '' ? $full : null;
    }
}


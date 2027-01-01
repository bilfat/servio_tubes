<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Finance\Payments\DokuCheckoutClient;
use App\Domain\Finance\Payments\FluxPayClient;
use App\Domain\Finance\Payments\MidtransCoreApiClient;
use App\Models\FinanceAuditLog;
use App\Models\PaymentConfiguration;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentConfigurationController extends Controller
{
    public function __construct(
        protected FluxPayClient $fluxPayClient,
        protected DokuCheckoutClient $dokuClient,
        protected MidtransCoreApiClient $midtransClient
    ) {}

    /**
     * Public/customer-safe listing of enabled payment channels & fees.
     */
    public function activeChannels(Request $request): JsonResponse
    {
        $baseAmount = max(0, (int) $request->query('amount_idr', 0));
        $driver = strtolower((string) config('finance.payment_driver', 'doku'));

        if ($driver === 'fluxpay') {
            $methods = [];
            $feeBearer = null;
            if ($this->fluxPayClient->hasCredentials()) {
                try {
                    $live = $this->fluxPayClient->getPaymentMethods();
                    $feeBearer = $live['fee_bearer'];
                    $methods = collect($live['methods'])
                        ->filter(function ($m) use ($baseAmount) {
                            if (!is_array($m)) {
                                return false;
                            }
                            if ($baseAmount <= 0) {
                                return true;
                            }
                            $min = (int) ($m['min_amount'] ?? 0);
                            $max = (int) ($m['max_amount'] ?? PHP_INT_MAX);
                            return $baseAmount >= $min && $baseAmount <= $max;
                        })
                        ->values()
                        ->all();
                } catch (\Throwable) {
                    $methods = [];
                }
            }

            $modeLabel = $this->fluxPayClient->getEnvironment() === 'sandbox'
                ? 'FLUXPAY_CHECKOUT_SANDBOX'
                : 'FLUXPAY_CHECKOUT_PRODUCTION';

            return ApiResponse::success([
                'mode' => $modeLabel,
                'driver' => 'fluxpay',
                'checkout_mode' => 'HOSTED_CHECKOUT',
                'fee_bearer' => $feeBearer ? strtoupper($feeBearer) : null,
                'channels' => $methods,
            ]);
        }

        PaymentConfiguration::ensureDefaultsSeeded();

        $channels = PaymentConfiguration::where('type', 'PAYMENT_CHANNEL')
            ->where('is_enabled', true)
            ->where('status', 'ACTIVE')
            ->orderBy('sort_order')
            ->get()
            ->map(function (PaymentConfiguration $cfg) use ($baseAmount) {
                $estimatedFee = $baseAmount > 0
                    ? $cfg->calculateFeeIdr($baseAmount)
                    : ($cfg->fee_type === 'FIXED' ? (int) $cfg->fee_fixed_idr : 0);

                return [
                    'code' => $cfg->code,
                    'name' => $cfg->name,
                    'category' => $cfg->category,
                    'fee_type' => $cfg->fee_type,
                    'fee_fixed_idr' => (int) $cfg->fee_fixed_idr,
                    'fee_percentage' => (float) $cfg->fee_percentage,
                    'estimated_fee_idr' => $estimatedFee,
                    'estimated_total_idr' => $baseAmount > 0 ? $baseAmount + $estimatedFee : null,
                    'subtitle' => $cfg->configuration['subtitle'] ?? null,
                    'display_title' => $cfg->configuration['displayTitle'] ?? $cfg->name,
                    'bank_code' => $cfg->configuration['bankCode'] ?? $cfg->code,
                ];
            })
            ->values();

        $modeLabel = match ($driver) {
            'doku' => strtolower((string) config('finance.doku.env', 'production')) === 'sandbox'
                ? 'DOKU_CHECKOUT_SANDBOX'
                : 'DOKU_CHECKOUT_PRODUCTION',
            'midtrans' => 'SANDBOX_CORE_API',
            default => 'MOCK',
        };

        return ApiResponse::success([
            'mode' => $modeLabel,
            'driver' => $driver,
            'fee_bearer' => 'CUSTOMER',
            'channels' => $channels,
        ]);
    }

    /**
     * Finance Ops & CEO view of all payment channel configurations & Option B fees.
     */
    public function index(): JsonResponse
    {
        PaymentConfiguration::ensureDefaultsSeeded();

        $rows = PaymentConfiguration::orderBy('sort_order')->get();
        $map = [];
        foreach ($rows as $row) {
            $map[$row->code] = $row->toApiArray();
        }

        $driver = strtolower((string) config('finance.payment_driver', 'doku'));
        $gatewayStatus = match ($driver) {
            'fluxpay' => $this->fluxPayClient->getSafeStatusSummary(),
            'doku' => $this->dokuClient->getSafeStatusSummary(),
            default => $this->midtransClient->getSafeStatusSummary(),
        };

        return ApiResponse::success(
            $map,
            'Konfigurasi kanal pembayaran berhasil dimuat.',
            [
                'gateway_status' => $gatewayStatus,
            ]
        );
    }

    /**
     * Upsert payment channel configuration or Option B fee rule.
     */
    public function upsert(Request $request, string $code): JsonResponse
    {
        PaymentConfiguration::ensureDefaultsSeeded();

        $normalizedCode = strtoupper(trim($code));
        $validated = $request->validate([
            'type' => ['nullable', 'string', 'max:32'],
            'name' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'string', 'in:ACTIVE,INACTIVE'],
            'is_enabled' => ['nullable', 'boolean'],
            'fee_type' => ['nullable', 'string', 'in:FIXED,PERCENTAGE'],
            'fee_fixed_idr' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'fee_percentage' => ['nullable', 'numeric', 'min:0', 'max:25'],
            'configuration' => ['nullable', 'array'],
            'isDummy' => ['nullable', 'boolean'],
        ]);

        /** @var AuthenticatedActor|null $actor */
        $actor = $request->attributes->get('actor');
        $existing = PaymentConfiguration::where('code', $normalizedCode)->first();
        $cfgInput = (array) ($validated['configuration'] ?? ($existing?->configuration ?? []));

        $isEnabled = $validated['is_enabled']
            ?? (array_key_exists('isEnabled', $cfgInput) ? (bool) $cfgInput['isEnabled'] : null)
            ?? (($validated['status'] ?? null) !== null ? $validated['status'] === 'ACTIVE' : ($existing?->is_enabled ?? true));

        $feeType = strtoupper((string) ($validated['fee_type']
            ?? $cfgInput['feeType']
            ?? $existing?->fee_type
            ?? 'FIXED'));

        $feeFixedIdr = (int) ($validated['fee_fixed_idr']
            ?? $cfgInput['feeFixedIdr']
            ?? $existing?->fee_fixed_idr
            ?? 0);

        $feePercentage = (float) ($validated['fee_percentage']
            ?? $cfgInput['feePercentage']
            ?? $existing?->fee_percentage
            ?? 0);

        $status = $validated['status'] ?? ($isEnabled ? 'ACTIVE' : 'INACTIVE');

        $record = PaymentConfiguration::updateOrCreate(
            ['code' => $normalizedCode],
            [
                'type' => $validated['type'] ?? $existing?->type ?? 'PAYMENT_CHANNEL',
                'name' => $validated['name'] ?? $existing?->name ?? $normalizedCode,
                'category' => $existing?->category ?? (str_contains($normalizedCode, 'QRIS') ? 'QRIS' : 'VA'),
                'gateway_channel' => $existing?->gateway_channel ?? strtolower(str_replace('VA_', '', $normalizedCode)),
                'fee_type' => $feeType,
                'fee_fixed_idr' => $feeFixedIdr,
                'fee_percentage' => $feePercentage,
                'is_enabled' => $isEnabled,
                'status' => $status,
                'sort_order' => $existing?->sort_order ?? 99,
                'configuration' => array_merge($existing?->configuration ?? [], $cfgInput, [
                    'feeType' => $feeType,
                    'feeFixedIdr' => $feeFixedIdr,
                    'feePercentage' => $feePercentage,
                    'isEnabled' => $isEnabled,
                ]),
                'is_dummy' => (bool) ($validated['isDummy'] ?? $existing?->is_dummy ?? false),
                'updated_by' => $actor?->id,
            ]
        );

        FinanceAuditLog::create([
            'actor_user_id' => $actor?->actorId ?? 'SYSTEM',
            'actor_service' => 'finance-service',
            'action' => 'UPDATE_PAYMENT_CONFIGURATION',
            'subject_type' => 'PaymentConfiguration',
            'subject_id' => $record->id,
            'result' => 'SUCCESS',
            'before_state' => $existing?->toApiArray(),
            'after_state' => $record->toApiArray(),
            'correlation_id' => $request->attributes->get('correlation_id'),
        ]);

        return ApiResponse::success(
            $record->toApiArray(),
            'Konfigurasi kanal pembayaran berhasil diperbarui.'
        );
    }

    /**
     * Verify active payment gateway credentials safely without revealing secrets.
     */
    public function testGatewayConnection(): JsonResponse
    {
        $driver = strtolower((string) config('finance.payment_driver', 'doku'));
        $probe = match ($driver) {
            'fluxpay' => $this->fluxPayClient->probeConnection(),
            'doku' => $this->dokuClient->probeConnection(),
            default => $this->midtransClient->probeConnection(),
        };

        return ApiResponse::success(
            $probe,
            $probe['message']
        );
    }
}

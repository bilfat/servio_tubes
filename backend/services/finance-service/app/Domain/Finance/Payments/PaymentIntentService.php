<?php

declare(strict_types=1);

namespace App\Domain\Finance\Payments;

use App\Models\FinanceCheckout;
use App\Models\PaymentConfiguration;
use App\Models\PaymentIntent;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PaymentIntentService
{
    public function __construct(
        protected DokuCheckoutClient $dokuClient,
        protected MidtransCoreApiClient $midtransClient
    ) {}

    public function createPaymentIntent(
        string $checkoutGroupId,
        string $method,
        string $quotePayloadHash,
        ?int $orderQuoteRevision = null,
        bool $forceRefresh = false,
        ?string $source = null,
        ?string $callbackUrl = null
    ): PaymentIntent {
        $rawMethod = strtoupper(trim($method));
        $allowed = [
            'DOKU', 'DOKU_CHECKOUT', 'EWALLET', 'EMONEY', 'CREDIT_CARD',
            'QRIS', 'VA', 'VA_BCA', 'VA_BNI', 'VA_BRI', 'VA_MANDIRI', 'VA_PERMATA',
            'MOCK_QRIS', 'MOCK_VA', 'MOCK_VA_BCA', 'MOCK_VA_BRI', 'MOCK_VA_BNI', 'MOCK_VA_MANDIRI', 'MOCK_VA_PERMATA',
        ];
        if (!in_array($rawMethod, $allowed, true)) {
            throw new HttpException(422, 'Metode pembayaran tidak valid.');
        }

        $channelCode = PaymentConfiguration::normalizeChannelCode($rawMethod);
        $baseMethod = match (true) {
            str_contains($channelCode, 'VA') => 'VA',
            $channelCode === 'DOKU_CHECKOUT' => 'DOKU',
            $channelCode === 'CREDIT_CARD' => 'CREDIT_CARD',
            in_array($channelCode, ['EWALLET', 'EMONEY'], true) => 'EWALLET',
            default => 'QRIS',
        };
        $bankCode = match ($channelCode) {
            'VA_BRI' => 'BRI',
            'VA_BNI' => 'BNI',
            'VA_MANDIRI' => 'MANDIRI',
            'VA_PERMATA' => 'PERMATA',
            'VA_BCA' => 'BCA',
            default => null,
        };

        $checkout = FinanceCheckout::where('checkout_group_id', $checkoutGroupId)->first();
        if (!$checkout) {
            throw new HttpException(404, 'Data tagihan checkout tidak ditemukan.');
        }

        if ($checkout->status === 'PAID') {
            throw new HttpException(409, 'Tagihan checkout ini telah lunas dibayar.');
        }

        $checkoutDeadline = ($checkout->quoted_at ?? $checkout->created_at ?? now())
            ->copy()
            ->addHours((int) config('finance.payment_expiry_hours', 6));

        if ($checkout->status === 'EXPIRED' || now()->gte($checkoutDeadline)) {
            if ($checkout->status !== 'EXPIRED') {
                $checkout->update(['status' => 'EXPIRED']);
            }
            throw new HttpException(410, 'Tagihan checkout telah kedaluwarsa.');
        }

        if ($checkout->status === 'CANCELLED') {
            throw new HttpException(409, 'Tagihan checkout telah dibatalkan.');
        }

        if ($checkout->checkout_payload_hash !== $quotePayloadHash) {
            throw new HttpException(409, 'Snapshot data checkout telah berubah atau terkunci dengan versi berbeda.');
        }

        $useDoku = $this->dokuClient->isEnabled();
        $useMidtrans = !$useDoku && $this->midtransClient->isEnabled();
        if (($useDoku || $useMidtrans) && PaymentConfiguration::count() === 0) {
            PaymentConfiguration::ensureDefaultsSeeded();
        }

        $channelCfg = PaymentConfiguration::where('code', $channelCode)->first();
        if ($channelCfg && !$channelCfg->is_enabled) {
            throw new HttpException(422, 'Kanal pembayaran ' . $channelCfg->name . ' sedang tidak aktif.');
        }

        $baseAmountIdr = (int) $checkout->customer_payable_total_idr;
        $gatewayFeeIdr = $channelCfg ? $channelCfg->calculateFeeIdr($baseAmountIdr) : 0;
        $totalAmountIdr = $baseAmountIdr + $gatewayFeeIdr;

        $feeSnapshot = $channelCfg ? [
            'fee_bearer' => 'CUSTOMER',
            'channel_code' => $channelCfg->code,
            'channel_name' => $channelCfg->name,
            'fee_type' => $channelCfg->fee_type,
            'fee_fixed_idr' => (int) $channelCfg->fee_fixed_idr,
            'fee_percentage' => (float) $channelCfg->fee_percentage,
            'base_amount_idr' => $baseAmountIdr,
            'gateway_fee_idr' => $gatewayFeeIdr,
            'total_amount_idr' => $totalAmountIdr,
        ] : [
            'fee_bearer' => 'CUSTOMER',
            'channel_code' => $channelCode,
            'fee_type' => 'NONE',
            'base_amount_idr' => $baseAmountIdr,
            'gateway_fee_idr' => 0,
            'total_amount_idr' => $baseAmountIdr,
        ];

        $previousMidtransRefToCancel = null;
        $previousActiveIntentId = null;
        $requestedSource = in_array($source, ['web', 'mobile'], true) ? $source : null;

        // 1. Reuse existing valid intent if identical provider, channel & amount.
        // Do NOT cancel the existing active intent until the replacement gateway call succeeds.
        $reusable = DB::transaction(function () use (
            $checkout,
            $baseMethod,
            $channelCode,
            $totalAmountIdr,
            $forceRefresh,
            $useDoku,
            $useMidtrans,
            $requestedSource,
            &$previousMidtransRefToCancel,
            &$previousActiveIntentId
        ) {
            $activeIntent = PaymentIntent::where('finance_checkout_id', $checkout->id)
                ->where('is_active', true)
                ->where('status', 'PENDING')
                ->lockForUpdate()
                ->first();

            if ($activeIntent) {
                $existingChannel = $activeIntent->channel_code
                    ?? ($activeIntent->method === 'QRIS'
                        ? 'QRIS'
                        : ('VA_' . ($activeIntent->instruction_payload['bank_code'] ?? 'BCA')));
                $isSameChannel = ($existingChannel === $channelCode)
                    && ((int) $activeIntent->amount_idr === $totalAmountIdr);
                $expectedProvider = $useDoku ? 'DOKU' : ($useMidtrans ? 'MIDTRANS' : 'MOCK');
                $isSameProvider = (strtoupper((string) $activeIntent->provider) === $expectedProvider);
                $existingSource = $activeIntent->instruction_payload['callback_source'] ?? 'web';
                $isSameSource = ($requestedSource === null || $existingSource === $requestedSource);

                if (
                    !$forceRefresh
                    && $isSameProvider
                    && $isSameSource
                    && $activeIntent->method === $baseMethod
                    && $isSameChannel
                    && $activeIntent->expires_at
                    && now()->lt($activeIntent->expires_at)
                ) {
                    return $activeIntent;
                }

                $previousActiveIntentId = $activeIntent->id;
                if ($activeIntent->provider === 'MIDTRANS' && !empty($activeIntent->provider_reference)) {
                    $previousMidtransRefToCancel = $activeIntent->provider_reference;
                }
            }

            return null;
        });

        if ($reusable) {
            return $reusable;
        }

        $issuedAt = now();
        $expiresAt = $checkoutDeadline->copy();
        $paymentId = strtolower((string) Str::ulid());

        // 2. Execute external DOKU Checkout / legacy Midtrans Core API charge, or deterministic Mock payload
        if ($useDoku) {
            $effectiveChannel = $channelCfg ?? new PaymentConfiguration([
                'code' => $channelCode,
                'name' => match ($channelCode) {
                    'DOKU_CHECKOUT' => 'DOKU Checkout',
                    'EWALLET', 'EMONEY' => 'E-Wallet DOKU',
                    'CREDIT_CARD' => 'Kartu Kredit / Debit',
                    default => $channelCode,
                },
            ]);

            // DOKU Checkout invoice_number <= 30 chars for Credit Card compatibility ("SRV-" + 26-char ULID)
            $providerRef = 'SRV-' . strtoupper((string) Str::ulid());
            $customerDetails = $this->resolveCustomerContact((string) $checkout->customer_id);
            $customerDetails['id'] = (string) $checkout->customer_id;

            $chargeResult = $this->dokuClient->createCheckoutPayment(
                channel: $effectiveChannel,
                paymentId: $paymentId,
                checkoutGroupId: (string) $checkout->checkout_group_id,
                invoiceNumber: $providerRef,
                grossAmountIdr: $totalAmountIdr,
                issuedAt: $issuedAt,
                expiresAt: $expiresAt,
                customerDetails: $customerDetails,
                itemSummary: 'Servio ' . $checkout->checkout_group_id,
                source: $requestedSource,
                explicitCallbackUrl: $callbackUrl
            );

            $provider = 'DOKU';
            $providerRef = $chargeResult['provider_reference'];
            $instruction = array_merge($chargeResult['instruction'], [
                'callback_source' => $requestedSource ?? 'web',
            ]);
            $gatewayRaw = $chargeResult['raw'];
            $expiresAt = $chargeResult['expires_at'];
        } elseif ($useMidtrans && $channelCfg) {
            $providerRef = 'SRV-' . strtoupper((string) Str::ulid());
            $customerDetails = $this->resolveCustomerContact((string) $checkout->customer_id);
            $chargeResult = $this->midtransClient->charge(
                channel: $channelCfg,
                orderId: $providerRef,
                grossAmountIdr: $totalAmountIdr,
                issuedAt: $issuedAt,
                expiresAt: $expiresAt,
                customerDetails: $customerDetails,
                itemSummary: 'Order ' . $checkout->checkout_group_id
            );

            $provider = 'MIDTRANS';
            $instruction = $chargeResult['instruction'];
            $gatewayRaw = $chargeResult['raw'];
            $expiresAt = $chargeResult['expires_at'];
        } else {
            $provider = 'MOCK';
            $providerRef = 'MOCK-PAY-' . strtoupper(Str::random(12));
            $gatewayRaw = null;
            $bankPrefix = match ($bankCode) {
                'BRI' => '88002',
                'BNI' => '88003',
                'MANDIRI' => '88004',
                'PERMATA' => '88005',
                default => '88001',
            };

            $instruction = $baseMethod === 'QRIS'
                ? [
                    'type' => 'DEMO_QRIS',
                    'channel_code' => 'QRIS',
                    'display_text' => 'SIMULASI - BUKAN UNTUK PEMBAYARAN NYATA',
                    'reference' => 'MOCK-QR-' . strtoupper(Str::random(8)),
                ]
                : [
                    'type' => 'DEMO_VA',
                    'channel_code' => $channelCode,
                    'bank_code' => $bankCode ?? 'BCA',
                    'va_number' => $bankPrefix . mt_rand(10000000, 99999999),
                    'display_text' => 'SIMULASI - BUKAN UNTUK PEMBAYARAN NYATA',
                ];
        }

        $intent = DB::transaction(function () use (
            $checkout,
            $previousActiveIntentId,
            $paymentId,
            $baseMethod,
            $channelCode,
            $provider,
            $providerRef,
            $instruction,
            $gatewayRaw,
            $totalAmountIdr,
            $baseAmountIdr,
            $gatewayFeeIdr,
            $feeSnapshot,
            $issuedAt,
            $expiresAt,
            $checkoutDeadline
        ) {
            if ($previousActiveIntentId !== null) {
                PaymentIntent::where('id', $previousActiveIntentId)
                    ->where('status', 'PENDING')
                    ->lockForUpdate()
                    ->update(['status' => 'CANCELLED', 'is_active' => false]);
            }

            $intent = PaymentIntent::create([
                'id' => $paymentId,
                'finance_checkout_id' => $checkout->id,
                'method' => $baseMethod,
                'channel_code' => $channelCode,
                'provider' => $provider,
                'provider_reference' => $providerRef,
                'instruction_payload' => $instruction,
                'gateway_raw_response' => $gatewayRaw,
                'amount_idr' => $totalAmountIdr,
                'base_amount_idr' => $baseAmountIdr,
                'gateway_fee_idr' => $gatewayFeeIdr,
                'gateway_fee_snapshot' => $feeSnapshot,
                'currency' => $checkout->currency,
                'status' => 'PENDING',
                'issued_at' => $issuedAt,
                'expires_at' => $expiresAt,
                'is_active' => true,
            ]);

            $checkout->update([
                'status' => 'PAYMENT_PENDING',
                'expires_at' => $checkoutDeadline,
            ]);

            return $intent;
        });

        if ($previousMidtransRefToCancel && $useMidtrans) {
            $this->midtransClient->cancelTransaction($previousMidtransRefToCancel);
        }

        return $intent;
    }

    public function getPayment(string $paymentId): PaymentIntent
    {
        $intent = PaymentIntent::with(['checkout.paymentAllocations'])->find($paymentId);
        if (!$intent) {
            throw new HttpException(404, 'Tagihan pembayaran tidak ditemukan.');
        }
        return $intent;
    }

    private function resolveCustomerContact(string $customerId): array
    {
        if (trim($customerId) === '') {
            return [];
        }

        try {
            $baseUrl = rtrim((string) config('finance.services.identity.base_url', 'http://127.0.0.1:8001'), '/');
            $internalKey = (string) (config('finance.services.identity.internal_key')
                ?: config('finance.internal_service_key', ''));
            // Keep optional contact lookup short so slow internal calls never starve [finance] PHP-FPM workers
            $timeoutSec = min(3, max(2, (int) ceil(((int) config('finance.services.identity.timeout_ms', 3000)) / 1000)));
            $response = Http::connectTimeout(2)
                ->timeout($timeoutSec)
                ->withHeaders([
                    'X-Internal-Service-Key' => $internalKey,
                    'X-Source-Service' => '06',
                ])
                ->acceptJson()
                ->get("{$baseUrl}/internal/v1/users/{$customerId}/contact");

            if ($response->successful()) {
                $data = $response->json('data') ?? $response->json() ?? [];
                return array_filter([
                    'name' => $data['full_name'] ?? $data['name'] ?? null,
                    'email' => $data['email'] ?? null,
                    'phone' => $data['phone'] ?? null,
                ]);
            }
        } catch (\Throwable) {
            // Optional contact lookup for gateway metadata; ignore gracefully
        }

        return [];
    }
}

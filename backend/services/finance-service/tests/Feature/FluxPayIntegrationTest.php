<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Finance\Payments\FluxPayClient;
use App\Models\FinanceCheckout;
use App\Models\LedgerLine;
use App\Models\PaymentAllocation;
use App\Models\PaymentEvent;
use App\Models\PaymentIntent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class FluxPayIntegrationTest extends BaseTestCase
{
    use RefreshDatabase;

    private string $apiKey = 'fp_test_fluxpay_secret_key_2027_servio';
    private string $slug = 'servio-sandbox';

    protected function setUp(): void
    {
        parent::setUp();
        config()->set('finance.payment_driver', 'fluxpay');
        config()->set('finance.fluxpay.base_url', 'https://sandbox.fluxpay.id/v1');
        config()->set('finance.fluxpay.project_slug', $this->slug);
        config()->set('finance.fluxpay.api_key', $this->apiKey);
        config()->set('finance.internal_service_key', 'test_internal_key_2027');
        config()->set('services.internal.service_key', 'test_internal_key_2027');
        config()->set('finance.gateway_key', 'test_gw_key_2027');
        config()->set('services.gateway.key', 'test_gw_key_2027');
    }

    private function internalHeaders(): array
    {
        return [
            'X-Internal-Service-Key' => 'test_internal_key_2027',
            'X-Request-ID' => (string) Str::uuid(),
            'Accept' => 'application/json',
        ];
    }

    private function signFluxPayWebhook(string $rawBody, ?int $timestamp = null, ?string $apiKey = null, string $eventId = 'evt_test_001', string $event = 'transaction.paid'): array
    {
        $ts = (string) ($timestamp ?? time());
        $sig = hash_hmac('sha256', $ts . '.' . $rawBody, $apiKey ?? $this->apiKey);

        return [
            'Content-Type' => 'application/json',
            'X-FluxPay-Event' => $event,
            'X-FluxPay-Event-Id' => $eventId,
            'X-FluxPay-Timestamp' => $ts,
            'X-FluxPay-Signature' => $sig,
        ];
    }

    private function seedCheckout(
        string $groupId = 'CHK-FP-001',
        int $subtotal = 150000,
        int $shipping = 10000,
        int $appFee = 3000,
        int $commission = 7500,
        bool $multiMerchant = false
    ): FinanceCheckout {
        $total = $subtotal + $shipping + $appFee;
        $checkout = FinanceCheckout::create([
            'checkout_group_id' => $groupId,
            'customer_id' => 'CUST-FP-01',
            'currency' => 'IDR',
            'status' => 'QUOTED',
            'product_subtotal_idr' => $subtotal,
            'shipping_total_idr' => $shipping,
            'customer_app_fee_idr' => $appFee,
            'customer_tax_total_idr' => 0,
            'discount_total_idr' => 0,
            'customer_payable_total_idr' => $total,
            'pricing_policy_snapshot' => [],
            'tax_snapshot' => ['status' => 'MOCK_FIXTURE', 'tax_total_idr' => 0],
            'checkout_payload_hash' => hash('sha256', $groupId),
            'quoted_at' => now(),
            'expires_at' => now()->addHours(6),
        ]);

        if ($multiMerchant) {
            PaymentAllocation::create([
                'finance_checkout_id' => $checkout->id,
                'customer_id' => 'CUST-FP-01',
                'merchant_order_id' => $groupId . '-M1',
                'merchant_org_id' => 'ORG-M1',
                'product_subtotal_idr' => 100000,
                'shipping_customer_idr' => 5000,
                'app_fee_allocated_idr' => 2000,
                'discount_allocated_idr' => 0,
                'customer_total_idr' => 107000,
                'merchant_commission_idr' => 5000,
                'merchant_net_entitlement_idr' => 100000,
                'fee_snapshot' => ['discount_bearer' => 'MERCHANT'],
                'allocation_rank' => 1,
                'status' => 'PENDING',
            ]);
            PaymentAllocation::create([
                'finance_checkout_id' => $checkout->id,
                'customer_id' => 'CUST-FP-01',
                'merchant_order_id' => $groupId . '-M2',
                'merchant_org_id' => 'ORG-M2',
                'product_subtotal_idr' => 50000,
                'shipping_customer_idr' => 5000,
                'app_fee_allocated_idr' => 1000,
                'discount_allocated_idr' => 0,
                'customer_total_idr' => 56000,
                'merchant_commission_idr' => 2500,
                'merchant_net_entitlement_idr' => 52500,
                'fee_snapshot' => ['discount_bearer' => 'MERCHANT'],
                'allocation_rank' => 2,
                'status' => 'PENDING',
            ]);
        } else {
            PaymentAllocation::create([
                'finance_checkout_id' => $checkout->id,
                'customer_id' => 'CUST-FP-01',
                'merchant_order_id' => $groupId . '-ORD',
                'merchant_org_id' => 'ORG-FP-1',
                'product_subtotal_idr' => $subtotal,
                'shipping_customer_idr' => $shipping,
                'app_fee_allocated_idr' => $appFee,
                'discount_allocated_idr' => 0,
                'customer_total_idr' => $total,
                'merchant_commission_idr' => $commission,
                'merchant_net_entitlement_idr' => $subtotal + $shipping - $commission,
                'fee_snapshot' => ['discount_bearer' => 'MERCHANT'],
                'allocation_rank' => 1,
                'status' => 'PENDING',
            ]);
        }

        return $checkout;
    }

    public function test_base_url_normalization_prevents_duplicate_v1_and_detects_env_mismatch(): void
    {
        $client = app(FluxPayClient::class);

        config()->set('finance.fluxpay.base_url', 'https://api.fluxpay.id/v1/v1/');
        $this->assertSame('https://api.fluxpay.id/v1', $client->getBaseUrl());

        config()->set('finance.fluxpay.base_url', 'https://api.fluxpay.id');
        $this->assertSame('https://api.fluxpay.id/v1', $client->getBaseUrl());
        $this->assertTrue($client->hasEnvironmentKeyMismatch()); // fp_test_ on production URL

        config()->set('finance.fluxpay.api_key', 'fp_live_valid_prod_key');
        $this->assertFalse($client->hasEnvironmentKeyMismatch());
    }

    public function test_payment_link_creation_multi_merchant_and_idempotency(): void
    {
        $checkout = $this->seedCheckout('CHK-FP-MULTI', 150000, 10000, 3000, 7500, true);

        Http::fake([
            'https://sandbox.fluxpay.id/v1/payment-links' => Http::response([
                'success' => true,
                'request_id' => 'req_fp_001',
                'data' => [
                    'id' => 'FPX270101MULTI0000001',
                    'reference_id' => 'SRV-MULTI-01',
                    'type' => 'payment_link',
                    'status' => 'pending',
                    'amount' => 163000,
                    'fee' => null,
                    'total_payment' => null,
                    'net_amount' => null,
                    'fee_bearer' => 'merchant',
                    'method' => null,
                    'checkout_url' => 'https://pay.fluxpay.id/Ab3dMulti01',
                    'expires_at' => now()->addMinutes(30)->toIso8601String(),
                ],
            ], 201),
            'http://127.0.0.1:8001/*' => Http::response(['data' => ['full_name' => 'Andi', 'email' => 'andi@example.com', 'phone' => '081234567890']], 200),
        ]);

        $res = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$checkout->checkout_group_id}/payment-intents", [
                'method' => 'HOSTED_CHECKOUT',
                'quote_payload_hash' => $checkout->checkout_payload_hash,
                'source' => 'web',
            ]);

        $res->assertStatus(201)
            ->assertJsonPath('data.provider', 'FLUXPAY')
            ->assertJsonPath('data.provider_transaction_id', 'FPX270101MULTI0000001')
            ->assertJsonPath('data.checkout_url', 'https://pay.fluxpay.id/Ab3dMulti01')
            ->assertJsonPath('data.amount_idr', 163000)
            ->assertJsonPath('data.gateway_fee_idr', 0);

        Http::assertSent(function (HttpClientRequest $req): bool {
            $returnUrl = (string) ($req->data()['return_url'] ?? '');
            $cancelUrl = (string) ($req->data()['cancel_url'] ?? '');
            return $req->url() === 'https://sandbox.fluxpay.id/v1/payment-links'
                && $req->hasHeader('X-Project-Slug', $this->slug)
                && $req->hasHeader('Authorization', 'Bearer ' . $this->apiKey)
                && $req->hasHeader('Idempotency-Key')
                && (int) $req->data()['amount'] === 163000
                && str_starts_with($returnUrl, 'https://')
                && strlen($returnUrl) <= 230
                && str_starts_with($cancelUrl, 'https://')
                && strlen($cancelUrl) <= 255;
        });

        // Second identical call reuses active valid payment link (no duplicate bill)
        $res2 = $this->withHeaders($this->internalHeaders())
            ->postJson("/internal/v1/finance/checkouts/{$checkout->checkout_group_id}/payment-intents", [
                'method' => 'HOSTED_CHECKOUT',
                'quote_payload_hash' => $checkout->checkout_payload_hash,
                'source' => 'web',
            ]);

        $res2->assertStatus(201)
            ->assertJsonPath('data.payment_id', $res->json('data.payment_id'));
        $this->assertSame(1, PaymentIntent::where('finance_checkout_id', $checkout->id)->count());
    }

    public function test_webhook_merchant_fee_bearer_balanced_ledger_and_deduplication(): void
    {
        $checkout = $this->seedCheckout('CHK-FP-MERCHFEE', 100000, 0, 0, 5000);
        $intent = PaymentIntent::create([
            'finance_checkout_id' => $checkout->id,
            'method' => 'FLUXPAY',
            'channel_code' => 'HOSTED_CHECKOUT',
            'provider' => 'FLUXPAY',
            'provider_reference' => 'SRV-FP-MF-001',
            'provider_transaction_id' => 'FPX270101MF000000001',
            'checkout_url' => 'https://pay.fluxpay.id/mf01',
            'instruction_payload' => [],
            'amount_idr' => 100000,
            'base_amount_idr' => 100000,
            'gateway_fee_idr' => 0,
            'currency' => 'IDR',
            'status' => 'PENDING',
            'issued_at' => now(),
            'expires_at' => now()->addMinutes(30),
            'is_active' => true,
        ]);

        $raw = json_encode([
            'id' => 'evt_fp_mf_001',
            'event' => 'transaction.paid',
            'project' => $this->slug,
            'data' => [
                'id' => 'FPX270101MF000000001',
                'reference_id' => 'SRV-FP-MF-001',
                'status' => 'paid',
                'method' => 'qris',
                'amount' => 100000,
                'fee' => 1020,
                'total_payment' => 100000,
                'net_amount' => 98980,
                'fee_bearer' => 'merchant',
            ],
        ]);

        // Valid webhook
        $res = $this->call('POST', '/api/v1/finance/webhooks/fluxpay', [], [], [], $this->transformHeadersToServerVars($this->signFluxPayWebhook($raw, null, null, 'evt_fp_mf_001')), $raw);
        $res->assertStatus(200)->assertJsonPath('data.status', 'PAID');

        $intent->refresh();
        $this->assertSame('PAID', $intent->status);
        $this->assertSame(1020, $intent->gateway_fee_idr);
        $this->assertSame(98980, $intent->net_settlement_idr);
        $this->assertSame('MERCHANT', $intent->fee_bearer);
        $this->assertSame('QRIS', $intent->channel_code);

        // Verify balanced double-entry ledger: DR 98980 + DR 1020 = CR 100000
        $debit = (int) LedgerLine::where('entry_side', 'DEBIT')->sum('amount_idr');
        $credit = (int) LedgerLine::where('entry_side', 'CREDIT')->sum('amount_idr');
        $this->assertSame(100000, $debit);
        $this->assertSame(100000, $credit);

        // Duplicate webhook is deduplicated idempotently
        $dup = $this->call('POST', '/api/v1/finance/webhooks/fluxpay', [], [], [], $this->transformHeadersToServerVars($this->signFluxPayWebhook($raw, null, null, 'evt_fp_mf_001')), $raw);
        $dup->assertStatus(200)->assertJsonPath('data.duplicate', true);
    }

    public function test_webhook_customer_fee_bearer_and_security_rejections(): void
    {
        $checkout = $this->seedCheckout('CHK-FP-CUSTFEE', 200000, 0, 0, 10000);
        PaymentIntent::create([
            'finance_checkout_id' => $checkout->id,
            'method' => 'FLUXPAY',
            'channel_code' => 'HOSTED_CHECKOUT',
            'provider' => 'FLUXPAY',
            'provider_reference' => 'SRV-FP-CF-001',
            'provider_transaction_id' => 'FPX270101CF000000001',
            'checkout_url' => 'https://pay.fluxpay.id/cf01',
            'instruction_payload' => [],
            'amount_idr' => 200000,
            'base_amount_idr' => 200000,
            'gateway_fee_idr' => 0,
            'currency' => 'IDR',
            'status' => 'PENDING',
            'issued_at' => now(),
            'expires_at' => now()->addMinutes(30),
            'is_active' => true,
        ]);

        $raw = json_encode([
            'id' => 'evt_fp_cf_001',
            'event' => 'transaction.paid',
            'project' => $this->slug,
            'data' => [
                'id' => 'FPX270101CF000000001',
                'reference_id' => 'SRV-FP-CF-001',
                'status' => 'paid',
                'method' => 'va_bri',
                'amount' => 200000,
                'fee' => 4500,
                'total_payment' => 204500,
                'net_amount' => 200000,
                'fee_bearer' => 'customer',
            ],
        ]);

        // Invalid signature -> 401
        $badSig = $this->call('POST', '/api/v1/finance/webhooks/fluxpay', [], [], [], $this->transformHeadersToServerVars($this->signFluxPayWebhook($raw, null, 'wrong_key', 'evt_bad')), $raw);
        $badSig->assertStatus(401);

        // Expired timestamp (>300s) -> 401
        $expiredTs = $this->call('POST', '/api/v1/finance/webhooks/fluxpay', [], [], [], $this->transformHeadersToServerVars($this->signFluxPayWebhook($raw, time() - 600, null, 'evt_old')), $raw);
        $expiredTs->assertStatus(401);

        // Amount mismatch -> 422
        $mismatchRaw = json_encode([
            'id' => 'evt_fp_mismatch',
            'event' => 'transaction.paid',
            'project' => $this->slug,
            'data' => [
                'id' => 'FPX270101CF000000001',
                'reference_id' => 'SRV-FP-CF-001',
                'status' => 'paid',
                'amount' => 199000, // wrong principal!
                'fee' => 4500,
                'total_payment' => 203500,
                'net_amount' => 199000,
                'fee_bearer' => 'customer',
            ],
        ]);
        $mismatch = $this->call('POST', '/api/v1/finance/webhooks/fluxpay', [], [], [], $this->transformHeadersToServerVars($this->signFluxPayWebhook($mismatchRaw, null, null, 'evt_fp_mismatch')), $mismatchRaw);
        $mismatch->assertStatus(422);

        // Valid customer fee bearer -> DR 204500 = CR 200000 + CR 4500
        $ok = $this->call('POST', '/api/v1/finance/webhooks/fluxpay', [], [], [], $this->transformHeadersToServerVars($this->signFluxPayWebhook($raw, null, null, 'evt_fp_cf_001')), $raw);
        $ok->assertStatus(200)->assertJsonPath('data.status', 'PAID');
        $this->assertSame(204500, (int) LedgerLine::where('entry_side', 'DEBIT')->sum('amount_idr'));
        $this->assertSame(204500, (int) LedgerLine::where('entry_side', 'CREDIT')->sum('amount_idr'));
    }

    public function test_expired_link_keeps_checkout_retryable_and_late_payment_recorded_without_double_escrow(): void
    {
        $checkout = $this->seedCheckout('CHK-FP-LATE', 100000, 0, 0, 5000);
        $intent = PaymentIntent::create([
            'finance_checkout_id' => $checkout->id,
            'method' => 'FLUXPAY',
            'channel_code' => 'HOSTED_CHECKOUT',
            'provider' => 'FLUXPAY',
            'provider_reference' => 'SRV-FP-LATE-001',
            'provider_transaction_id' => 'FPX270101LATE000001',
            'checkout_url' => 'https://pay.fluxpay.id/late01',
            'instruction_payload' => [],
            'amount_idr' => 100000,
            'base_amount_idr' => 100000,
            'gateway_fee_idr' => 0,
            'currency' => 'IDR',
            'status' => 'PENDING',
            'issued_at' => now()->subMinutes(35),
            'expires_at' => now()->subMinutes(5),
            'is_active' => true,
        ]);

        // 1. Expired webhook -> intent EXPIRED, checkout stays retryable (<6h business deadline)
        $expRaw = json_encode([
            'id' => 'evt_fp_exp_1',
            'event' => 'transaction.expired',
            'project' => $this->slug,
            'data' => [
                'id' => 'FPX270101LATE000001',
                'reference_id' => 'SRV-FP-LATE-001',
                'status' => 'expired',
                'amount' => 100000,
            ],
        ]);
        $this->call('POST', '/api/v1/finance/webhooks/fluxpay', [], [], [], $this->transformHeadersToServerVars($this->signFluxPayWebhook($expRaw, null, null, 'evt_fp_exp_1', 'transaction.expired')), $expRaw)->assertStatus(200);
        $this->assertSame('EXPIRED', $intent->fresh()->status);
        $this->assertNotSame('EXPIRED', $checkout->fresh()->status);

        // 2. Late payment arrives -> recorded durably as PAYMENT_LATE_RECEIVED, requires_reconciliation=true, NO ledger/escrow created
        $lateRaw = json_encode([
            'id' => 'evt_fp_late_paid',
            'event' => 'transaction.paid',
            'project' => $this->slug,
            'data' => [
                'id' => 'FPX270101LATE000001',
                'reference_id' => 'SRV-FP-LATE-001',
                'status' => 'paid',
                'amount' => 100000,
                'fee' => 4500,
                'total_payment' => 100000,
                'net_amount' => 95500,
                'fee_bearer' => 'merchant',
            ],
        ]);
        $lateRes = $this->call('POST', '/api/v1/finance/webhooks/fluxpay', [], [], [], $this->transformHeadersToServerVars($this->signFluxPayWebhook($lateRaw, null, null, 'evt_fp_late_paid', 'transaction.paid')), $lateRaw);
        $lateRes->assertStatus(200)->assertJsonPath('data.requires_reconciliation', true);
        $this->assertTrue(PaymentEvent::where('payment_intent_id', $intent->id)->where('validation_result', 'LATE_PAYMENT')->exists());
        $this->assertSame(0, LedgerLine::count());
    }

    public function test_historical_doku_intent_never_sent_to_fluxpay_and_probe_detects_qris_warning(): void
    {
        $checkout = $this->seedCheckout('CHK-HIST-DOKU', 100000, 0, 0, 5000);
        $dokuIntent = PaymentIntent::create([
            'finance_checkout_id' => $checkout->id,
            'method' => 'DOKU',
            'channel_code' => 'DOKU_CHECKOUT',
            'provider' => 'DOKU',
            'provider_reference' => 'SRV-DOKU-HIST-001',
            'instruction_payload' => ['payment_url' => 'https://checkout.doku.com/p/hist'],
            'amount_idr' => 100000,
            'base_amount_idr' => 100000,
            'gateway_fee_idr' => 0,
            'currency' => 'IDR',
            'status' => 'PENDING',
            'issued_at' => now(),
            'expires_at' => now()->addHours(5),
            'is_active' => true,
        ]);

        Http::fake([
            'https://sandbox.fluxpay.id/v1/payment-methods' => Http::response([
                'success' => true,
                'request_id' => 'req_probe_001',
                'data' => [
                    'fee_bearer' => 'customer',
                    'methods' => [
                        ['method' => 'qris', 'type' => 'qris', 'code' => 'qris', 'name' => 'QRIS', 'min_amount' => 1000, 'max_amount' => 10000000],
                    ],
                ],
            ], 200),
        ]);

        $probe = app(FluxPayClient::class)->probeConnection();
        $this->assertTrue($probe['ok']);
        $this->assertTrue($probe['qris_customer_fee_warning']);

        // Calling customer sync-status on a legacy DOKU intent while active driver is FLUXPAY must NOT call FluxPay!
        $this->withHeaders([
            'X-Gateway-Key' => 'test_gw_key_2027',
            'X-Actor-User-Id' => 'CUST-FP-01',
            'X-Actor-Role' => 'CUSTOMER',
            'X-Actor-Role-Assignment-Id' => 'ra-1',
            'X-Actor-Authz-Version' => 1,
            'X-Actor-Permissions' => '*',
        ])->postJson("/api/v1/finance/payments/{$dokuIntent->id}/sync-status")
            ->assertStatus(200)
            ->assertJsonPath('data.provider', 'DOKU');

        Http::assertNotSent(fn (HttpClientRequest $req) => str_contains($req->url(), 'fluxpay.id/v1/transactions'));
    }
}

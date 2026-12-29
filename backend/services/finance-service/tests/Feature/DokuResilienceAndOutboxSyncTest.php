<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Finance\Payments\DokuCheckoutClient;
use App\Domain\Finance\Payments\PaymentIntentService;
use App\Models\FinanceCheckout;
use App\Models\OutboxEvent;
use App\Models\PaymentIntent;
use App\Support\ApiResponse;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class DokuResilienceAndOutboxSyncTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $paths = collect(glob(database_path('migrations/*.php')) ?: [])
            ->reject(fn (string $p) => str_contains($p, 'alter_step_up_proof_reference_in_withdrawal_requests_table'))
            ->map(fn (string $p) => 'database/migrations/' . basename($p))
            ->values()
            ->all();

        Artisan::call('migrate', ['--path' => $paths]);
    }

    private function configureDokuProduction(): void
    {
        config([
            'finance.payment_driver' => 'doku',
            'finance.doku.env' => 'production',
            'finance.doku.client_id' => 'BRN-TEST-CLIENT-01',
            'finance.doku.secret_key' => 'SK-TEST-SECRET-01',
            'finance.doku.base_url' => 'https://api.doku.com',
            'finance.doku.timeout_ms' => 10000,
            'finance.services.identity.base_url' => 'http://127.0.0.1:8080/identity-service',
            'finance.services.identity.internal_key' => 'test-internal-key',
            'finance.services.order.base_url' => 'http://127.0.0.1:8080/order-barang-service',
            'finance.services.order.internal_key' => 'test-internal-key',
            'finance.services.order.timeout_ms' => 10000,
            'finance.services.order_jasa.base_url' => 'http://127.0.0.1:8080/order-jasa-service',
            'finance.services.order_jasa.internal_key' => 'test-internal-key',
            'finance.services.order_jasa.timeout_ms' => 10000,
        ]);
    }

    public function test_outbox_dispatcher_uses_config_and_sync_status_flushes_failed_outbox_on_paid(): void
    {
        $this->configureDokuProduction();

        $checkout = FinanceCheckout::create([
            'checkout_group_id' => 'CHK-OUTBOX-01',
            'customer_id' => 'CUST-OUTBOX-01',
            'currency' => 'IDR',
            'status' => 'PAID',
            'product_subtotal_idr' => 50000,
            'shipping_total_idr' => 0,
            'customer_app_fee_idr' => 0,
            'customer_tax_total_idr' => 0,
            'discount_total_idr' => 0,
            'customer_payable_total_idr' => 50000,
            'pricing_policy_snapshot' => [],
            'tax_snapshot' => [],
            'checkout_payload_hash' => str_repeat('a', 64),
            'expires_at' => now()->addHours(6),
            'quoted_at' => now(),
        ]);

        $intent = PaymentIntent::create([
            'finance_checkout_id' => $checkout->id,
            'method' => 'QRIS',
            'channel_code' => 'QRIS',
            'provider' => 'DOKU',
            'provider_reference' => 'SRV-OB-TEST-01',
            'instruction_payload' => [],
            'status' => 'PAID',
            'amount_idr' => 50000,
            'base_amount_idr' => 50000,
            'gateway_fee_idr' => 0,
            'currency' => 'IDR',
            'issued_at' => now(),
            'paid_at' => now(),
            'expires_at' => now()->addHours(6),
            'is_active' => true,
        ]);

        $outbox = OutboxEvent::create([
            'event_type' => 'finance.payment.confirmed.v1',
            'aggregate_type' => 'PaymentIntent',
            'aggregate_id' => $intent->id,
            'payload' => [
                'checkout_group_id' => 'CHK-OUTBOX-01',
                'payment_id' => $intent->id,
                'status' => 'PAID',
            ],
            'schema_version' => 1,
            'dispatch_status' => 'ABANDONED',
            'attempts' => 10,
            'next_attempt_at' => now()->addMinutes(30),
        ]);

        Http::fake([
            'http://127.0.0.1:8080/order-barang-service/internal/v1/order-barang/finance-events' => Http::response([
                'success' => true,
            ], 200),
        ]);

        $res = $this->withHeaders($this->customerHeaders('CUST-OUTBOX-01'))
            ->postJson("/api/v1/finance/payments/{$intent->id}/sync-status");

        $res->assertStatus(200)
            ->assertJsonPath('data.status', 'PAID')
            ->assertJsonPath('data.synced', true);

        $this->assertSame('PUBLISHED', $outbox->fresh()->dispatch_status);
        $this->assertNotNull($outbox->fresh()->published_at);

        Http::assertSent(function (HttpClientRequest $req) {
            return $req->url() === 'http://127.0.0.1:8080/order-barang-service/internal/v1/order-barang/finance-events'
                && ($req->header('X-Internal-Service-Key')[0] ?? '') === 'test-internal-key';
        });
    }

    public function test_identity_contact_uses_contact_suffix_and_doku_checkout_stores_method(): void
    {
        $this->configureDokuProduction();

        FinanceCheckout::create([
            'checkout_group_id' => 'CHK-CNT-01',
            'customer_id' => 'CUST-CNT-01',
            'currency' => 'IDR',
            'status' => 'PAYMENT_PENDING',
            'product_subtotal_idr' => 11000,
            'shipping_total_idr' => 0,
            'customer_app_fee_idr' => 0,
            'customer_tax_total_idr' => 0,
            'discount_total_idr' => 0,
            'customer_payable_total_idr' => 11000,
            'pricing_policy_snapshot' => [],
            'tax_snapshot' => [],
            'checkout_payload_hash' => str_repeat('b', 64),
            'expires_at' => now()->addHours(6),
            'quoted_at' => now(),
        ]);

        Http::fake([
            'http://127.0.0.1:8080/identity-service/internal/v1/users/CUST-CNT-01/contact' => Http::response([
                'data' => [
                    'name' => 'Ahmad Fauzi',
                    'email' => 'ahmad@example.com',
                    'phone' => '081234567890',
                ],
            ], 200),
            'https://api.doku.com/checkout/v1/payment' => Http::response([
                'response' => [
                    'payment' => [
                        'url' => 'https://checkout.doku.com/p/session-cnt',
                        'token_id' => 'tok-cnt',
                        'expired_date' => gmdate('YmdHis', time() + 21600),
                    ],
                ],
            ], 200),
        ]);

        $res = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
            'Accept' => 'application/json',
        ])->postJson('/internal/v1/finance/checkouts/CHK-CNT-01/payment-intents', [
            'method' => 'DOKU_CHECKOUT',
            'quote_payload_hash' => str_repeat('b', 64),
            'order_quote_revision' => 1,
            'source' => 'web',
        ]);

        $res->assertStatus(201);
        $intent = PaymentIntent::findOrFail((string) $res->json('data.payment_id'));
        $this->assertSame('DOKU', $intent->method);
        $this->assertSame('https://checkout.doku.com/p/session-cnt', $res->json('data.payment_url'));

        Http::assertSent(function (HttpClientRequest $req) {
            return $req->url() === 'http://127.0.0.1:8080/identity-service/internal/v1/users/CUST-CNT-01/contact';
        });
    }

    public function test_doku_connection_timeout_maps_to_504_and_error_mode_matches_env(): void
    {
        $this->configureDokuProduction();

        FinanceCheckout::create([
            'checkout_group_id' => 'CHK-TO-01',
            'customer_id' => 'CUST-TO-01',
            'currency' => 'IDR',
            'status' => 'PAYMENT_PENDING',
            'product_subtotal_idr' => 11000,
            'shipping_total_idr' => 0,
            'customer_app_fee_idr' => 0,
            'customer_tax_total_idr' => 0,
            'discount_total_idr' => 0,
            'customer_payable_total_idr' => 11000,
            'pricing_policy_snapshot' => [],
            'tax_snapshot' => [],
            'checkout_payload_hash' => str_repeat('e', 64),
            'expires_at' => now()->addHours(6),
            'quoted_at' => now(),
        ]);

        Http::fake([
            'http://127.0.0.1:8080/identity-service/internal/v1/users/CUST-TO-01/contact' => Http::response([
                'data' => ['name' => 'Ahmad', 'email' => 'a@example.com', 'phone' => '08123'],
            ], 200),
            'https://api.doku.com/checkout/v1/payment' => fn () => throw new ConnectionException('cURL timeout'),
        ]);

        $res = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
            'Accept' => 'application/json',
        ])->postJson('/internal/v1/finance/checkouts/CHK-TO-01/payment-intents', [
            'method' => 'QRIS',
            'quote_payload_hash' => str_repeat('e', 64),
            'order_quote_revision' => 1,
            'source' => 'web',
        ]);

        $res->assertStatus(504);

        $errRes = ApiResponse::error('TEST_ERR', 'Sample error', 502);
        $decoded = json_decode((string) $errRes->getContent(), true);
        $this->assertSame('DOKU_CHECKOUT_PRODUCTION', $decoded['meta']['mode'] ?? null);
    }
}

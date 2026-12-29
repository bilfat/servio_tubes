<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Contracts\FinanceServiceClientInterface;
use App\Infrastructure\Finance\FinanceServiceClient;
use App\Models\ServiceOrder;
use App\Models\ServicePaymentAttempt;
use App\Models\ServicePaymentObligation;
use App\Services\ExecutionBillingService;
use App\Support\AuthenticatedActor;
use Illuminate\Foundation\Testing\TestCase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpKernel\Exception\HttpException;

class OrderJasaSwitchSelfHealTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $paths = collect(glob(database_path('migrations/*.php')) ?: [])
            ->reject(fn (string $p) => str_contains($p, 'add_unique_case_id_to_service_warranty_jobs_table')
                || str_contains($p, 'alter_media_reference_in_execution_evidence_table'))
            ->map(fn (string $p) => 'database/migrations/' . basename($p))
            ->values()
            ->all();

        Artisan::call('migrate', ['--path' => $paths]);

        $this->app->bind(FinanceServiceClientInterface::class, FinanceServiceClient::class);
    }

    public function test_switch_payment_method_self_heals_when_initial_attempt_is_missing(): void
    {
        config([
            'services.finance.base_url' => 'http://127.0.0.1:8080/finance-service',
            'services.finance.internal_key' => 'test-jasa-key',
            'order_jasa.services.finance.base_url' => 'http://127.0.0.1:8080/finance-service',
            'order_jasa.services.finance.internal_key' => 'test-jasa-key',
            'order_jasa.services.finance.timeout_ms' => 18000,
        ]);

        $order = ServiceOrder::forceCreate([
            'id' => '01JORDERJASA00000000000001',
            'order_no' => 'SRV-JSA-SELFHEAL-01',
            'customer_id' => 'CUST-JSA-01',
            'provider_org_id' => 'PROV-JSA-01',
            'service_offering_id' => 'OFF-01',
            'service_snapshot' => ['title' => 'Servis AC'],
            'recipient_snapshot' => ['name' => 'Budi'],
            'address_snapshot' => ['city' => 'Bandung'],
            'complaint_text' => 'AC tidak dingin',
            'diagnosis_fee_idr' => 35000,
            'status' => 'PENDING_DIAGNOSIS_PAYMENT',
            'phase' => 'DIAGNOSIS_PAYMENT_PENDING',
            'version' => 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $obligation = ServicePaymentObligation::forceCreate([
            'id' => '01JOBLIGATION0000000000001',
            'order_id' => $order->id,
            'purpose' => 'DIAGNOSIS',
            'principal_idr' => 35000,
            'currency' => 'IDR',
            'state' => 'INVOICE_PENDING',
            'version' => 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        Http::fake([
            'http://127.0.0.1:8080/finance-service/internal/v1/finance/service-checkout-quotes' => Http::response([
                'data' => [
                    'payload_hash' => str_repeat('c', 64),
                    'customer_total_idr' => 35000,
                ],
            ], 200),
            'http://127.0.0.1:8080/finance-service/internal/v1/finance/checkouts/*/payment-intents' => Http::response([
                'data' => [
                    'payment_id' => 'fin-jsa-healed-01',
                    'provider_reference' => 'SRV-JSA-DOKU-01',
                    'payment_url' => 'https://checkout.doku.com/p/jsa-healed-01',
                    'checkout_url' => 'https://checkout.doku.com/p/jsa-healed-01',
                    'method' => 'VA',
                    'channel_code' => 'VA_BCA',
                    'amount_idr' => 39440,
                    'base_amount_idr' => 35000,
                    'gateway_fee_idr' => 4440,
                    'expires_at' => now()->addHours(6)->toIso8601String(),
                    'is_real_payment' => true,
                    'provider' => 'DOKU',
                    'payment_instruction' => [
                        'type' => 'DOKU_CHECKOUT',
                        'payment_url' => 'https://checkout.doku.com/p/jsa-healed-01',
                    ],
                ],
            ], 201),
        ]);

        /** @var ExecutionBillingService $billing */
        $billing = app(ExecutionBillingService::class);
        $actor = new AuthenticatedActor('CUST-JSA-01', 'CUSTOMER');

        $result = $billing->switchPaymentMethod($actor, $order->id, $obligation->id, 'VA_BCA', 'web');

        $this->assertSame('fin-jsa-healed-01', $result['payment_id']);
        $this->assertSame('https://checkout.doku.com/p/jsa-healed-01', $result['payment_url']);
        $this->assertSame('fin-jsa-healed-01', $obligation->fresh()->active_finance_payment_id);

        $attempt = ServicePaymentAttempt::where('obligation_id', $obligation->id)->first();
        $this->assertNotNull($attempt);
        $this->assertSame('VA_BCA', $attempt->method);
    }

    public function test_finance_client_propagates_error_and_timeout_to_504(): void
    {
        config([
            'services.finance.base_url' => 'http://127.0.0.1:8080/finance-service',
            'services.finance.internal_key' => 'test-jasa-key',
            'order_jasa.services.finance.base_url' => 'http://127.0.0.1:8080/finance-service',
            'order_jasa.services.finance.internal_key' => 'test-jasa-key',
            'order_jasa.services.finance.timeout_ms' => 18000,
        ]);

        Http::fake([
            'http://127.0.0.1:8080/finance-service/internal/v1/finance/checkouts/CHK-1' => Http::response([
                'data' => ['checkout_payload_hash' => str_repeat('d', 64)],
            ], 200),
            'http://127.0.0.1:8080/finance-service/internal/v1/finance/checkouts/CHK-1/payment-intents' => Http::response([
                'error' => ['message' => 'Kanal VA_BCA sedang gangguan di DOKU.'],
            ], 502),
            'http://127.0.0.1:8080/finance-service/internal/v1/finance/checkouts/CHK-2' => fn () => throw new ConnectionException('timeout'),
        ]);

        /** @var FinanceServiceClient $client */
        $client = app(FinanceServiceClient::class);
        try {
            $client->switchCheckoutPaymentIntent('CHK-1', 'VA_BCA', 'web');
            $this->fail('Expected HttpException with Finance error message');
        } catch (HttpException $e) {
            $this->assertSame(502, $e->getStatusCode());
            $this->assertStringContainsString('Kanal VA_BCA sedang gangguan di DOKU.', $e->getMessage());
        }

        try {
            $client->switchCheckoutPaymentIntent('CHK-2', 'QRIS', 'web');
            $this->fail('Expected HttpException(504)');
        } catch (HttpException $e) {
            $this->assertSame(504, $e->getStatusCode());
        }
    }
}

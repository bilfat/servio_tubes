<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Contracts\FinanceServiceClientInterface;
use App\Infrastructure\Finance\FinanceServiceClient;
use App\Models\DiagnosisVersion;
use App\Models\ServiceOrder;
use App\Models\ServicePaymentObligation;
use App\Models\ServiceVisit;
use App\Services\ExecutionBillingService;
use App\Services\FinanceEventIngestionService;
use Illuminate\Foundation\Testing\TestCase as LaravelTestCase;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class DokuOrderJasaSyncTest extends LaravelTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Config::set('order_jasa.services.finance.base_url', 'http://127.0.0.1:8006');
        Config::set('order_jasa.services.finance.internal_key', 'servio_local_internal_service_key_2026');
        Config::set('app.frontend_url', 'https://servio-tubes.vercel.app');

        if (DB::getDriverName() === 'sqlite') {
            $hasTable = DB::selectOne("SELECT name FROM sqlite_master WHERE type='table' AND name='service_orders'");
            if (!$hasTable) {
                $migrator = app('migrator');
                if (!$migrator->repositoryExists()) {
                    $migrator->getRepository()->createRepository();
                }
                $files = collect($migrator->getMigrationFiles(database_path('migrations')))
                    ->reject(fn ($path, $name) => str_contains((string) $name, 'alter_media_reference_in_execution_evidence_table')
                        || str_contains((string) $name, 'add_unique_case_id_to_service_warranty_jobs_table'))
                    ->all();
                $migrator->runPending($files);
            }
        }
    }

    public function test_finance_service_client_and_execution_billing_preserve_doku_checkout_url_and_stages(): void
    {
        Http::fake([
            'http://127.0.0.1:8006/internal/v1/finance/service-checkout-quotes' => Http::sequence()
                ->push([
                    'success' => true,
                    'data' => [
                        'payload_hash' => str_repeat('a', 64),
                        'customer_total_idr' => 50000,
                        'customer_application_fee_idr' => 0,
                        'product_subtotal_idr' => 50000,
                        'allocations' => [
                            ['merchant_commission_idr' => 0, 'merchant_net_entitlement_idr' => 50000],
                        ],
                        'policy_versions' => [],
                    ],
                ], 201)
                ->push([
                    'success' => true,
                    'data' => [
                        'payload_hash' => str_repeat('b', 64),
                        'customer_total_idr' => 205000,
                        'customer_application_fee_idr' => 5000,
                        'product_subtotal_idr' => 200000,
                        'allocations' => [
                            ['merchant_commission_idr' => 15000, 'merchant_net_entitlement_idr' => 185000],
                        ],
                        'policy_versions' => [],
                    ],
                ], 201),
            'http://127.0.0.1:8006/internal/v1/finance/checkouts/*/payment-intents' => Http::sequence()
                ->push([
                    'success' => true,
                    'data' => [
                        'payment_id' => '01FINPAYJSA1',
                        'provider' => 'DOKU',
                        'provider_reference' => 'SRV-01JSAINVOICE000000000001',
                        'method' => 'DOKU_CHECKOUT',
                        'channel_code' => 'DOKU_CHECKOUT',
                        'amount_idr' => 50000,
                        'base_amount_idr' => 50000,
                        'gateway_fee_idr' => 0,
                        'expires_at' => now()->addHours(6)->toIso8601String(),
                        'payment_url' => 'https://checkout.doku.com/p/jsa-diag-1',
                        'checkout_url' => 'https://checkout.doku.com/p/jsa-diag-1',
                        'is_real_payment' => true,
                        'payment_instruction' => [
                            'type' => 'DOKU_CHECKOUT',
                            'payment_url' => 'https://checkout.doku.com/p/jsa-diag-1',
                        ],
                    ],
                ], 201)
                ->push([
                    'success' => true,
                    'data' => [
                        'payment_id' => '01FINPAYJSA2',
                        'provider' => 'DOKU',
                        'provider_reference' => 'SRV-01JSAINVOICE000000000002',
                        'method' => 'QRIS',
                        'channel_code' => 'QRIS',
                        'amount_idr' => 206599,
                        'base_amount_idr' => 205000,
                        'gateway_fee_idr' => 1599,
                        'expires_at' => now()->addHours(6)->toIso8601String(),
                        'payment_url' => 'https://checkout.doku.com/p/jsa-exec-2',
                        'checkout_url' => 'https://checkout.doku.com/p/jsa-exec-2',
                        'is_real_payment' => true,
                        'payment_instruction' => [
                            'type' => 'DOKU_CHECKOUT',
                            'payment_url' => 'https://checkout.doku.com/p/jsa-exec-2',
                        ],
                    ],
                ], 201),
        ]);

        // Seed order & diagnosis
        $order = ServiceOrder::forceCreate([
            'id' => 'ORD-DOKU-JSA-1',
            'order_no' => 'SO-2026-DOKU1',
            'customer_id' => 'CUST-JSA-1',
            'provider_org_id' => 'ORG-JSA-1',
            'service_offering_id' => 'OFF-1',
            'service_snapshot' => ['title' => 'Servis AC'],
            'recipient_snapshot' => ['name' => 'Budi'],
            'address_snapshot' => ['city_code' => 'JKT'],
            'complaint_text' => 'AC kurang dingin',
            'diagnosis_fee_idr' => 50000,
            'status' => 'EXECUTING',
            'phase' => 'WORK_FINISHED',
            'version' => 1,
        ]);

        $client = app(FinanceServiceClient::class);
        $diagResult = $client->createPaymentIntent(
            orderId: $order->id,
            obligationId: 'OBL-DIAG-1',
            purpose: 'DIAGNOSIS',
            amountIdr: 50000,
            customerId: 'CUST-JSA-1',
            attemptNo: 1,
            method: 'DOKU_CHECKOUT',
            source: 'mobile'
        );

        $this->assertSame('01FINPAYJSA1', $diagResult['payment_intent_id']);
        $this->assertSame('SRV-01JSAINVOICE000000000001', $diagResult['invoice_no']);
        $this->assertSame('https://checkout.doku.com/p/jsa-diag-1', $diagResult['payment_url']);
        $this->assertTrue($diagResult['is_real_payment']);

        $visit = ServiceVisit::forceCreate([
            'id' => 'VISIT-DOKU-1',
            'order_id' => $order->id,
            'worker_id' => 'WRK-1',
            'status' => 'DIAGNOSIS_SUBMITTED',
        ]);

        DiagnosisVersion::forceCreate([
            'id' => 'DIAG-V1',
            'order_id' => $order->id,
            'visit_id' => $visit->id,
            'worker_id' => 'WRK-1',
            'version_no' => 1,
            'findings' => 'Kotor',
            'recommended_actions' => 'Cuci AC',
            'work_subtotal_idr' => 150000,
            'provider_part_subtotal_idr' => 50000,
            'service_total_base_idr' => 200000,
            'status' => 'SUBMITTED',
        ]);

        $this->app->instance(FinanceServiceClientInterface::class, $client);
        $billing = app(ExecutionBillingService::class);
        $execObligation = $billing->generateExecutionBilling($order);

        $this->assertInstanceOf(ServicePaymentObligation::class, $execObligation);
        $this->assertSame('SERVICE_EXECUTION', $execObligation->purpose);
        $this->assertSame('01FINPAYJSA2', $execObligation->active_finance_payment_id);
        $this->assertSame('SRV-01JSAINVOICE000000000002', $execObligation->finance_obligation_ref);
        $attempt = $execObligation->attempts()->first();
        $this->assertNotNull($attempt);
        $this->assertSame('QRIS', $attempt->method);

        Http::assertSent(function (HttpClientRequest $req) {
            if (!str_ends_with($req->url(), '/payment-intents')) {
                return false;
            }
            $body = json_decode($req->body(), true);
            return ($body['method'] ?? null) === 'DOKU_CHECKOUT'
                && ($body['source'] ?? null) === 'mobile';
        });
    }

    public function test_finance_service_client_forwards_web_callback_url_on_create_and_switch(): void
    {
        Http::fake([
            'http://127.0.0.1:8006/internal/v1/finance/service-checkout-quotes' => Http::response([
                'success' => true,
                'data' => [
                    'checkout_group_id' => 'CHK-JSA-WEB-1-diagnosis',
                    'payload_hash' => str_repeat('w', 64),
                    'customer_total_idr' => 50000,
                    'customer_application_fee_idr' => 0,
                    'allocations' => [],
                    'policy_versions' => [],
                ],
            ], 201),
            'http://127.0.0.1:8006/internal/v1/finance/checkouts/CHK-JSA-WEB-1-diagnosis' => Http::response([
                'success' => true,
                'data' => [
                    'checkout_group_id' => 'CHK-JSA-WEB-1-diagnosis',
                    'checkout_payload_hash' => str_repeat('w', 64),
                ],
            ], 200),
            'http://127.0.0.1:8006/internal/v1/finance/checkouts/CHK-JSA-WEB-1-diagnosis/payment-intents' => Http::response([
                'success' => true,
                'data' => [
                    'payment_id' => '01FINPAYJSAWEB1',
                    'provider' => 'DOKU',
                    'provider_reference' => 'SRV-01JSAWEB000000000000001',
                    'method' => 'QRIS',
                    'channel_code' => 'QRIS',
                    'amount_idr' => 50390,
                    'base_amount_idr' => 50000,
                    'gateway_fee_idr' => 390,
                    'expires_at' => now()->addHours(6)->toIso8601String(),
                    'payment_url' => 'https://checkout.doku.com/p/jsa-web-1',
                    'checkout_url' => 'https://checkout.doku.com/p/jsa-web-1',
                    'is_real_payment' => true,
                ],
            ], 201),
        ]);

        $client = app(FinanceServiceClient::class);
        $client->createPaymentIntent(
            orderId: 'WEB-1',
            obligationId: 'OBL-WEB-1',
            purpose: 'DIAGNOSIS',
            amountIdr: 50000,
            customerId: 'CUST-WEB-1',
            attemptNo: 1,
            method: 'QRIS',
            source: 'web',
            callbackUrl: 'https://servio-app.web.app'
        );

        $client->switchCheckoutPaymentIntent(
            checkoutGroupId: 'CHK-JSA-WEB-1-diagnosis',
            method: 'VA_BCA',
            source: 'web',
            callbackUrl: 'https://servio-app.web.app'
        );

        Http::assertSent(function (HttpClientRequest $req): bool {
            if (!str_ends_with($req->url(), '/CHK-JSA-WEB-1-diagnosis/payment-intents')) {
                return false;
            }
            $body = json_decode($req->body(), true);
            return ($body['source'] ?? null) === 'web'
                && ($body['callback_url'] ?? null) === 'https://servio-app.web.app';
        });
    }
}

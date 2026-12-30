<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Finance\Payments\DokuCheckoutClient;
use App\Models\FinanceCheckout;
use App\Models\HeldOrderFund;
use App\Models\LedgerJournal;
use App\Models\OutboxEvent;
use App\Models\PaymentConfiguration;
use App\Models\PaymentEvent;
use App\Models\PaymentIntent;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class DokuCheckoutIntegrationTest extends TestCase
{
    private const TEST_CLIENT_ID = 'BRN-TEST-0001-123456';
    private const TEST_SECRET_KEY = 'SK-TEST-DOKU-SECRET-KEY-ONLY';

    protected function setUp(): void
    {
        parent::setUp();

        // Support isolated SQLite :memory: verification cleanly when local MySQL daemon is offline
        if (DB::getDriverName() === 'sqlite') {
            $hasTable = DB::selectOne("SELECT name FROM sqlite_master WHERE type='table' AND name='fin_payment_intents' OR name='payment_intents'");
            if (!$hasTable) {
                $migrator = app('migrator');
                if (!$migrator->repositoryExists()) {
                    $migrator->getRepository()->createRepository();
                }
                $files = collect($migrator->getMigrationFiles(database_path('migrations')))
                    ->reject(fn ($path, $name) => str_contains((string) $name, 'alter_step_up_proof_reference'))
                    ->all();
                $migrator->runPending($files);
            }
        }
    }

    private function enableDokuGateway(string $env = 'production'): void
    {
        Config::set('finance.payment_driver', 'doku');
        Config::set('finance.doku.env', $env);
        Config::set('finance.doku.client_id', self::TEST_CLIENT_ID);
        Config::set('finance.doku.secret_key', self::TEST_SECRET_KEY);
        Config::set('finance.doku.base_url', $env === 'sandbox' ? 'https://api-sandbox.doku.com' : 'https://api.doku.com');
        Config::set('finance.doku.webhook_path', '/api/v1/finance/webhooks/doku');
        Config::set('finance.doku.callback_web_url', 'https://servio-tubes.vercel.app');
        Config::set('finance.internal_service_key', 'servio_local_internal_service_key_2026');
        Config::set('finance.gateway_key', 'servio_local_gateway_key_2026');
        Config::set('services.internal.service_key', 'servio_local_internal_service_key_2026');
        Config::set('services.gateway.key', 'servio_local_gateway_key_2026');
        PaymentConfiguration::ensureDefaultsSeeded();
    }

    private function signWebhook(string $rawBody, string $target = '/api/v1/finance/webhooks/doku', ?string $secretOverride = null, ?string $clientIdOverride = null): array
    {
        $client = app(DokuCheckoutClient::class);
        $clientId = $clientIdOverride ?? self::TEST_CLIENT_ID;
        $secretKey = $secretOverride ?? self::TEST_SECRET_KEY;
        $requestId = 'req-doku-wh-' . uniqid();
        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $digest = $client->generateDigest($rawBody);
        $signature = $client->generateSignature(
            clientId: $clientId,
            requestId: $requestId,
            requestTimestamp: $timestamp,
            requestTarget: $target,
            secretKey: $secretKey,
            digest: $digest
        );

        return [
            'Client-Id' => $clientId,
            'Request-Id' => $requestId,
            'Request-Timestamp' => $timestamp,
            'Signature' => $signature,
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
        ];
    }

    private function createOrderQuote(string $checkoutGroupId = 'CHK-DOKU-001', string $orderId = 'ORD-DOKU-1', string $customerId = 'CUST-DOKU-01'): array
    {
        $this->createStandardActivePolicy();

        $res = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
            'Accept' => 'application/json',
        ])->postJson('/internal/v1/finance/checkout-quotes', [
            'checkout_group_id' => $checkoutGroupId,
            'customer_id' => $customerId,
            'currency' => 'IDR',
            'validated_by_order_service' => true,
            'order_quote_revision' => 1,
            'merchant_orders' => [
                [
                    'merchant_order_id' => $orderId,
                    'merchant_org_id' => 'ORG-DOKU-ALPHA',
                    'product_subtotal_idr' => 100000,
                    'shipping_customer_idr' => 10000,
                    'discount_idr' => 0,
                ],
            ],
        ]);

        $res->assertStatus(201);
        return $res->json('data');
    }

    public function test_doku_checkout_signature_creation_probe_and_callback_source_mobile(): void
    {
        $this->enableDokuGateway('production');
        $quote = $this->createOrderQuote('CHK-DOKU-PROD-01', 'MORD-DOKU-1', 'CUST-DOKU-01');

        Http::fake([
            'http://*/internal/v1/users/*' => Http::response([
                'data' => [
                    'full_name' => 'Ahmad Fauzi',
                    'email' => 'ahmad@servio.id',
                    'phone' => '081234567890',
                ],
            ], 200),
            'https://api.doku.com/checkout/v1/payment' => Http::response([
                'message' => ['SUCCESS'],
                'response' => [
                    'order' => [
                        'amount' => '113881',
                        'invoice_number' => 'SRV-01FAKEINVOICE00000000001',
                        'currency' => 'IDR',
                    ],
                    'payment' => [
                        'url' => 'https://checkout.doku.com/p/doku-live-session-abc',
                        'token_id' => 'tok-doku-live-abc',
                        'expired_date' => gmdate('YmdHis', time() + 21600),
                    ],
                ],
            ], 200),
            'https://api.doku.com/orders/v1/status/SRV-HEALTH-PROBE-NONEXISTENT' => Http::response([
                'error' => ['message' => ['Order not found']],
            ], 404),
        ]);

        // 1. Create DOKU Checkout intent (mobile source)
        $intentRes = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
            'Accept' => 'application/json',
        ])->postJson('/internal/v1/finance/checkouts/CHK-DOKU-PROD-01/payment-intents', [
            'method' => 'QRIS',
            'quote_payload_hash' => $quote['payload_hash'],
            'order_quote_revision' => 1,
            'source' => 'mobile',
        ]);

        $intentRes->assertStatus(201);
        $data = $intentRes->json('data');
        $this->assertSame('DOKU', $data['provider']);
        $this->assertTrue($data['is_real_payment']);
        $this->assertSame('https://checkout.doku.com/p/doku-live-session-abc', $data['payment_url']);
        $this->assertSame('DOKU_CHECKOUT', $data['payment_instruction']['type']);
        $this->assertStringContainsString('source=mobile', $data['payment_instruction']['callback_url']);

        // Assert exact outbound DOKU Checkout request signed with HMAC-SHA256 & Digest
        Http::assertSent(function (HttpClientRequest $req) {
            if ($req->url() !== 'https://api.doku.com/checkout/v1/payment') {
                return false;
            }
            $clientId = $req->header('Client-Id')[0] ?? '';
            $sig = $req->header('Signature')[0] ?? '';
            $timestamp = $req->header('Request-Timestamp')[0] ?? '';
            $decoded = json_decode($req->body(), true);

            return $clientId === self::TEST_CLIENT_ID
                && str_starts_with($sig, 'HMACSHA256=')
                && str_ends_with($timestamp, 'Z')
                && strlen((string) ($decoded['order']['invoice_number'] ?? '')) <= 30
                && !array_key_exists('payment_method_types', (array) ($decoded['payment'] ?? []));
        });

        // 2. Test gateway config endpoint masks secret and probes GET without Digest
        $adminHeaders = $this->gatewayHeaders([
            'X-Actor-User-Id' => 'OPS-USER-01',
            'X-Actor-Role' => 'ADMIN_OPERATIONS',
            'X-Actor-Role-Assignment-Id' => 'ra-ops-1',
            'X-Actor-Authz-Version' => 1,
            'X-Actor-Permissions' => 'finance.policy.read,finance.ops.read',
        ]);
        $probeRes = $this->withHeaders($adminHeaders)
            ->postJson('/api/v1/finance/ops/payment-configuration/test-connection');
        $probeRes->assertStatus(200)->assertJsonPath('data.connected', true);

        $cfgRes = $this->withHeaders($adminHeaders)
            ->getJson('/api/v1/finance/payment-configuration');
        $cfgRes->assertStatus(200)->assertJsonPath('meta.gateway_status.driver', 'doku');
        $this->assertStringNotContainsString(self::TEST_SECRET_KEY, (string) $cfgRes->getContent());
    }

    public function test_doku_webhook_settlement_idempotency_invalid_signature_and_amount_mismatch(): void
    {
        $this->enableDokuGateway('production');
        $quote = $this->createOrderQuote('CHK-DOKU-WH-01', 'MORD-WH-1', 'CUST-WH-01');

        Http::fake([
            'http://*/internal/v1/*' => Http::response(['data' => []], 200),
            'https://api.doku.com/checkout/v1/payment' => Http::response([
                'response' => [
                    'payment' => [
                        'url' => 'https://checkout.doku.com/p/doku-wh-session',
                        'token_id' => 'tok-wh-01',
                        'expired_date' => gmdate('YmdHis', time() + 21600),
                    ],
                ],
            ], 200),
        ]);

        $intentRes = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
            'Accept' => 'application/json',
        ])->postJson('/internal/v1/finance/checkouts/CHK-DOKU-WH-01/payment-intents', [
            'method' => 'VA_BCA',
            'quote_payload_hash' => $quote['payload_hash'],
        ]);
        $intentRes->assertStatus(201);

        $intent = PaymentIntent::findOrFail($intentRes->json('data.payment_id'));
        $invoiceNumber = (string) $intent->provider_reference;
        $amountIdr = (int) $intent->amount_idr;

        // 1. Invalid signature -> 403 rejected, remains PENDING
        $badPayload = json_encode([
            'order' => ['invoice_number' => $invoiceNumber, 'amount' => $amountIdr],
            'transaction' => ['status' => 'SUCCESS', 'original_request_id' => 'tx-bad'],
        ], JSON_UNESCAPED_SLASHES);
        $badHeaders = $this->signWebhook($badPayload, '/api/v1/finance/webhooks/doku', 'WRONG-SECRET-KEY');

        $badRes = $this->call('POST', '/api/v1/finance/webhooks/doku', [], [], [], $this->transformHeadersToServerVars($badHeaders), $badPayload);
        $badRes->assertStatus(403);
        $this->assertSame('PENDING', $intent->fresh()->status);

        // 2. Amount mismatch -> 422 rejected, remains PENDING
        $mismatchPayload = json_encode([
            'order' => ['invoice_number' => $invoiceNumber, 'amount' => 1000],
            'transaction' => ['status' => 'SUCCESS', 'original_request_id' => 'tx-mismatch'],
        ], JSON_UNESCAPED_SLASHES);
        $mismatchHeaders = $this->signWebhook($mismatchPayload);

        $mismatchRes = $this->call('POST', '/api/v1/finance/webhooks/doku', [], [], [], $this->transformHeadersToServerVars($mismatchHeaders), $mismatchPayload);
        $mismatchRes->assertStatus(422);
        $this->assertSame('PENDING', $intent->fresh()->status);

        // 3. Valid SUCCESS webhook (via direct EthioDeploy path /finance-service/api/v1/finance/webhooks/doku signature!) -> settles atomically
        $goodPayload = json_encode([
            'order' => ['invoice_number' => $invoiceNumber, 'amount' => $amountIdr, 'status' => 'ORDER_COMPLETED'],
            'transaction' => ['status' => 'SUCCESS', 'original_request_id' => 'tx-valid-999'],
        ], JSON_UNESCAPED_SLASHES);
        $goodHeaders = $this->signWebhook($goodPayload, '/finance-service/api/v1/finance/webhooks/doku');

        $goodRes = $this->call('POST', '/api/v1/finance/webhooks/doku', [], [], [], $this->transformHeadersToServerVars($goodHeaders), $goodPayload);
        $goodRes->assertStatus(200)->assertJsonPath('data.status', 'PAID');

        $this->assertSame('PAID', $intent->fresh()->status);
        $this->assertSame(1, HeldOrderFund::where('payment_allocation_id', $intent->checkout->paymentAllocations()->first()->id)->count());
        $this->assertSame(1, LedgerJournal::where('source_id', $intent->id)->count());
        $this->assertSame(1, OutboxEvent::where('event_type', 'finance.payment.confirmed.v1')->where('aggregate_id', $intent->id)->count());

        // 4. Duplicate SUCCESS webhook replay -> strictly idempotent, no duplicate journal/fund
        $replayRes = $this->call('POST', '/api/v1/finance/webhooks/doku', [], [], [], $this->transformHeadersToServerVars($goodHeaders), $goodPayload);
        $replayRes->assertStatus(200)->assertJsonPath('data.status', 'PAID');
        $this->assertSame(1, LedgerJournal::where('source_id', $intent->id)->count());
        $this->assertSame(1, OutboxEvent::where('event_type', 'finance.payment.confirmed.v1')->where('aggregate_id', $intent->id)->count());
    }

    public function test_doku_sync_status_and_multi_stage_service_order_separation_plus_failed_expired_flows(): void
    {
        $this->enableDokuGateway('production');
        $this->createStandardActivePolicy();

        // Stage 1: Service Diagnosis Fee quote & intent
        $diagQuoteRes = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/service-checkout-quotes', [
            'checkout_group_id' => 'CHK-JSA-SO100-diagnosis',
            'customer_id' => 'CUST-SVC-01',
            'provider_org_id' => 'ORG-SVC-01',
            'merchant_order_id' => 'SO100-diagnosis',
            'purpose' => 'DIAGNOSIS',
            'labor_subtotal_idr' => 50000,
            'provider_part_subtotal_idr' => 0,
            'currency' => 'IDR',
        ]);
        $diagQuoteRes->assertStatus(201);

        // Stage 2: Service Execution Fee quote & intent
        $execQuoteRes = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/service-checkout-quotes', [
            'checkout_group_id' => 'CHK-JSA-SO100-service_execution',
            'customer_id' => 'CUST-SVC-01',
            'provider_org_id' => 'ORG-SVC-01',
            'merchant_order_id' => 'SO100-service_execution',
            'purpose' => 'SERVICE_EXECUTION',
            'labor_subtotal_idr' => 150000,
            'provider_part_subtotal_idr' => 50000,
            'currency' => 'IDR',
        ]);
        $execQuoteRes->assertStatus(201);

        Http::fake([
            'http://*/internal/v1/*' => Http::response(['data' => []], 200),
            'https://api.doku.com/checkout/v1/payment' => Http::sequence()
                ->push([
                    'response' => ['payment' => ['url' => 'https://checkout.doku.com/p/diag-session', 'token_id' => 'tdiag']],
                ], 200)
                ->push([
                    'response' => ['payment' => ['url' => 'https://checkout.doku.com/p/exec-session', 'token_id' => 'texec']],
                ], 200),
            'https://api.doku.com/orders/v1/status/*' => Http::sequence()
                ->push([
                    'order' => ['invoice_number' => 'SRV-DIAG', 'amount' => 50000, 'status' => 'ORDER_COMPLETED'],
                    'transaction' => ['status' => 'SUCCESS', 'original_request_id' => 'sync-diag-ok'],
                ], 200)
                ->push([
                    'order' => ['invoice_number' => 'SRV-EXEC', 'amount' => 200000, 'status' => 'ORDER_EXPIRED'],
                    'transaction' => ['status' => 'EXPIRED', 'original_request_id' => 'sync-exec-exp'],
                ], 200),
        ]);

        $diagIntentRes = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/checkouts/CHK-JSA-SO100-diagnosis/payment-intents', [
            'method' => 'DOKU_CHECKOUT',
            'quote_payload_hash' => $diagQuoteRes->json('data.payload_hash'),
        ]);
        $diagIntentRes->assertStatus(201);

        $execIntentRes = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/checkouts/CHK-JSA-SO100-service_execution/payment-intents', [
            'method' => 'DOKU_CHECKOUT',
            'quote_payload_hash' => $execQuoteRes->json('data.payload_hash'),
        ]);
        $execIntentRes->assertStatus(201);

        $diagId = $diagIntentRes->json('data.payment_id');
        $execId = $execIntentRes->json('data.payment_id');
        $this->assertNotSame(
            $diagIntentRes->json('data.provider_reference'),
            $execIntentRes->json('data.provider_reference')
        );

        // Sync diagnosis payment -> PAID (must NOT mark execution paid!)
        $syncDiag = $this->withHeaders($this->customerHeaders('CUST-SVC-01'))
            ->postJson("/api/v1/finance/payments/{$diagId}/sync-status");
        $syncDiag->assertStatus(200)->assertJsonPath('data.status', 'PAID');
        $this->assertSame('PENDING', PaymentIntent::findOrFail($execId)->status);

        // Sync execution payment -> EXPIRED
        $syncExec = $this->withHeaders($this->customerHeaders('CUST-SVC-01'))
            ->postJson("/api/v1/finance/payments/{$execId}/sync-status");
        $syncExec->assertStatus(200)->assertJsonPath('data.status', 'EXPIRED');
        $this->assertSame('EXPIRED', PaymentIntent::findOrFail($execId)->status);
    }

    public function test_doku_webhook_failed_and_pending_states_plus_retry_new_invoice(): void
    {
        $this->enableDokuGateway('production');
        $quote = $this->createOrderQuote('CHK-DOKU-FAIL-01', 'MORD-FAIL-1', 'CUST-FAIL-01');

        Http::fake([
            'http://*/internal/v1/*' => Http::response(['data' => []], 200),
            'https://api.doku.com/checkout/v1/payment' => Http::sequence()
                ->push([
                    'response' => ['payment' => ['url' => 'https://checkout.doku.com/p/fail-first', 'token_id' => 'tf1']],
                ], 200)
                ->push([
                    'response' => ['payment' => ['url' => 'https://checkout.doku.com/p/fail-retry', 'token_id' => 'tf2']],
                ], 200),
        ]);

        // 1. Create initial intent
        $res1 = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/checkouts/CHK-DOKU-FAIL-01/payment-intents', [
            'method' => 'VA_BNI',
            'quote_payload_hash' => $quote['payload_hash'],
        ]);
        $res1->assertStatus(201);
        $intent1 = PaymentIntent::findOrFail($res1->json('data.payment_id'));

        // 2. Intermediate PENDING webhook -> recorded cleanly without settling
        $pendingPayload = json_encode([
            'order' => ['invoice_number' => $intent1->provider_reference, 'amount' => $intent1->amount_idr, 'status' => 'ORDER_GENERATED'],
            'transaction' => ['status' => 'PENDING', 'original_request_id' => 'tx-pending-01'],
        ], JSON_UNESCAPED_SLASHES);
        $pendingRes = $this->call('POST', '/api/v1/finance/webhooks/doku', [], [], [], $this->transformHeadersToServerVars($this->signWebhook($pendingPayload)), $pendingPayload);
        $pendingRes->assertStatus(200)->assertJsonPath('data.processed', false)->assertJsonPath('data.status', 'PENDING');
        $this->assertSame('PENDING', $intent1->fresh()->status);

        // 3. FAILED webhook -> marks intent FAILED and checkout FAILED
        $failPayload = json_encode([
            'order' => ['invoice_number' => $intent1->provider_reference, 'amount' => $intent1->amount_idr],
            'transaction' => ['status' => 'FAILED', 'original_request_id' => 'tx-fail-01'],
        ], JSON_UNESCAPED_SLASHES);
        $failRes = $this->call('POST', '/api/v1/finance/webhooks/doku', [], [], [], $this->transformHeadersToServerVars($this->signWebhook($failPayload)), $failPayload);
        $failRes->assertStatus(200)->assertJsonPath('data.processed', true)->assertJsonPath('data.status', 'FAILED');
        $this->assertSame('FAILED', $intent1->fresh()->status);

        // 4. Customer retries / switches method -> issues new unique DOKU Checkout invoice before 6h deadline
        $res2 = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/checkouts/CHK-DOKU-FAIL-01/payment-intents', [
            'method' => 'QRIS',
            'quote_payload_hash' => $quote['payload_hash'],
        ]);
        $res2->assertStatus(201);
        $this->assertSame('https://checkout.doku.com/p/fail-retry', $res2->json('data.payment_url'));
        $this->assertNotSame($intent1->provider_reference, $res2->json('data.provider_reference'));
        $this->assertSame('PAYMENT_PENDING', FinanceCheckout::where('checkout_group_id', 'CHK-DOKU-FAIL-01')->first()->status);
    }

    public function test_doku_callback_url_whitelists_firebase_web_origins_and_rejects_untrusted_domains(): void
    {
        $this->enableDokuGateway('production');
        $quote = $this->createOrderQuote('CHK-DOKU-FB-01', 'MORD-FB-1', 'CUST-FB-01');
        $quote2 = $this->createOrderQuote('CHK-DOKU-EVIL-01', 'MORD-EVIL-1', 'CUST-EVIL-01');

        Http::fake([
            'https://api.doku.com/checkout/v1/payment' => Http::response([
                'response' => ['payment' => ['url' => 'https://checkout.doku.com/p/fb-test', 'token_id' => 'tfb']],
            ], 200),
        ]);

        $fbRes = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/checkouts/CHK-DOKU-FB-01/payment-intents', [
            'method' => 'QRIS',
            'quote_payload_hash' => $quote['payload_hash'],
            'source' => 'web',
            'callback_url' => 'https://servio-app.web.app',
        ]);
        $fbRes->assertStatus(201);

        Http::assertSent(function (HttpClientRequest $req): bool {
            if ($req->url() !== 'https://api.doku.com/checkout/v1/payment') {
                return false;
            }
            $data = $req->data();
            $cb = (string) ($data['order']['callback_url'] ?? '');
            return str_starts_with($cb, 'https://servio-app.web.app/payments/doku-return?')
                && str_contains($cb, 'checkout_group_id=CHK-DOKU-FB-01')
                && str_contains($cb, 'source=web');
        });

        $evilRes = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/checkouts/CHK-DOKU-EVIL-01/payment-intents', [
            'method' => 'QRIS',
            'quote_payload_hash' => $quote2['payload_hash'],
            'source' => 'web',
            'callback_url' => 'https://evil-phishing.example.com',
        ]);
        $evilRes->assertStatus(201);

        Http::assertSent(function (HttpClientRequest $req): bool {
            if ($req->url() !== 'https://api.doku.com/checkout/v1/payment') {
                return false;
            }
            $data = $req->data();
            $cb = (string) ($data['order']['callback_url'] ?? '');
            return str_contains($cb, 'checkout_group_id=CHK-DOKU-EVIL-01')
                && str_starts_with($cb, 'https://servio-tubes.vercel.app/payments/doku-return?');
        });
    }

    public function test_doku_base_url_normalization_error_parsing_and_active_intent_preservation(): void
    {
        $this->enableDokuGateway('production');
        Config::set('finance.doku.base_url', 'https://api.doku.com/checkout/v1/payment');
        $client = app(DokuCheckoutClient::class);
        $this->assertSame('https://api.doku.com', $client->getBaseUrl());

        $quote = $this->createOrderQuote('CHK-DOKU-KEEP-01', 'MORD-KEEP-1', 'CUST-KEEP-01');

        Http::fake([
            'http://*/internal/v1/*' => Http::response(['data' => []], 200),
            'https://api.doku.com/checkout/v1/payment' => Http::sequence()
                ->push([
                    'response' => ['payment' => ['url' => 'https://checkout.doku.com/p/keep-first', 'token_id' => 'tk1']],
                ], 200)
                ->push([
                    'message' => 'Invalid parameter order.callback_url',
                ], 400),
        ]);

        // First intent succeeds
        $res1 = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/checkouts/CHK-DOKU-KEEP-01/payment-intents', [
            'method' => 'DOKU_CHECKOUT',
            'quote_payload_hash' => $quote['payload_hash'],
        ]);
        $res1->assertStatus(201);
        $firstId = (string) $res1->json('data.payment_id');

        // Refresh fails with DOKU HTTP 400 -> Finance returns 502 with full message (not single char 'I')
        // and preserves the previously active PENDING intent
        $res2 = $this->withHeaders([
            'X-Internal-Service-Key' => 'servio_local_internal_service_key_2026',
        ])->postJson('/internal/v1/finance/checkouts/CHK-DOKU-KEEP-01/payment-intents', [
            'method' => 'DOKU_CHECKOUT',
            'quote_payload_hash' => $quote['payload_hash'],
            'force_refresh' => true,
        ]);
        $res2->assertStatus(502);
        $this->assertStringContainsString('Invalid parameter order.callback_url', (string) $res2->json('error.message'));
        $firstIntent = PaymentIntent::findOrFail($firstId);
        $this->assertSame('PENDING', $firstIntent->status);
        $this->assertTrue((bool) $firstIntent->is_active);
    }
}

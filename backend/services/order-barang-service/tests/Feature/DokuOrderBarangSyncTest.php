<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Infrastructure\Finance\FinanceCheckoutClient;
use Exception;
use Illuminate\Foundation\Testing\TestCase as LaravelTestCase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;

class DokuOrderBarangSyncTest extends LaravelTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Config::set('order.services.finance.base_url', 'http://127.0.0.1:8006');
        Config::set('order.services.finance.internal_key', 'servio_local_internal_service_key_2026');
    }

    public function test_finance_checkout_client_forwards_doku_method_mobile_source_and_payment_url(): void
    {
        Http::fake([
            'http://127.0.0.1:8006/internal/v1/finance/checkouts/CHK-BRG-1/payment-intents' => Http::response([
                'success' => true,
                'data' => [
                    'payment_id' => '01FINPAYBRG1',
                    'provider' => 'DOKU',
                    'provider_reference' => 'SRV-01BRGINVOICE000000000001',
                    'method' => 'VA',
                    'channel_code' => 'VA_BCA',
                    'amount_idr' => 114440,
                    'base_amount_idr' => 110000,
                    'gateway_fee_idr' => 4440,
                    'expires_at' => now()->addHours(6)->toIso8601String(),
                    'payment_url' => 'https://checkout.doku.com/p/brg-va-1',
                    'is_real_payment' => true,
                    'payment_instruction' => [
                        'type' => 'DOKU_CHECKOUT',
                        'payment_url' => 'https://checkout.doku.com/p/brg-va-1',
                    ],
                ],
            ], 201),
        ]);

        $client = app(FinanceCheckoutClient::class);
        $data = $client->createPaymentIntent(
            checkoutGroupId: 'CHK-BRG-1',
            method: 'VA_BCA',
            quotePayloadHash: str_repeat('b', 64),
            orderQuoteRevision: 1,
            forceRefresh: true,
            source: 'mobile'
        );

        $this->assertSame('01FINPAYBRG1', $data['payment_id']);
        $this->assertSame('https://checkout.doku.com/p/brg-va-1', $data['payment_url']);
        $this->assertSame('SRV-01BRGINVOICE000000000001', $data['provider_reference']);

        Http::assertSent(function (HttpClientRequest $req) {
            $body = json_decode($req->body(), true);
            return ($body['method'] ?? null) === 'VA_BCA'
                && ($body['source'] ?? null) === 'mobile'
                && ($body['force_refresh'] ?? false) === true;
        });
    }

    public function test_finance_checkout_client_forwards_web_source_and_callback_url(): void
    {
        Http::fake([
            'http://127.0.0.1:8006/internal/v1/finance/checkouts/CHK-BRG-WEB-1/payment-intents' => Http::response([
                'success' => true,
                'data' => [
                    'payment_id' => '01FINPAYBRGWEB1',
                    'provider' => 'DOKU',
                    'provider_reference' => 'SRV-01BRGWEBINVOICE000000001',
                    'method' => 'QRIS',
                    'channel_code' => 'QRIS',
                    'amount_idr' => 110860,
                    'base_amount_idr' => 110000,
                    'gateway_fee_idr' => 860,
                    'expires_at' => now()->addHours(6)->toIso8601String(),
                    'payment_url' => 'https://checkout.doku.com/p/brg-web-1',
                    'is_real_payment' => true,
                ],
            ], 201),
        ]);

        $client = app(FinanceCheckoutClient::class);
        $data = $client->createPaymentIntent(
            checkoutGroupId: 'CHK-BRG-WEB-1',
            method: 'QRIS',
            quotePayloadHash: str_repeat('c', 64),
            orderQuoteRevision: 1,
            forceRefresh: false,
            source: 'web',
            callbackUrl: 'https://servio-app.web.app'
        );

        $this->assertSame('01FINPAYBRGWEB1', $data['payment_id']);

        Http::assertSent(function (HttpClientRequest $req) {
            $body = json_decode($req->body(), true);
            return ($body['method'] ?? null) === 'QRIS'
                && ($body['source'] ?? null) === 'web'
                && ($body['callback_url'] ?? null) === 'https://servio-app.web.app';
        });
    }

    public function test_finance_checkout_client_maps_non_json_502_and_connection_timeout_cleanly(): void
    {
        Http::fake([
            'http://127.0.0.1:8006/internal/v1/finance/checkouts/CHK-HTML-502/payment-intents' => Http::response(
                '<html><body><h1>502 Bad Gateway</h1></body></html>',
                502,
                ['Content-Type' => 'text/html']
            ),
            'http://127.0.0.1:8006/internal/v1/finance/checkouts/CHK-TIMEOUT/payment-intents' => fn () => throw new ConnectionException('cURL error 28: Operation timed out'),
        ]);

        $client = app(FinanceCheckoutClient::class);

        try {
            $client->createPaymentIntent(
                checkoutGroupId: 'CHK-HTML-502',
                method: 'QRIS',
                quotePayloadHash: str_repeat('d', 64),
            );
            $this->fail('Expected Exception on HTML 502');
        } catch (Exception $e) {
            $this->assertSame(502, $e->getCode());
            $this->assertStringContainsString('FINANCE_PAYMENT_INTENT_FAILED', $e->getMessage());
        }

        try {
            $client->createPaymentIntent(
                checkoutGroupId: 'CHK-TIMEOUT',
                method: 'QRIS',
                quotePayloadHash: str_repeat('e', 64),
            );
            $this->fail('Expected Exception on ConnectionException');
        } catch (Exception $e) {
            $this->assertSame(504, $e->getCode());
            $this->assertStringContainsString('melewati batas waktu', $e->getMessage());
        }
    }
}


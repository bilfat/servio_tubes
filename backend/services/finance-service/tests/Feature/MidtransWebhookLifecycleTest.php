<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\LedgerLine;
use App\Models\OutboxEvent;
use App\Models\PaymentIntent;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MidtransWebhookLifecycleTest extends TestCase
{
    public function test_signed_webhook_lifecycle_and_replay_guards(): void
    {
        $key = 'SB-Mid-server-TEST-DUMMY-ONLY';
        Config::set('finance.payment_driver', 'midtrans');
        Config::set('finance.midtrans.env', 'sandbox');
        Config::set('finance.midtrans.server_key', $key);
        Config::set('finance.midtrans.base_url', 'https://api.sandbox.midtrans.com');
        Http::fake(function ($request) {
            if (str_ends_with($request->url(), '/v2/charge')) {
                return Http::response([
                    'status_code' => '201', 'transaction_id' => 'tx-'.uniqid(),
                    'transaction_status' => 'pending', 'payment_type' => 'bank_transfer',
                    'va_numbers' => [['bank' => 'bca', 'va_number' => '1234567890']],
                    'expiry_time' => now()->addHours(6)->format('Y-m-d H:i:s'),
                ], 200);
            }
            return Http::response(['success' => true, 'data' => ['email' => 'test@example.com']], 200);
        });

        foreach (['settlement' => 'PAID', 'deny' => 'FAILED', 'cancel' => 'FAILED', 'expire' => 'EXPIRED'] as $status => $expected) {
            $group = 'CHK-WEBHOOK-'.$status;
            $this->createStandardActivePolicy();
            $quote = $this->withHeaders($this->internalHeaders())
                ->postJson('/internal/v1/finance/checkout-quotes', [
                    'checkout_group_id' => $group, 'customer_id' => 'CUST-WEBHOOK',
                    'currency' => 'IDR', 'validated_by_order_service' => true, 'order_quote_revision' => 1,
                    'merchant_orders' => [[
                        'merchant_order_id' => 'MORD-WEBHOOK-'.$status, 'merchant_org_id' => 'ORG-WEBHOOK',
                        'product_subtotal_idr' => 100000, 'shipping_customer_idr' => 10000, 'discount_idr' => 0,
                    ]],
                ])->assertStatus(201)->json('data');
            $issued = $this->withHeaders($this->internalHeaders())
                ->postJson("/internal/v1/finance/checkouts/{$group}/payment-intents", [
                    'method' => 'VA_BCA', 'quote_payload_hash' => $quote['payload_hash'],
                ])->assertStatus(201);
            $intent = PaymentIntent::findOrFail($issued->json('data.payment_id'));
            $gross = number_format((int) $intent->amount_idr, 2, '.', '');
            $payload = [
                'order_id' => $intent->provider_reference, 'status_code' => '200',
                'gross_amount' => $gross, 'transaction_id' => 'tx-'.$status,
                'transaction_status' => 'pending',
            ];
            $payload['signature_key'] = hash('sha512', $payload['order_id'].'200'.$gross.$key);
            $this->postJson('/api/v1/finance/webhooks/midtrans', array_merge($payload, ['signature_key' => 'invalid']))
                ->assertStatus(403);
            $this->postJson('/api/v1/finance/webhooks/midtrans', $payload)->assertStatus(200);
            $this->assertSame('PENDING', $intent->fresh()->status);
            if ($status === 'settlement') {
                $wrongGross = number_format((int) $intent->amount_idr + 1, 2, '.', '');
                $wrong = array_merge($payload, ['transaction_status' => 'settlement', 'gross_amount' => $wrongGross,
                    'signature_key' => hash('sha512', $payload['order_id'].'200'.$wrongGross.$key)]);
                $this->postJson('/api/v1/finance/webhooks/midtrans', $wrong)->assertStatus(422);
                $capture = array_merge($payload, ['transaction_status' => 'capture', 'fraud_status' => 'accept']);
                $this->postJson('/api/v1/finance/webhooks/midtrans', $capture)->assertStatus(200);
            }
            $payload['transaction_status'] = $status;
            $this->postJson('/api/v1/finance/webhooks/midtrans', $payload)->assertStatus(200);
            $this->assertSame($expected, $intent->fresh()->status);
            $confirmed = OutboxEvent::where('aggregate_id', $intent->id)
                ->where('event_type', 'finance.payment.confirmed.v1')->count();
            $ledgerCount = LedgerLine::count();
            $this->postJson('/api/v1/finance/webhooks/midtrans', $payload)->assertStatus(200);
            $this->assertSame($ledgerCount, LedgerLine::count());
            $this->assertSame($expected, $intent->fresh()->status);
            $this->assertSame($confirmed, OutboxEvent::where('aggregate_id', $intent->id)
                ->where('event_type', 'finance.payment.confirmed.v1')->count());
            if ($status === 'settlement') {
                $this->assertSame(1, $confirmed);
                $this->postJson('/api/v1/finance/webhooks/midtrans',
                    array_merge($payload, ['transaction_status' => 'expire']))->assertStatus(200);
                $this->assertSame('PAID', $intent->fresh()->status);
            }
        }
    }
}

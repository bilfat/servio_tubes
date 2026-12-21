<?php
declare(strict_types=1);

use App\Domain\Finance\Policies\FeePolicyService;
use App\Models\FeePolicyGroup;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

// This file is invoked only by the guarded E2E runner.
if (!isset($schema, $service, $command) || $service !== 'finance-service'
    || $command !== 'sandbox-smoke' || !preg_match('/^servio_e2e_20261218_[a-f0-9]{8}$/D', $schema)
    || config('database.connections.mysql.database') !== $schema
    || config('finance.payment_driver') !== 'midtrans'
    || config('finance.midtrans.env') !== 'sandbox'
    || config('finance.midtrans.base_url') !== 'https://api.sandbox.midtrans.com'
    || config('finance.mock_payment_enabled')
    || !str_starts_with((string) config('finance.midtrans.server_key'), 'SB-Mid-server-')) {
    throw new RuntimeException('Sandbox safety check failed.');
}

$policies = app(FeePolicyService::class);
$fixtures = [
    'product' => [
        ['policy_code' => 'CUSTOMER_PRODUCT_APP_FEE', 'scope' => 'PRODUCT', 'payer_type' => 'CUSTOMER',
            'fee_type' => 'FIXED', 'fixed_amount_idr' => 3000, 'charge_scope' => 'CHECKOUT',
            'calculation_base' => 'CHECKOUT_ELIGIBLE_SUBTOTAL'],
        ['policy_code' => 'MERCHANT_PRODUCT_COMMISSION', 'scope' => 'PRODUCT', 'payer_type' => 'MERCHANT',
            'fee_type' => 'PERCENTAGE', 'percentage_rate' => '5.000000', 'charge_scope' => 'MERCHANT_ORDER',
            'calculation_base' => 'MERCHANT_PRODUCT_SUBTOTAL'],
    ],
    'service' => [
        ['policy_code' => 'CUSTOMER_SERVICE_APP_FEE', 'scope' => 'SERVICE', 'payer_type' => 'CUSTOMER',
            'fee_type' => 'FIXED', 'fixed_amount_idr' => 5000, 'charge_scope' => 'CHECKOUT',
            'calculation_base' => 'CHECKOUT_ELIGIBLE_SUBTOTAL'],
        ['policy_code' => 'PROVIDER_SERVICE_COMMISSION', 'scope' => 'SERVICE', 'payer_type' => 'PROVIDER',
            'fee_type' => 'FIXED', 'fixed_amount_idr' => 10000, 'charge_scope' => 'ORDER',
            'calculation_base' => 'TOTAL_COMMISSIONABLE_SALES'],
    ],
];
foreach ($fixtures as $type => $targets) {
    $slug = 'servio-e2e-'.$type;
    if (FeePolicyGroup::where('slug', $slug)->exists()) {
        continue;
    }
    $result = $policies->createPolicy([
        'name' => 'E2E '.$type, 'slug' => $slug, 'description' => 'Isolated sandbox fixture',
        'change_reason' => 'E2E fixture', 'targets' => $targets,
    ], 'E2E-CEO');
    $policies->publishVersion($result['version_id'], null, 'E2E fixture', 'E2E-CEO');
}

$login = Http::timeout(20)->acceptJson()->post('http://127.0.0.1:8001/api/v1/auth/login', [
    'email' => 'customer@servio.id', 'password' => '12345678',
]);
if (!$login->successful() || !$login->json('data.id')) {
    throw new RuntimeException('E2E customer login failed: HTTP '.$login->status());
}
$customer = $login->json('data.id');
$headers = ['X-Internal-Service-Key' => (string) config('finance.internal_service_key')];
$run = strtoupper((string) Str::ulid());
foreach (['product', 'service'] as $type) {
    $group = 'E2E-'.$type.'-'.$run;
    $order = 'E2E-ORDER-'.$type.'-'.$run;
    $payload = $type === 'product'
        ? ['checkout_group_id' => $group, 'customer_id' => $customer, 'currency' => 'IDR',
            'validated_by_order_service' => true, 'order_quote_revision' => 1,
            'merchant_orders' => [['merchant_order_id' => $order, 'merchant_org_id' => 'E2E-MERCHANT',
                'product_subtotal_idr' => 100000, 'shipping_customer_idr' => 10000, 'discount_idr' => 0]]]
        : ['checkout_group_id' => $group, 'customer_id' => $customer, 'provider_org_id' => 'E2E-PROVIDER',
            'merchant_order_id' => $order, 'purpose' => 'SERVICE_EXECUTION',
            'labor_subtotal_idr' => 100000, 'provider_part_subtotal_idr' => 10000, 'currency' => 'IDR'];
    $endpoint = $type === 'product' ? 'checkout-quotes' : 'service-checkout-quotes';
    $quote = Http::timeout(30)->acceptJson()->withHeaders($headers)
        ->post('http://127.0.0.1:8006/internal/v1/finance/'.$endpoint, $payload);
    if (!$quote->successful() || !$quote->json('data.payload_hash')) {
        throw new RuntimeException($type.' quote failed: HTTP '.$quote->status());
    }
    $intent = Http::timeout(45)->acceptJson()->withHeaders($headers)
        ->post('http://127.0.0.1:8006/internal/v1/finance/checkouts/'.$group.'/payment-intents', [
            'method' => 'QRIS', 'quote_payload_hash' => $quote->json('data.payload_hash'),
        ]);
    if (!$intent->successful() || $intent->json('data.is_real_payment') !== true) {
        throw new RuntimeException($type.' sandbox charge failed: HTTP '.$intent->status());
    }
    echo json_encode(['type' => $type, 'quote' => $quote->status(), 'charge' => $intent->status(),
        'status' => $intent->json('data.status'), 'real_sandbox' => true,
        'payment_id' => $intent->json('data.payment_id')], JSON_UNESCAPED_SLASHES)."\n";
}

<?php
declare(strict_types=1);

namespace Database\Seeders;

use App\Domain\Finance\Policies\FeePolicyService;
use App\Models\FeePolicyGroup;
use Illuminate\Database\Seeder;

class LocalSandboxFeePolicySeeder extends Seeder
{
    public function run(): void
    {
        if (!app()->environment('local')
            || config('finance.payment_driver') !== 'midtrans'
            || config('finance.midtrans.env') !== 'sandbox'
            || config('finance.mock_payment_enabled')) {
            throw new \RuntimeException('Local Midtrans Sandbox configuration required.');
        }
        // Preserve any existing active policies selected by the CEO.
        if (\App\Models\FeePolicyVersion::where('status', 'ACTIVE')->exists()) {
            return;
        }
        $targets = [
            ['policy_code' => 'CUSTOMER_PRODUCT_APP_FEE', 'scope' => 'PRODUCT', 'payer_type' => 'CUSTOMER',
                'fee_type' => 'FIXED', 'fixed_amount_idr' => 0, 'charge_scope' => 'CHECKOUT',
                'calculation_base' => 'CHECKOUT_ELIGIBLE_SUBTOTAL'],
            ['policy_code' => 'MERCHANT_PRODUCT_COMMISSION', 'scope' => 'PRODUCT', 'payer_type' => 'MERCHANT',
                'fee_type' => 'FIXED', 'fixed_amount_idr' => 0, 'charge_scope' => 'MERCHANT_ORDER',
                'calculation_base' => 'MERCHANT_PRODUCT_SUBTOTAL'],
            ['policy_code' => 'CUSTOMER_SERVICE_APP_FEE', 'scope' => 'SERVICE', 'payer_type' => 'CUSTOMER',
                'fee_type' => 'FIXED', 'fixed_amount_idr' => 0, 'charge_scope' => 'CHECKOUT',
                'calculation_base' => 'CHECKOUT_ELIGIBLE_SUBTOTAL'],
            ['policy_code' => 'PROVIDER_SERVICE_COMMISSION', 'scope' => 'SERVICE', 'payer_type' => 'PROVIDER',
                'fee_type' => 'FIXED', 'fixed_amount_idr' => 0, 'charge_scope' => 'ORDER',
                'calculation_base' => 'TOTAL_COMMISSIONABLE_SALES'],
        ];
        if (FeePolicyGroup::where('slug', 'local-sandbox-zero-fees')->exists()) {
            throw new \RuntimeException('Local sandbox policy exists without an active version; review it first.');
        }
        $service = app(FeePolicyService::class);
        $draft = $service->createPolicy([
            'name' => 'Local Sandbox Zero Fees', 'slug' => 'local-sandbox-zero-fees',
            'description' => 'Local development fixture. Replace with CEO-approved rates before production.',
            'change_reason' => 'Initialize local sandbox checkout with zero platform fees.',
            'targets' => $targets,
        ], 'LOCAL-SANDBOX');
        $service->publishVersion($draft['version_id'], null, 'Local sandbox initialization', 'LOCAL-SANDBOX');
    }
}

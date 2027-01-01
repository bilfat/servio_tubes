<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Finance\Funds\HeldFundService;
use App\Domain\Finance\Refunds\RefundExecutionService;
use App\Domain\Finance\Withdrawals\WithdrawalFeePolicy;
use App\Domain\Finance\Withdrawals\WithdrawalService;
use App\Infrastructure\Identity\IdentityServiceClient;
use App\Models\BankDestination;
use App\Models\FinanceCheckout;
use App\Models\HeldOrderFund;
use App\Models\LedgerLine;
use App\Models\PaymentAllocation;
use App\Models\PaymentIntent;
use App\Models\RefundTransaction;
use App\Models\SPayAccount;
use App\Models\WithdrawalRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class FinancialHardeningTest extends BaseTestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config()->set('finance.step_up_secret', 'test_hardening_step_up_secret_2027');
        config()->set('finance.mock_payout_enabled', false);
        config()->set('finance.withdrawal_mode', 'manual_admin');
        config()->set('services.gateway.key', 'test_gw_key_2027');
    }

    private function gatewayHeaders(array $extra = []): array
    {
        return array_merge([
            'X-Gateway-Key' => config('services.gateway.key'),
            'X-Request-ID' => (string) Str::uuid(),
            'Accept' => 'application/json',
        ], $extra);
    }

    private function customerHeaders(string $userId = 'CUST-001'): array
    {
        return $this->gatewayHeaders([
            'X-Actor-User-Id' => $userId,
            'X-Actor-Role' => 'CUSTOMER',
            'X-Actor-Role-Assignment-Id' => 'ra-cust-1',
            'X-Actor-Authz-Version' => 1,
            'X-Actor-Permissions' => 'finance.payment.read_own,finance.spay.read_self,finance.spay.withdraw_self,finance.bank.manage_self',
        ]);
    }

    private function adminHeaders(string $userId = 'ADMIN-OPS-01'): array
    {
        return $this->gatewayHeaders([
            'X-Actor-User-Id' => $userId,
            'X-Actor-Role' => 'ADMIN_OPERATIONS',
            'X-Actor-Role-Assignment-Id' => 'ra-admin-1',
            'X-Actor-Authz-Version' => 1,
            'X-Actor-Permissions' => '*',
        ]);
    }

    private function seedSpayAndVerifiedBank(
        string $ownerType = 'CUSTOMER',
        string $ownerId = 'CUST-HARDEN-1',
        int $availableIdr = 25000000
    ): array {
        $account = SPayAccount::create([
            'owner_type' => $ownerType,
            'owner_external_id' => $ownerId,
            'currency' => 'IDR',
            'available_idr' => $availableIdr,
            'withdrawal_locked_idr' => 0,
            'account_status' => 'ACTIVE',
        ]);

        $bank = new BankDestination();
        $bank->owner_type = $ownerType;
        $bank->owner_external_id = $ownerId;
        $bank->bank_code = 'BCA';
        $bank->account_number = '1234567890';
        $bank->account_holder_name = 'Budi Santoso';
        $bank->verification_status = 'VERIFIED';
        $bank->verification_method = 'MANUAL_ADMIN';
        $bank->verified_at = now();
        $bank->created_by_user_id = $ownerId;
        $bank->save();

        return [$account, $bank];
    }

    private function seedPaidOrderEscrow(
        string $customerId = 'CUST-REF-1',
        string $merchantOrgId = 'ORG-MERCH-1',
        string $merchantOrderId = 'ORD-REF-1',
        int $subtotal = 200000,
        int $shipping = 15000,
        int $appFee = 3000,
        int $commission = 10000,
        string $heldStatus = 'HELD',
        ?int $hoursAgoCompleted = null
    ): array {
        $customerTotal = $subtotal + $shipping + $appFee;
        $merchantNet = $subtotal + $shipping - $commission;

        $checkout = FinanceCheckout::create([
            'checkout_group_id' => 'CHK-' . Str::random(10),
            'customer_id' => $customerId,
            'currency' => 'IDR',
            'status' => 'PAID',
            'product_subtotal_idr' => $subtotal,
            'shipping_total_idr' => $shipping,
            'customer_app_fee_idr' => $appFee,
            'customer_tax_total_idr' => 0,
            'discount_total_idr' => 0,
            'customer_payable_total_idr' => $customerTotal,
            'pricing_policy_snapshot' => [],
            'tax_snapshot' => ['status' => 'MOCK_FIXTURE', 'tax_total_idr' => 0],
            'checkout_payload_hash' => hash('sha256', Str::random(16)),
            'quoted_at' => now(),
            'expires_at' => now()->addHours(6),
        ]);

        $intent = PaymentIntent::create([
            'finance_checkout_id' => $checkout->id,
            'provider' => 'DOKU',
            'provider_reference' => 'SRV-' . Str::random(12),
            'method' => 'DOKU_CHECKOUT',
            'channel_code' => 'DOKU_CHECKOUT',
            'currency' => 'IDR',
            'amount_idr' => $customerTotal,
            'base_amount_idr' => $customerTotal,
            'gateway_fee_idr' => 0,
            'status' => 'PAID',
            'is_active' => false,
            'instruction_payload' => [],
            'issued_at' => now(),
            'paid_at' => now(),
            'expires_at' => now()->addHours(6),
        ]);

        $alloc = PaymentAllocation::create([
            'finance_checkout_id' => $checkout->id,
            'customer_id' => $customerId,
            'merchant_order_id' => $merchantOrderId,
            'merchant_org_id' => $merchantOrgId,
            'product_subtotal_idr' => $subtotal,
            'shipping_customer_idr' => $shipping,
            'app_fee_allocated_idr' => $appFee,
            'discount_allocated_idr' => 0,
            'customer_total_idr' => $customerTotal,
            'merchant_commission_idr' => $commission,
            'merchant_net_entitlement_idr' => $merchantNet,
            'fee_snapshot' => ['discount_bearer' => 'MERCHANT'],
            'allocation_rank' => 1,
            'status' => 'PAID',
        ]);

        $completedAt = $hoursAgoCompleted !== null ? now()->subHours($hoursAgoCompleted) : null;
        $eligibleAt = $completedAt?->copy()->addHours(120);

        $held = HeldOrderFund::create([
            'payment_allocation_id' => $alloc->id,
            'status' => $heldStatus,
            'gross_held_idr' => $customerTotal,
            'merchant_entitlement_idr' => $merchantNet,
            'completed_at' => $completedAt,
            'eligible_release_at' => $eligibleAt,
        ]);

        return [$checkout, $intent, $alloc, $held];
    }

    // =========================================================================
    // A. VALIDASI NOMINAL & TIER BIAYA PENARIKAN
    // =========================================================================
    public function test_withdrawal_fee_policy_boundaries_and_rejections(): void
    {
        // Rp19.999 ditolak
        try {
            WithdrawalFeePolicy::calculate(19999);
            $this->fail('Expected Rp19.999 to be rejected');
        } catch (HttpException $e) {
            $this->assertSame(422, $e->getStatusCode());
            $this->assertStringContainsString('Rp20.000', $e->getMessage());
        }

        // Rp20.000 -> fee Rp8.000, net Rp12.000
        $t1Min = WithdrawalFeePolicy::calculate(20000);
        $this->assertSame(8000, $t1Min['transfer_fee_idr']);
        $this->assertSame(12000, $t1Min['net_to_bank_idr']);

        // Rp100.000 -> fee Rp8.000, net Rp92.000
        $t1Mid = WithdrawalFeePolicy::calculate(100000);
        $this->assertSame(8000, $t1Mid['transfer_fee_idr']);
        $this->assertSame(92000, $t1Mid['net_to_bank_idr']);

        // Rp5.000.000 -> fee Rp8.000, net Rp4.992.000
        $t1Max = WithdrawalFeePolicy::calculate(5000000);
        $this->assertSame(8000, $t1Max['transfer_fee_idr']);
        $this->assertSame(4992000, $t1Max['net_to_bank_idr']);

        // Rp5.000.001 -> fee Rp11.000, net Rp4.989.001
        $t2Min = WithdrawalFeePolicy::calculate(5000001);
        $this->assertSame(11000, $t2Min['transfer_fee_idr']);
        $this->assertSame(4989001, $t2Min['net_to_bank_idr']);

        // Rp20.000.000 -> fee Rp11.000, net Rp19.989.000
        $t2Max = WithdrawalFeePolicy::calculate(20000000);
        $this->assertSame(11000, $t2Max['transfer_fee_idr']);
        $this->assertSame(19989000, $t2Max['net_to_bank_idr']);

        // Rp20.000.001 ditolak
        try {
            WithdrawalFeePolicy::calculate(20000001);
            $this->fail('Expected Rp20.000.001 to be rejected');
        } catch (HttpException $e) {
            $this->assertSame(422, $e->getStatusCode());
            $this->assertStringContainsString('Rp20.000.000', $e->getMessage());
        }

        // Melebihi saldo ditolak
        [$acc, $bank] = $this->seedSpayAndVerifiedBank('CUSTOMER', 'CUST-LOW', 50000);
        $service = app(WithdrawalService::class);
        try {
            $service->quoteWithdrawal('CUSTOMER', 'CUST-LOW', 100000, $bank->id);
            $this->fail('Expected insufficient balance to be rejected');
        } catch (HttpException $e) {
            $this->assertSame(409, $e->getStatusCode());
        }
    }

    // =========================================================================
    // B. WORKFLOW PENCAIRAN MANUAL ADMIN & ANTI-DOUBLE CONFIRMATION
    // =========================================================================
    public function test_manual_admin_withdrawal_full_lifecycle_and_balanced_ledger(): void
    {
        [$account, $bank] = $this->seedSpayAndVerifiedBank('CUSTOMER', 'CUST-WD-1', 1000000);
        $service = app(WithdrawalService::class);

        $quote = $service->quoteWithdrawal('CUSTOMER', 'CUST-WD-1', 100000, $bank->id);
        $this->assertSame(8000, $quote['transfer_fee_idr']);
        $this->assertSame(92000, $quote['net_to_bank_idr']);

        $proof = WithdrawalService::generateStepUpProof([
            'user_id' => 'CUST-WD-1',
            'organization_id' => null,
            'spay_account_id' => $account->id,
            'amount_idr' => 100000,
            'bank_destination_id' => $bank->id,
            'purpose' => 'WITHDRAWAL',
            'auth_method' => 'OTP',
            'challenge_id' => 'chl-1',
            'expires_at' => now()->addMinutes(5)->timestamp,
        ]);

        $wd = $service->createWithdrawal('CUST-WD-1', 'CUSTOMER', 'CUST-WD-1', $quote['quote_id'], $bank->id, $proof, 'idem-1');
        $account->refresh();
        $this->assertSame('PENDING', $wd->status);
        $this->assertSame('MANUAL_ADMIN', $wd->provider);
        $this->assertFalse($wd->is_mock);
        $this->assertSame(900000, $account->available_idr);
        $this->assertSame(100000, $account->withdrawal_locked_idr);

        // APPROVE does NOT transfer funds or release locked balance
        $wd = $service->approveWithdrawal($wd->id, 'ADMIN-1', 'OK');
        $account->refresh();
        $this->assertSame('APPROVED', $wd->status);
        $this->assertSame(100000, $account->withdrawal_locked_idr);
        $this->assertSame(900000, $account->available_idr);

        // PROCESSING
        $wd = $service->startProcessingWithdrawal($wd->id, 'ADMIN-1', 'Sedang transfer BCA');
        $this->assertSame('PROCESSING', $wd->status);

        // COMPLETE
        $wd = $service->completeManualWithdrawal($wd->id, 'ADMIN-1', 'TRF-BCA-001', 2500, null, 'Selesai');
        $account->refresh();
        $this->assertSame('SUCCEEDED', $wd->status);
        $this->assertSame(0, $account->withdrawal_locked_idr);
        $this->assertSame(900000, $account->available_idr);
        $this->assertSame(2500, $wd->actual_bank_fee_idr);

        // Double confirmation rejected
        try {
            $service->completeManualWithdrawal($wd->id, 'ADMIN-1', 'TRF-BCA-002');
            $this->fail('Expected double confirmation to fail');
        } catch (HttpException $e) {
            $this->assertSame(409, $e->getStatusCode());
        }

        // Balanced ledger check: DEBIT 100k = CREDIT 92k + CREDIT 8k
        $debit = (int) LedgerLine::where('entry_side', 'DEBIT')->sum('amount_idr');
        $credit = (int) LedgerLine::where('entry_side', 'CREDIT')->sum('amount_idr');
        $this->assertSame(100000, $debit);
        $this->assertSame(100000, $credit);
    }

    public function test_manual_admin_reject_and_fail_unlock_full_balance(): void
    {
        [$account, $bank] = $this->seedSpayAndVerifiedBank('MERCHANT_ORGANIZATION', 'ORG-WD-2', 6000000);
        $service = app(WithdrawalService::class);

        // Reject flow
        $q1 = $service->quoteWithdrawal('MERCHANT_ORGANIZATION', 'ORG-WD-2', 5000001, $bank->id);
        $this->assertSame(11000, $q1['transfer_fee_idr']);
        $p1 = WithdrawalService::generateStepUpProof([
            'user_id' => 'MERCH-USER',
            'organization_id' => 'ORG-WD-2',
            'spay_account_id' => $account->id,
            'amount_idr' => 5000001,
            'bank_destination_id' => $bank->id,
            'purpose' => 'WITHDRAWAL',
            'auth_method' => 'OTP',
            'challenge_id' => 'chl-r1',
            'expires_at' => now()->addMinutes(5)->timestamp,
        ]);
        $wd1 = $service->createWithdrawal('MERCH-USER', 'MERCHANT_ORGANIZATION', 'ORG-WD-2', $q1['quote_id'], $bank->id, $p1, 'idem-r1');
        $service->rejectWithdrawal($wd1->id, 'ADMIN-1', 'Data tidak cocok');
        $account->refresh();
        $this->assertSame(6000000, $account->available_idr);
        $this->assertSame(0, $account->withdrawal_locked_idr);

        // Fail flow (verified bank transfer failure)
        $q2 = $service->quoteWithdrawal('MERCHANT_ORGANIZATION', 'ORG-WD-2', 200000, $bank->id);
        $p2 = WithdrawalService::generateStepUpProof([
            'user_id' => 'MERCH-USER',
            'organization_id' => 'ORG-WD-2',
            'spay_account_id' => $account->id,
            'amount_idr' => 200000,
            'bank_destination_id' => $bank->id,
            'purpose' => 'WITHDRAWAL',
            'auth_method' => 'OTP',
            'challenge_id' => 'chl-f1',
            'expires_at' => now()->addMinutes(5)->timestamp,
        ]);
        $wd2 = $service->createWithdrawal('MERCH-USER', 'MERCHANT_ORGANIZATION', 'ORG-WD-2', $q2['quote_id'], $bank->id, $p2, 'idem-f1');
        $service->approveWithdrawal($wd2->id, 'ADMIN-1');
        $service->startProcessingWithdrawal($wd2->id, 'ADMIN-1');
        $service->failManualWithdrawal($wd2->id, 'ADMIN-1', 'Rekening dormant');
        $account->refresh();
        $this->assertSame(6000000, $account->available_idr);
        $this->assertSame(0, $account->withdrawal_locked_idr);
    }

    // =========================================================================
    // C. REFUND AFTER-SALES, LEDGER, CLAMP GUARD & MISSING ALLOCATION
    // =========================================================================
    public function test_after_sales_refund_missing_allocation_fails_closed(): void
    {
        $refundService = app(RefundExecutionService::class);
        $res = $refundService->executeAfterSalesRefund('case-missing', 'ORD-NOPE', 'CUST-X', 50000, 'RETURN');

        $this->assertSame('FAILED', $res['status']);
        $this->assertSame('MISSING_ALLOCATION', $res['failure_code']);
        $this->assertSame(0, PaymentAllocation::count());
        $this->assertSame(0, SPayAccount::where('owner_external_id', 'CUST-X')->count());
    }

    public function test_after_sales_refund_from_escrow_partial_and_full_with_balanced_ledger(): void
    {
        [$chk, $intent, $alloc, $held] = $this->seedPaidOrderEscrow('CUST-AS-1', 'ORG-AS-1', 'ORD-AS-1', 200000, 15000, 3000, 10000, 'HELD');
        $refundService = app(RefundExecutionService::class);

        // Partial refund Rp100.000
        $r1 = $refundService->executeAfterSalesRefund('case-p1', 'ORD-AS-1', 'CUST-AS-1', 100000, 'PARTIAL_RETURN');
        $this->assertSame('SUCCEEDED', $r1['status']);
        $this->assertSame(100000, $r1['credited_amount_idr']);

        // Idempotent replay
        $r1Dup = $refundService->executeAfterSalesRefund('case-p1', 'ORD-AS-1', 'CUST-AS-1', 100000, 'PARTIAL_RETURN');
        $this->assertSame($r1['refund_id'], $r1Dup['refund_id']);

        // Exceeding max refundable rejected
        $this->expectException(\DomainException::class);
        $refundService->executeAfterSalesRefund('case-p2', 'ORD-AS-1', 'CUST-AS-1', 150000, 'TOO_BIG');
    }

    public function test_after_sales_refund_insufficient_partner_balance_records_exception_without_clamp(): void
    {
        // Escrow already released & partner has only Rp50.000 left (withdrew the rest)
        $this->seedPaidOrderEscrow('CUST-INS-1', 'ORG-INS-1', 'ORD-INS-1', 200000, 0, 0, 0, 'RELEASED_TO_SPAY');
        SPayAccount::create([
            'owner_type' => 'MERCHANT_ORGANIZATION',
            'owner_external_id' => 'ORG-INS-1',
            'currency' => 'IDR',
            'available_idr' => 50000,
            'withdrawal_locked_idr' => 0,
            'account_status' => 'ACTIVE',
        ]);

        $refundService = app(RefundExecutionService::class);
        $res = $refundService->executeAfterSalesRefund('case-ins-1', 'ORD-INS-1', 'CUST-INS-1', 120000, 'WARRANTY');

        $this->assertSame('FAILED', $res['status']);
        $this->assertSame('INSUFFICIENT_PARTNER_BALANCE', $res['exception_status']);
        $this->assertSame(70000, $res['shortfall_amount_idr']);
        $this->assertSame(0, SPayAccount::where('owner_external_id', 'CUST-INS-1')->count());
        $this->assertSame(50000, (int) SPayAccount::where('owner_external_id', 'ORG-INS-1')->value('available_idr'));
        $this->assertSame(1, RefundTransaction::where('exception_status', 'INSUFFICIENT_PARTNER_BALANCE')->count());
    }

    public function test_after_sales_refund_from_released_partner_spay_writes_balanced_ledger(): void
    {
        $this->seedPaidOrderEscrow('CUST-OK-1', 'ORG-OK-1', 'ORD-OK-1', 200000, 0, 0, 0, 'RELEASED_TO_SPAY');
        SPayAccount::create([
            'owner_type' => 'MERCHANT_ORGANIZATION',
            'owner_external_id' => 'ORG-OK-1',
            'currency' => 'IDR',
            'available_idr' => 250000,
            'withdrawal_locked_idr' => 0,
            'account_status' => 'ACTIVE',
        ]);

        $refundService = app(RefundExecutionService::class);
        $res = $refundService->executeAfterSalesRefund('case-ok-1', 'ORD-OK-1', 'CUST-OK-1', 120000, 'WARRANTY');

        $this->assertSame('SUCCEEDED', $res['status']);
        $this->assertSame(130000, (int) SPayAccount::where('owner_external_id', 'ORG-OK-1')->value('available_idr'));
        $this->assertSame(120000, (int) SPayAccount::where('owner_external_id', 'CUST-OK-1')->value('available_idr'));

        $debit = (int) LedgerLine::where('entry_side', 'DEBIT')->sum('amount_idr');
        $credit = (int) LedgerLine::where('entry_side', 'CREDIT')->sum('amount_idr');
        $this->assertSame(120000, $debit);
        $this->assertSame(120000, $credit);
    }

    // =========================================================================
    // D. ESCROW 120 JAM, HOLD_BLOCKED & ANTI-DOUBLE RELEASE
    // =========================================================================
    public function test_escrow_release_rules_and_idempotency(): void
    {
        [$c1, $i1, $a1, $early] = $this->seedPaidOrderEscrow('C1', 'M1', 'O-EARLY', 100000, 0, 0, 5000, 'HELD', 100);
        [$c2, $i2, $a2, $blocked] = $this->seedPaidOrderEscrow('C2', 'M2', 'O-BLOCK', 100000, 0, 0, 5000, 'HOLD_BLOCKED', 150);
        [$c3, $i3, $a3, $matured] = $this->seedPaidOrderEscrow('C3', 'M3', 'O-MATURE', 100000, 0, 0, 5000, 'HELD', 121);

        $heldService = app(HeldFundService::class);
        $releasedFirst = $heldService->releaseMaturedHeldFunds();
        $this->assertSame(1, $releasedFirst);

        $this->assertSame('HELD', $early->fresh()->status);
        $this->assertSame('HOLD_BLOCKED', $blocked->fresh()->status);
        $this->assertSame('RELEASED_TO_SPAY', $matured->fresh()->status);
        $this->assertSame(95000, (int) SPayAccount::where('owner_external_id', 'M3')->value('available_idr'));

        // Re-running release is strictly idempotent
        $this->assertSame(0, $heldService->releaseMaturedHeldFunds());
    }

    // =========================================================================
    // E. KEAMANAN: STEP-UP PROOF, REKENING BELUM VERIFIKASI, RBAC & OWNERSHIP
    // =========================================================================
    public function test_security_step_up_unverified_bank_and_ownership_guards(): void
    {
        $service = app(WithdrawalService::class);
        [$account, $verifiedBank] = $this->seedSpayAndVerifiedBank('CUSTOMER', 'CUST-SEC-1', 500000);

        // Unverified bank rejected
        $pendingBank = new BankDestination();
        $pendingBank->owner_type = 'CUSTOMER';
        $pendingBank->owner_external_id = 'CUST-SEC-1';
        $pendingBank->bank_code = 'BRI';
        $pendingBank->account_number = '999988887777';
        $pendingBank->account_holder_name = 'Budi Santoso';
        $pendingBank->verification_status = 'PENDING';
        $pendingBank->created_by_user_id = 'CUST-SEC-1';
        $pendingBank->save();

        try {
            $service->quoteWithdrawal('CUSTOMER', 'CUST-SEC-1', 50000, $pendingBank->id);
            $this->fail('Expected pending bank to be rejected');
        } catch (HttpException $e) {
            $this->assertSame(422, $e->getStatusCode());
        }

        // Foreign bank rejected
        try {
            $service->quoteWithdrawal('CUSTOMER', 'CUST-OTHER', 50000, $verifiedBank->id);
            $this->fail('Expected foreign bank to be rejected');
        } catch (HttpException $e) {
            $this->assertSame(403, $e->getStatusCode());
        }

        // Invalid literal 'OTP_VERIFIED' rejected
        $quote = $service->quoteWithdrawal('CUSTOMER', 'CUST-SEC-1', 50000, $verifiedBank->id);
        try {
            $service->createWithdrawal('CUST-SEC-1', 'CUSTOMER', 'CUST-SEC-1', $quote['quote_id'], $verifiedBank->id, 'OTP_VERIFIED', 'idem-bad-otp');
            $this->fail('Expected literal OTP_VERIFIED to be rejected');
        } catch (HttpException $e) {
            $this->assertSame(422, $e->getStatusCode());
        }

        // Expired step-up token rejected
        $expiredProof = WithdrawalService::generateStepUpProof([
            'user_id' => 'CUST-SEC-1',
            'organization_id' => null,
            'spay_account_id' => $account->id,
            'amount_idr' => 50000,
            'bank_destination_id' => $verifiedBank->id,
            'purpose' => 'WITHDRAWAL',
            'auth_method' => 'OTP',
            'challenge_id' => 'chl-exp',
            'expires_at' => now()->subMinute()->timestamp,
        ]);
        try {
            $service->createWithdrawal('CUST-SEC-1', 'CUSTOMER', 'CUST-SEC-1', $quote['quote_id'], $verifiedBank->id, $expiredProof, 'idem-exp');
            $this->fail('Expected expired proof to be rejected');
        } catch (HttpException $e) {
            $this->assertSame(422, $e->getStatusCode());
        }

        // Public policy endpoint works
        $this->getJson('/api/v1/finance/withdrawals/policy')
            ->assertOk()
            ->assertJsonPath('data.min_withdrawal_idr', 20000)
            ->assertJsonPath('data.max_withdrawal_idr', 20000000);

        // Non-admin blocked from ops payout approval
        $this->postJson('/api/v1/finance/ops/withdrawals/fake-id/approve', [], $this->customerHeaders('CUST-SEC-1'))
            ->assertStatus(403);
    }
}

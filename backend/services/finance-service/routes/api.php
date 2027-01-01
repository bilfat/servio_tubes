<?php

declare(strict_types=1);

use App\Http\Controllers\BankDestinationController;
use App\Http\Controllers\CustomerPaymentController;
use App\Http\Controllers\DemoSimulationController;
use App\Http\Controllers\DokuWebhookController;
use App\Http\Controllers\FeePolicyController;
use App\Http\Controllers\FluxPayWebhookController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\MidtransWebhookController;
use App\Http\Controllers\OpsFinanceController;
use App\Http\Controllers\PaymentConfigurationController;
use App\Http\Controllers\SPayController;
use App\Http\Controllers\WithdrawalController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1/finance')->group(function () {
    // Health Check
    Route::get('/health', [HealthController::class, 'check']);

    // Official FluxPay Checkout HTTP Notification Webhook (HMAC-SHA256 signature verified)
    Route::post('/webhooks/fluxpay', [FluxPayWebhookController::class, 'handle']);

    // Official DOKU Checkout HTTP Notification Webhook (legacy / rollback, HMAC-SHA256 signature verified)
    Route::post('/webhooks/doku', [DokuWebhookController::class, 'handle']);

    // Legacy Midtrans Webhook receiver (kept only for historical compatibility)
    Route::post('/webhooks/midtrans', [MidtransWebhookController::class, 'handle']);

    // Active Servio Payment Channels & Option B Fees
    Route::get('/payment-channels/active', [PaymentConfigurationController::class, 'activeChannels']);

    // Payment Configuration (Admin Operations & CEO Read)
    Route::get('/payment-configuration', [PaymentConfigurationController::class, 'index'])
        ->middleware(['finance.auth', 'finance.role:ADMIN_OPERATIONS,CEO_PRODUCT_OWNER']);
    Route::post('/payment-configuration/{code}', [PaymentConfigurationController::class, 'upsert'])
        ->middleware(['finance.auth', 'finance.role:ADMIN_OPERATIONS']);

    // Tax References (Authenticated)
    Route::get('/tax-references', [FeePolicyController::class, 'taxReferences'])
        ->middleware('finance.auth');

    // Fee Policies (CEO & Finance Ops)
    Route::get('/policies/active-customer-fee', [FeePolicyController::class, 'activeCustomerFee']);

    Route::post('/policies', [FeePolicyController::class, 'store'])
        ->middleware(['finance.auth', 'finance.role:CEO_PRODUCT_OWNER', 'finance.idempotency']);

    Route::get('/policies', [FeePolicyController::class, 'index'])
        ->middleware(['finance.auth', 'finance.role:CEO_PRODUCT_OWNER,ADMIN_OPERATIONS']);

    Route::get('/policies/{group_id}', [FeePolicyController::class, 'show'])
        ->middleware(['finance.auth', 'finance.role:CEO_PRODUCT_OWNER,ADMIN_OPERATIONS']);

    Route::put('/policies/{group_id}', [FeePolicyController::class, 'updateGroup'])
        ->middleware(['finance.auth', 'finance.role:CEO_PRODUCT_OWNER']);

    Route::post('/policies/{group_id}/publish', [FeePolicyController::class, 'publish'])
        ->middleware(['finance.auth', 'finance.role:CEO_PRODUCT_OWNER', 'finance.idempotency']);

    Route::post('/policies/{group_id}/revisions', [FeePolicyController::class, 'createRevision'])
        ->middleware(['finance.auth', 'finance.role:CEO_PRODUCT_OWNER', 'finance.idempotency']);

    // CEO & Admin Revenue Overview
    Route::get('/revenue/overview', [FeePolicyController::class, 'revenueOverview'])
        ->middleware(['finance.auth', 'finance.role:CEO_PRODUCT_OWNER,ADMIN_OPERATIONS']);

    // Customer Payment Read, Receipt, and Refunds
    Route::get('/payments/{payment_id}', [CustomerPaymentController::class, 'show'])
        ->middleware('finance.auth');

    Route::get('/payments/{payment_id}/qr-image', [CustomerPaymentController::class, 'qrImage']);

    Route::get('/payments/{payment_id}/receipt', [CustomerPaymentController::class, 'receipt'])
        ->middleware('finance.auth');

    Route::post('/payments/{payment_id}/sync-status', [CustomerPaymentController::class, 'syncStatus'])
        ->middleware('finance.auth');

    Route::get('/me/refunds', [CustomerPaymentController::class, 'customerRefunds'])
        ->middleware(['finance.auth', 'finance.role:CUSTOMER']);

    // S-Pay Accounts & Movements
    Route::get('/spay/me', [SPayController::class, 'myAccount'])
        ->middleware(['finance.auth', 'finance.role:CUSTOMER']);

    Route::get('/spay/me/movements', [SPayController::class, 'myMovements'])
        ->middleware(['finance.auth', 'finance.role:CUSTOMER']);

    Route::get('/spay/organizations/{org_id}', [SPayController::class, 'organizationAccount'])
        ->middleware(['finance.auth', 'finance.role:MERCHANT,SERVICE_PROVIDER,PROVIDER,ADMIN_OPERATIONS']);

    Route::get('/spay/organizations/{org_id}/movements', [SPayController::class, 'organizationMovements'])
        ->middleware(['finance.auth', 'finance.role:MERCHANT,SERVICE_PROVIDER,PROVIDER,ADMIN_OPERATIONS']);

    Route::get('/held-funds', [SPayController::class, 'heldFunds'])
        ->middleware(['finance.auth', 'finance.role:MERCHANT,SERVICE_PROVIDER,PROVIDER,ADMIN_OPERATIONS']);

    // Bank Destinations
    Route::get('/bank-destinations', [BankDestinationController::class, 'index'])
        ->middleware('finance.auth');

    Route::post('/bank-destinations', [BankDestinationController::class, 'store'])
        ->middleware(['finance.auth', 'finance.idempotency']);

    Route::post('/bank-destinations/{id}/verify-demo', [BankDestinationController::class, 'verifyDemo'])
        ->middleware(['finance.auth', 'finance.demo', 'finance.role:ADMIN_OPERATIONS']);

    // Withdrawals Policy, Step-Up OTP, Quote & Requests
    Route::get('/withdrawals/policy', [WithdrawalController::class, 'policy']);

    Route::post('/withdrawals/step-up/request', [WithdrawalController::class, 'requestStepUpOtp'])
        ->middleware(['finance.auth', 'throttle:5,1']);

    Route::post('/withdrawals/step-up/verify', [WithdrawalController::class, 'verifyStepUpOtp'])
        ->middleware(['finance.auth', 'throttle:10,1']);

    Route::post('/withdrawals/quote', [WithdrawalController::class, 'quote'])
        ->middleware('finance.auth');

    Route::post('/withdrawals', [WithdrawalController::class, 'store'])
        ->middleware(['finance.auth', 'finance.idempotency']);

    Route::get('/withdrawals', [WithdrawalController::class, 'index'])
        ->middleware('finance.auth');

    Route::get('/withdrawals/{id}', [WithdrawalController::class, 'show'])
        ->middleware('finance.auth');

    Route::get('/withdrawals/{id}/proof', [OpsFinanceController::class, 'downloadWithdrawalProof'])
        ->middleware('finance.auth');

    // Demo Simulations (Withdrawals only; payment simulation removed — payments use real DOKU webhook/sync-status)
    Route::prefix('demo')->middleware(['finance.auth', 'finance.role:ADMIN_OPERATIONS', 'finance.demo'])->group(function () {
        Route::post('/withdrawals/{withdrawal_id}/simulate', [DemoSimulationController::class, 'simulateWithdrawal']);
    });

    // Ops Finance (Read-Only shared with Executive CEO governance; mutations restricted to Admin Operations)
    Route::prefix('ops')->middleware(['finance.auth', 'finance.role:ADMIN_OPERATIONS,CEO_PRODUCT_OWNER'])->group(function () {
        Route::get('/payments', [OpsFinanceController::class, 'payments']);
        Route::get('/payment-configuration', [PaymentConfigurationController::class, 'index']);
        Route::get('/payment-allocations', [OpsFinanceController::class, 'paymentAllocations']);
        Route::get('/refunds', [OpsFinanceController::class, 'refunds']);
        Route::get('/refunds/{id}', [OpsFinanceController::class, 'showRefund']);
        Route::get('/withdrawals', [OpsFinanceController::class, 'withdrawals']);
        Route::get('/withdrawals/{id}', [OpsFinanceController::class, 'showWithdrawal']);
        Route::get('/bank-destinations', [OpsFinanceController::class, 'bankDestinations']);
        Route::get('/reconciliation', [OpsFinanceController::class, 'reconciliation']);
        Route::get('/audit-logs', [OpsFinanceController::class, 'auditLogs']);
    });

    Route::prefix('ops')->middleware(['finance.auth', 'finance.role:ADMIN_OPERATIONS'])->group(function () {
        Route::post('/payments/{payment_id}/sync-status', [OpsFinanceController::class, 'syncPaymentStatus']);
        Route::post('/payments/{payment_id}/resend-receipt', [OpsFinanceController::class, 'resendPaymentReceipt']);
        Route::post('/payment-configuration/test-connection', [PaymentConfigurationController::class, 'testGatewayConnection']);
        Route::post('/payment-configuration/{code}', [PaymentConfigurationController::class, 'upsert']);

        // Manual Admin Withdrawal & Bank Verification Workflow
        Route::post('/withdrawals/{id}/approve', [OpsFinanceController::class, 'approveWithdrawal'])
            ->middleware('finance.idempotency');
        Route::post('/withdrawals/{id}/reject', [OpsFinanceController::class, 'rejectWithdrawal'])
            ->middleware('finance.idempotency');
        Route::post('/withdrawals/{id}/start-processing', [OpsFinanceController::class, 'startProcessingWithdrawal'])
            ->middleware('finance.idempotency');
        Route::post('/withdrawals/{id}/complete', [OpsFinanceController::class, 'completeWithdrawal'])
            ->middleware('finance.idempotency');
        Route::post('/withdrawals/{id}/fail', [OpsFinanceController::class, 'failWithdrawal'])
            ->middleware('finance.idempotency');
        Route::get('/withdrawals/{id}/proof', [OpsFinanceController::class, 'downloadWithdrawalProof']);
        Route::post('/bank-destinations/{id}/verify', [OpsFinanceController::class, 'verifyBankDestination'])
            ->middleware('finance.idempotency');
        Route::post('/bank-destinations/{id}/reject', [OpsFinanceController::class, 'rejectBankDestination'])
            ->middleware('finance.idempotency');
    });
});

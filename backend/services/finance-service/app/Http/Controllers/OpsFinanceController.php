<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Finance\Payments\DokuCheckoutClient;
use App\Domain\Finance\Payments\FluxPayClient;
use App\Domain\Finance\Payments\MidtransCoreApiClient;
use App\Domain\Finance\Payments\PaymentReceiptDispatcher;
use App\Domain\Finance\Payments\PaymentVerificationService;
use App\Domain\Finance\Withdrawals\WithdrawalService;
use App\Infrastructure\Identity\IdentityServiceClient;
use App\Models\BankDestination;
use App\Models\FinanceAuditLog;
use App\Models\HeldOrderFund;
use App\Models\LedgerLine;
use App\Models\PaymentAllocation;
use App\Models\PaymentIntent;
use App\Models\RefundTransaction;
use App\Models\WithdrawalRequest;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class OpsFinanceController extends Controller
{
    public function payments(Request $request): JsonResponse
    {
        $query = PaymentIntent::with(['checkout.paymentAllocations'])->latest();

        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('status', strtoupper($status));
            }
        }

        if ($method = $request->query('method')) {
            if (strtoupper($method) !== 'ALL') {
                $query->where('method', strtoupper($method));
            }
        }

        if ($channelCode = $request->query('channel_code')) {
            if (strtoupper($channelCode) !== 'ALL') {
                $query->where('channel_code', strtoupper($channelCode));
            }
        }

        if ($q = trim((string) $request->query('q', ''))) {
            $query->where(function ($sub) use ($q) {
                $sub->where('id', 'like', "%{$q}%")
                    ->orWhere('provider_reference', 'like', "%{$q}%")
                    ->orWhere('channel_code', 'like', "%{$q}%")
                    ->orWhereHas('checkout', function ($chk) use ($q) {
                        $chk->where('checkout_group_id', 'like', "%{$q}%")
                            ->orWhere('customer_id', 'like', "%{$q}%");
                    });
            });
        }

        $payments = $query->paginate((int) $request->query('per_page', 20));
        $payments->getCollection()->transform(function (PaymentIntent $p) {
            $arr = $p->toArray();
            $arr['gateway_fee_idr'] = (int) ($p->gateway_fee_idr ?? 0);
            $arr['base_amount_idr'] = $p->base_amount_idr > 0
                ? (int) $p->base_amount_idr
                : max(0, (int) $p->amount_idr - (int) ($p->gateway_fee_idr ?? 0));
            $isFluxPay = ($p->provider === 'FLUXPAY');
            $isDoku = ($p->provider === 'DOKU');
            $isMidtrans = ($p->provider === 'MIDTRANS');
            $arr['is_real_payment'] = ($isFluxPay || $isDoku || $isMidtrans);
            $arr['gateway_env'] = $isFluxPay
                ? (str_contains(strtolower((string) config('finance.fluxpay.base_url', '')), 'sandbox') ? 'sandbox' : 'production')
                : ($isDoku
                    ? strtolower((string) config('finance.doku.env', 'production'))
                    : ($isMidtrans ? strtolower((string) config('finance.midtrans.env', 'sandbox')) : 'mock'));
            $arr['provider_display'] = $isFluxPay
                ? ('FluxPay Checkout' . ($arr['gateway_env'] === 'production' ? ' Production' : ' Sandbox'))
                : ($isDoku
                    ? ('DOKU Checkout' . (strtolower((string) config('finance.doku.env', 'production')) === 'production' ? ' Production' : ' Sandbox'))
                    : ($isMidtrans ? 'Servio Sandbox Gateway (Legacy)' : 'Simulasi Lokal'));
            $arr['net_settlement_idr'] = $p->net_settlement_idr;
            $arr['fee_bearer'] = $p->fee_bearer;
            $arr['provider_transaction_id'] = $p->provider_transaction_id;
            return $arr;
        });

        return ApiResponse::success($payments);
    }

    public function syncPaymentStatus(
        Request $request,
        string $paymentId,
        FluxPayClient $fluxPayClient,
        DokuCheckoutClient $dokuClient,
        MidtransCoreApiClient $midtransClient,
        PaymentVerificationService $verificationService
    ): JsonResponse {
        $payment = PaymentIntent::with('checkout')->find($paymentId);
        if (!$payment) {
            return ApiResponse::error('PAYMENT_NOT_FOUND', 'Tagihan pembayaran tidak ditemukan.', 404);
        }

        if ($payment->status === 'PAID') {
            return ApiResponse::success([
                'payment_id' => $payment->id,
                'status' => 'PAID',
                'synced' => true,
                'message' => 'Pembayaran sudah berstatus PAID.',
            ]);
        }

        $actor = AuthenticatedActor::fromRequest($request);

        if ($payment->provider === 'FLUXPAY' && $fluxPayClient->hasCredentials()) {
            $lookupId = (string) ($payment->provider_transaction_id ?: $payment->provider_reference);
            if ($lookupId === '') {
                return ApiResponse::error('GATEWAY_SYNC_UNAVAILABLE', 'Transaksi FluxPay tidak memiliki ID referensi.', 422);
            }
            $statusResult = $fluxPayClient->getTransactionStatus($lookupId, !empty($payment->provider_transaction_id));
            $outcome = $statusResult['outcome'] ?? 'PENDING';
            if (in_array($outcome, ['PAID', 'FAILED', 'EXPIRED', 'CANCELLED'], true)) {
                $txId = $statusResult['transaction_id'] ?? $lookupId;
                $txStatus = strtoupper((string) ($statusResult['transaction_status'] ?? $outcome));
                $payment = $verificationService->verifyFromFluxPay(
                    intent: $payment,
                    outcome: $outcome,
                    providerEventId: "OPS-FLUXPAY-SYNC-{$txId}-{$txStatus}",
                    fluxpayData: [
                        'provider_transaction_id' => $statusResult['transaction_id'],
                        'order_amount_idr' => $statusResult['amount_idr'],
                        'fee_idr' => $statusResult['fee_idr'],
                        'total_payment_idr' => $statusResult['total_payment_idr'],
                        'net_amount_idr' => $statusResult['net_amount_idr'],
                        'fee_bearer' => $statusResult['fee_bearer'],
                        'selected_method' => $statusResult['method'],
                    ],
                    rawPayload: $statusResult['raw'] ?? null,
                    actorUserId: $actor?->actorId ?? 'FINANCE_OPS_SYNC'
                );
            }
            return ApiResponse::success([
                'payment_id' => $payment->id,
                'provider' => 'FLUXPAY',
                'provider_transaction_id' => $payment->provider_transaction_id,
                'status' => $payment->status,
                'gateway_fee_idr' => (int) ($payment->gateway_fee_idr ?? 0),
                'net_settlement_idr' => $payment->net_settlement_idr,
                'fee_bearer' => $payment->fee_bearer,
                'email_receipt_status' => $payment->email_receipt_status,
                'synced' => true,
                'message' => 'Status pembayaran FluxPay berhasil disinkronkan (' . $payment->status . ').',
            ]);
        }

        if ($payment->provider === 'DOKU' && $dokuClient->isEnabled() && !empty($payment->provider_reference)) {
            $statusResult = $dokuClient->getOrderStatus((string) $payment->provider_reference);
        } elseif ($payment->provider === 'MIDTRANS' && $midtransClient->isEnabled() && !empty($payment->provider_reference)) {
            $statusResult = $midtransClient->getStatus((string) $payment->provider_reference);
        } else {
            return ApiResponse::error(
                'GATEWAY_SYNC_UNAVAILABLE',
                'Transaksi ini bukan transaksi gateway aktif atau driver pembayaran sedang nonaktif.',
                422
            );
        }

        $outcome = $statusResult['outcome'] ?? 'PENDING';

        if (in_array($outcome, ['PAID', 'FAILED', 'EXPIRED'], true)) {
            $txId = $statusResult['transaction_id'] ?? ('OPS_SYNC_' . $payment->provider_reference);
            $txStatus = strtoupper((string) ($statusResult['transaction_status'] ?? $outcome));
            $payment = $verificationService->verifyFromGateway(
                intent: $payment,
                outcome: $outcome,
                providerEventId: "OPS-SYNC-{$txId}-{$txStatus}",
                reportedAmountIdr: $statusResult['gross_amount_idr'] ?? null,
                rawPayload: $statusResult['raw'] ?? null,
                actorUserId: $actor?->actorId ?? 'FINANCE_OPS_SYNC'
            );
        }

        return ApiResponse::success([
            'payment_id' => $payment->id,
            'status' => $payment->status,
            'email_receipt_status' => $payment->email_receipt_status,
            'synced' => true,
            'message' => 'Status pembayaran terkini berhasil disinkronkan (' . $payment->status . ').',
        ]);
    }

    public function resendPaymentReceipt(string $paymentId, PaymentReceiptDispatcher $dispatcher): JsonResponse
    {
        $payment = PaymentIntent::with(['checkout.paymentAllocations'])->find($paymentId);
        if (!$payment) {
            return ApiResponse::error('PAYMENT_NOT_FOUND', 'Tagihan pembayaran tidak ditemukan.', 404);
        }
        if ($payment->status !== 'PAID') {
            return ApiResponse::error('PAYMENT_NOT_PAID', 'Struk email hanya dapat dikirim untuk transaksi berstatus PAID.', 422);
        }

        $result = $dispatcher->dispatchForIntent($payment, true);

        return ApiResponse::success($result, $result['message'] ?? 'Proses pengiriman struk selesai.');
    }

    public function paymentAllocations(Request $request): JsonResponse
    {
        $query = PaymentAllocation::with('checkout')->latest();

        if ($merchantOrgId = $request->query('merchant_org_id')) {
            $query->where('merchant_org_id', $merchantOrgId);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $allocations = $query->paginate((int) $request->query('per_page', 20));

        return ApiResponse::success($allocations);
    }

    public function refunds(Request $request): JsonResponse
    {
        $status = $request->query('status');
        $channel = $request->query('channel'); // ALL, BARANG_05A, JASA_05B
        $q = $request->query('q');
        $customerId = $request->query('customer_id');

        // Base query for counting / stats
        $baseQuery = RefundTransaction::with(['paymentAllocation.checkout', 'customerSPayAccount']);

        // Helper closures for channel identification
        $isJasaCondition = function ($subQuery) {
            $subQuery->whereHas('paymentAllocation', function ($allocQ) {
                $allocQ->where('merchant_order_id', 'LIKE', '%-diagnosis%')
                       ->orWhere('merchant_order_id', 'LIKE', '%-service_execution%')
                       ->orWhere('merchant_order_id', 'LIKE', 'SRV-%')
                       ->orWhere('merchant_order_id', 'LIKE', '%-jasa%');
            });
        };

        $isBarangCondition = function ($subQuery) {
            $subQuery->where(function ($bQ) {
                $bQ->whereHas('paymentAllocation', function ($allocQ) {
                    $allocQ->where('merchant_order_id', 'NOT LIKE', '%-diagnosis%')
                           ->where('merchant_order_id', 'NOT LIKE', '%-service_execution%')
                           ->where('merchant_order_id', 'NOT LIKE', 'SRV-%')
                           ->where('merchant_order_id', 'NOT LIKE', '%-jasa%');
                })->orWhereNull('payment_allocation_id');
            });
        };

        // Query for actual listing
        $query = RefundTransaction::with(['paymentAllocation.checkout', 'customerSPayAccount'])->latest();

        if ($status && $status !== 'ALL') {
            $query->where('status', $status);
        }

        if ($customerId) {
            $query->where(function ($subQ) use ($customerId) {
                $subQ->whereHas('paymentAllocation', function ($allocQ) use ($customerId) {
                    $allocQ->where('customer_id', $customerId);
                })->orWhereHas('customerSPayAccount', function ($spayQ) use ($customerId) {
                    $spayQ->where('owner_external_id', $customerId);
                });
            });
        }

        if ($channel === 'BARANG_05A') {
            $isBarangCondition($query);
        } elseif ($channel === 'JASA_05B') {
            $isJasaCondition($query);
        }

        if (!empty($q)) {
            $query->where(function ($subQ) use ($q) {
                $subQ->where('id', 'LIKE', "%{$q}%")
                     ->orWhere('payment_allocation_id', 'LIKE', "%{$q}%")
                     ->orWhere('payment_intent_id', 'LIKE', "%{$q}%")
                     ->orWhere('customer_spay_account_id', 'LIKE', "%{$q}%")
                     ->orWhere('order_cancellation_event_id', 'LIKE', "%{$q}%")
                     ->orWhere('source_funding_reference', 'LIKE', "%{$q}%")
                     ->orWhereHas('paymentAllocation', function ($allocQ) use ($q) {
                         $allocQ->where('merchant_order_id', 'LIKE', "%{$q}%")
                                ->orWhere('customer_id', 'LIKE', "%{$q}%");
                     });
            });
        }

        $refunds = $query->paginate((int) $request->query('per_page', 20));

        // Compute summary metrics across all records in DB
        $allRefunds = RefundTransaction::with('paymentAllocation')->get();
        $totalCount = $allRefunds->count();
        $pendingProcessingCount = $allRefunds->whereIn('status', ['PENDING', 'PROCESSING'])->count();
        $succeededCount = $allRefunds->where('status', 'SUCCEEDED')->count();
        $failedCount = $allRefunds->where('status', 'FAILED')->count();
        $reversedCount = $allRefunds->where('status', 'REVERSED')->count();
        $totalCreditedNetIdr = (int) $allRefunds->where('status', 'SUCCEEDED')->sum('credited_amount_idr');
        $totalCreditedGrossIdr = (int) $allRefunds->whereIn('status', ['SUCCEEDED', 'REVERSED'])->sum('credited_amount_idr');

        $countBarang = 0;
        $countJasa = 0;
        foreach ($allRefunds as $item) {
            $orderId = $item->paymentAllocation?->merchant_order_id ?? '';
            $isJasa = str_contains($orderId, '-diagnosis') ||
                      str_contains($orderId, '-service_execution') ||
                      str_starts_with($orderId, 'SRV-') ||
                      str_contains($orderId, '-jasa');
            if ($isJasa) {
                $countJasa++;
            } else {
                $countBarang++;
            }
        }

        $summary = [
            'total_count' => $totalCount,
            'pending_processing_count' => $pendingProcessingCount,
            'succeeded_count' => $succeededCount,
            'failed_count' => $failedCount,
            'reversed_count' => $reversedCount,
            'total_credited_net_idr' => $totalCreditedNetIdr,
            'total_credited_gross_idr' => $totalCreditedGrossIdr,
            'count_all' => $totalCount,
            'count_barang_05a' => $countBarang,
            'count_jasa_05b' => $countJasa,
        ];

        $refunds->getCollection()->transform(function (RefundTransaction $r) {
            $alloc = $r->paymentAllocation;
            $arr = $r->toArray();
            $orderId = $alloc?->merchant_order_id ?? '';

            $isJasa = str_contains($orderId, '-diagnosis') ||
                      str_contains($orderId, '-service_execution') ||
                      str_starts_with($orderId, 'SRV-') ||
                      str_contains($orderId, '-jasa');

            $isAfterSales = ($r->refund_reason_scope === 'AFTER_SALES_07' ||
                str_starts_with((string) $r->order_cancellation_event_id, 'AS-REF-') ||
                str_starts_with((string) $r->source_funding_reference, 'case-'));

            $caseId = null;
            if ($isAfterSales) {
                $caseId = $r->source_funding_reference ??
                    str_replace('AS-REF-', '', (string) $r->order_cancellation_event_id);
            }

            $arr['merchant_order_id'] = $orderId ?: null;
            $arr['merchant_org_id'] = $alloc?->merchant_org_id;
            $arr['customer_id'] = $alloc?->customer_id ?? $r->customerSPayAccount?->owner_external_id;
            $arr['checkout_group_id'] = $alloc?->checkout?->checkout_group_id;
            $arr['product_subtotal_idr'] = $alloc?->product_subtotal_idr ?? 0;
            $arr['shipping_customer_idr'] = $alloc?->shipping_customer_idr ?? 0;
            $arr['app_fee_allocated_idr'] = $alloc?->app_fee_allocated_idr ?? 0;
            $arr['source_kind'] = $isJasa ? 'JASA_05B' : 'BARANG_05A';
            $arr['is_after_sales'] = $isAfterSales;
            $arr['case_id'] = $caseId;
            return $arr;
        });

        $response = $refunds->toArray();
        $response['summary'] = $summary;

        return ApiResponse::success($response);
    }

    public function showRefund(Request $request, string $id): JsonResponse
    {
        $refund = RefundTransaction::with(['paymentAllocation.checkout', 'customerSPayAccount', 'intent'])->find($id);

        if (!$refund) {
            return ApiResponse::error('NOT_FOUND', "Transaksi refund {$id} tidak ditemukan.", 404);
        }

        $alloc = $refund->paymentAllocation;
        $orderId = $alloc?->merchant_order_id ?? '';
        $isJasa = str_contains($orderId, '-diagnosis') ||
                  str_contains($orderId, '-service_execution') ||
                  str_starts_with($orderId, 'SRV-') ||
                  str_contains($orderId, '-jasa');

        $isAfterSales = ($refund->refund_reason_scope === 'AFTER_SALES_07' ||
            str_starts_with((string) $refund->order_cancellation_event_id, 'AS-REF-') ||
            str_starts_with((string) $refund->source_funding_reference, 'case-'));

        $caseId = $isAfterSales
            ? ($refund->source_funding_reference ?? str_replace('AS-REF-', '', (string) $refund->order_cancellation_event_id))
            : null;

        $movements = \App\Models\SPayMovement::where('source_type', 'RefundTransaction')
            ->where('source_id', $refund->id)
            ->get();

        $auditLogs = FinanceAuditLog::where('subject_type', 'RefundTransaction')
            ->where('subject_id', $refund->id)
            ->latest()
            ->get();

        $data = $refund->toArray();
        $data['merchant_order_id'] = $orderId ?: null;
        $data['merchant_org_id'] = $alloc?->merchant_org_id;
        $data['customer_id'] = $alloc?->customer_id ?? $refund->customerSPayAccount?->owner_external_id;
        $data['checkout_group_id'] = $alloc?->checkout?->checkout_group_id;
        $data['product_subtotal_idr'] = $alloc?->product_subtotal_idr ?? 0;
        $data['shipping_customer_idr'] = $alloc?->shipping_customer_idr ?? 0;
        $data['app_fee_allocated_idr'] = $alloc?->app_fee_allocated_idr ?? 0;
        $data['source_kind'] = $isJasa ? 'JASA_05B' : 'BARANG_05A';
        $data['is_after_sales'] = $isAfterSales;
        $data['case_id'] = $caseId;
        $data['movements'] = $movements;
        $data['audit_logs'] = $auditLogs;

        return ApiResponse::success($data);
    }

    public function withdrawals(Request $request): JsonResponse
    {
        $query = WithdrawalRequest::with(['bankDestination', 'spayAccount'])->latest();

        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('status', strtoupper($status));
            }
        }

        if ($ownerType = $request->query('owner_type')) {
            if (strtoupper($ownerType) !== 'ALL') {
                $query->whereHas('spayAccount', fn ($q) => $q->where('owner_type', strtoupper($ownerType)));
            }
        }

        if ($q = trim((string) $request->query('q', ''))) {
            $query->where(function ($sub) use ($q) {
                $sub->where('id', 'like', "%{$q}%")
                    ->orWhere('provider_reference', 'like', "%{$q}%")
                    ->orWhere('bank_transfer_reference', 'like', "%{$q}%")
                    ->orWhere('requested_by_user_id', 'like', "%{$q}%")
                    ->orWhereHas('spayAccount', fn ($acc) => $acc->where('owner_external_id', 'like', "%{$q}%"));
            });
        }

        $withdrawals = $query->paginate((int) $request->query('per_page', 20));
        $orgIds = $withdrawals->getCollection()
            ->filter(fn (WithdrawalRequest $w) => $w->spayAccount?->owner_type === 'MERCHANT_ORGANIZATION')
            ->map(fn (WithdrawalRequest $w) => (string) $w->spayAccount?->owner_external_id)
            ->filter()
            ->unique()
            ->values()
            ->all();
        $orgMetaMap = $this->resolveOrganizationMetaMap($orgIds, app(IdentityServiceClient::class));

        $withdrawals->getCollection()->transform(function (WithdrawalRequest $w) use ($orgMetaMap) {
            $arr = $w->toArray();
            $ownerType = $w->spayAccount?->owner_type;
            $ownerExternalId = (string) ($w->spayAccount?->owner_external_id ?? '');
            $meta = $this->formatOwnerRoleMeta($ownerType, $ownerExternalId, $orgMetaMap);
            $arr['owner_role_type'] = $meta['owner_role_type'];
            $arr['owner_role_label'] = $meta['owner_role_label'];
            $arr['owner_display_name'] = $meta['owner_display_name'];
            $arr['has_transfer_proof'] = !empty($w->transfer_proof_path);
            unset($arr['transfer_proof_path'], $arr['step_up_proof_reference']);
            return $arr;
        });

        return ApiResponse::success($withdrawals);
    }

    public function showWithdrawal(Request $request, string $id): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $withdrawal = WithdrawalRequest::with(['bankDestination', 'spayAccount', 'payoutEvents'])->find($id);
        if (!$withdrawal) {
            return ApiResponse::error('WITHDRAWAL_NOT_FOUND', 'Pengajuan pencairan tidak ditemukan.', 404);
        }

        $bank = $withdrawal->bankDestination;
        $arr = $withdrawal->toArray();
        $arr['has_transfer_proof'] = !empty($withdrawal->transfer_proof_path);
        unset($arr['transfer_proof_path'], $arr['step_up_proof_reference']);

        // Decrypt destination bank account ONLY for ADMIN_OPERATIONS performing manual transfer, with audit trail.
        if ($actor && $actor->isFinanceOps() && $bank) {
            $arr['bank_account_number_for_transfer'] = $bank->getDecryptedAccountNumber();
            $arr['bank_holder_name_for_transfer'] = $bank->account_holder_name_ciphertext
                ? (function () use ($bank) {
                    try {
                        return \Illuminate\Support\Facades\Crypt::decryptString($bank->account_holder_name_ciphertext);
                    } catch (\Throwable) {
                        return $bank->account_holder_name_masked;
                    }
                })()
                : $bank->account_holder_name_masked;

            FinanceAuditLog::create([
                'actor_user_id' => $actor->actorId,
                'actor_service' => 'finance-service',
                'action' => 'WITHDRAWAL_BANK_DETAILS_VIEWED',
                'subject_type' => 'WithdrawalRequest',
                'subject_id' => $withdrawal->id,
                'result' => 'SUCCESS',
            ]);
        }

        $arr['audit_logs'] = FinanceAuditLog::where('subject_type', 'WithdrawalRequest')
            ->where('subject_id', $withdrawal->id)
            ->latest()
            ->get();

        return ApiResponse::success($arr);
    }

    public function approveWithdrawal(Request $request, string $id, WithdrawalService $withdrawalService): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $validated = $request->validate([
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $withdrawal = $withdrawalService->approveWithdrawal($id, (string) ($actor?->actorId ?? 'ADMIN'), $validated['notes'] ?? null);

        return ApiResponse::success([
            'withdrawal_id' => $withdrawal->id,
            'status' => $withdrawal->status,
            'approved_at' => $withdrawal->approved_at?->toIso8601String(),
        ], 'Pengajuan penarikan berhasil disetujui. Saldo tetap dikunci sampai transfer dikonfirmasi.');
    }

    public function rejectWithdrawal(Request $request, string $id, WithdrawalService $withdrawalService): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:1000'],
        ]);

        $withdrawal = $withdrawalService->rejectWithdrawal($id, (string) ($actor?->actorId ?? 'ADMIN'), $validated['reason']);

        return ApiResponse::success([
            'withdrawal_id' => $withdrawal->id,
            'status' => $withdrawal->status,
            'rejected_at' => $withdrawal->rejected_at?->toIso8601String(),
            'rejection_reason' => $withdrawal->rejection_reason,
        ], 'Pengajuan penarikan ditolak dan saldo telah dikembalikan penuh.');
    }

    public function startProcessingWithdrawal(Request $request, string $id, WithdrawalService $withdrawalService): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $validated = $request->validate([
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $withdrawal = $withdrawalService->startProcessingWithdrawal($id, (string) ($actor?->actorId ?? 'ADMIN'), $validated['notes'] ?? null);

        return ApiResponse::success([
            'withdrawal_id' => $withdrawal->id,
            'status' => $withdrawal->status,
            'processing_at' => $withdrawal->processing_at?->toIso8601String(),
        ], 'Status pencairan diubah ke PROCESSING.');
    }

    public function completeWithdrawal(Request $request, string $id, WithdrawalService $withdrawalService): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $validated = $request->validate([
            'bank_transfer_reference' => ['required', 'string', 'min:3', 'max:120'],
            'actual_bank_fee_idr' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'transfer_proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $proofMeta = null;
        if ($request->hasFile('transfer_proof')) {
            $file = $request->file('transfer_proof');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'bin');
            $storedPath = 'withdrawal_proofs/' . $id . '/' . Str::ulid() . '.' . $ext;
            Storage::disk('local')->put($storedPath, file_get_contents($file->getRealPath()));
            $proofMeta = [
                'path' => $storedPath,
                'mime' => (string) $file->getMimeType(),
                'original_name' => (string) $file->getClientOriginalName(),
            ];
        }

        $withdrawal = $withdrawalService->completeManualWithdrawal(
            withdrawalId: $id,
            adminUserId: (string) ($actor?->actorId ?? 'ADMIN'),
            bankTransferReference: (string) $validated['bank_transfer_reference'],
            actualBankFeeIdr: isset($validated['actual_bank_fee_idr']) ? (int) $validated['actual_bank_fee_idr'] : null,
            proofMeta: $proofMeta,
            notes: $validated['notes'] ?? null,
        );

        return ApiResponse::success([
            'withdrawal_id' => $withdrawal->id,
            'status' => $withdrawal->status,
            'bank_transfer_reference' => $withdrawal->bank_transfer_reference,
            'net_to_bank_idr' => $withdrawal->net_to_bank_idr,
            'transfer_fee_idr' => $withdrawal->transfer_fee_idr,
            'actual_bank_fee_idr' => $withdrawal->actual_bank_fee_idr,
            'has_transfer_proof' => !empty($withdrawal->transfer_proof_path),
            'completed_at' => $withdrawal->completed_at?->toIso8601String(),
        ], 'Transfer manual berhasil dikonfirmasi dan saldo telah diselesaikan.');
    }

    public function failWithdrawal(Request $request, string $id, WithdrawalService $withdrawalService): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:1000'],
            'failure_code' => ['nullable', 'string', 'max:64'],
        ]);

        $withdrawal = $withdrawalService->failManualWithdrawal(
            $id,
            (string) ($actor?->actorId ?? 'ADMIN'),
            (string) $validated['reason'],
            $validated['failure_code'] ?? null
        );

        return ApiResponse::success([
            'withdrawal_id' => $withdrawal->id,
            'status' => $withdrawal->status,
            'failure_reason' => $withdrawal->failure_reason,
            'failed_at' => $withdrawal->failed_at?->toIso8601String(),
        ], 'Transfer gagal terverifikasi dan saldo telah dikembalikan penuh.');
    }

    public function downloadWithdrawalProof(Request $request, string $id)
    {
        $actor = AuthenticatedActor::fromRequest($request);
        if (!$actor) {
            return ApiResponse::error('UNAUTHENTICATED', 'Pengguna belum terautentikasi.', 401);
        }

        $withdrawal = WithdrawalRequest::with('spayAccount')->find($id);
        if (!$withdrawal || empty($withdrawal->transfer_proof_path)) {
            return ApiResponse::error('PROOF_NOT_FOUND', 'Bukti transfer tidak ditemukan.', 404);
        }

        $account = $withdrawal->spayAccount;
        $isOwner = $account && (
            ($account->owner_type === 'CUSTOMER' && $account->owner_external_id === $actor->actorId)
            || ($account->owner_type === 'MERCHANT_ORGANIZATION' && $account->owner_external_id === $actor->organizationId)
        );

        if (!$actor->isFinanceOps() && !$actor->isCeo() && !$isOwner) {
            return ApiResponse::error('FORBIDDEN', 'Anda tidak berhak mengunduh bukti transfer ini.', 403);
        }

        if (!Storage::disk('local')->exists($withdrawal->transfer_proof_path)) {
            return ApiResponse::error('PROOF_FILE_MISSING', 'File bukti transfer tidak tersedia di penyimpanan server.', 404);
        }

        return Storage::disk('local')->download(
            $withdrawal->transfer_proof_path,
            $withdrawal->transfer_proof_original_name ?: basename($withdrawal->transfer_proof_path),
            ['Content-Type' => $withdrawal->transfer_proof_mime ?: 'application/octet-stream']
        );
    }

    public function bankDestinations(Request $request): JsonResponse
    {
        $query = BankDestination::query()->latest();
        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('verification_status', strtoupper($status));
            }
        }
        if ($ownerType = $request->query('owner_type')) {
            if (strtoupper($ownerType) !== 'ALL') {
                $query->where('owner_type', strtoupper($ownerType));
            }
        }

        $banks = $query->paginate((int) $request->query('per_page', 30));
        $orgIds = $banks->getCollection()
            ->filter(fn (BankDestination $b) => $b->owner_type === 'MERCHANT_ORGANIZATION')
            ->map(fn (BankDestination $b) => (string) $b->owner_external_id)
            ->filter()
            ->unique()
            ->values()
            ->all();
        $orgMetaMap = $this->resolveOrganizationMetaMap($orgIds, app(IdentityServiceClient::class));

        $banks->getCollection()->transform(function (BankDestination $b) use ($orgMetaMap) {
            $meta = $this->formatOwnerRoleMeta($b->owner_type, (string) $b->owner_external_id, $orgMetaMap);
            return [
                'id' => $b->id,
                'owner_type' => $b->owner_type,
                'owner_id' => $b->owner_external_id,
                'owner_role_type' => $meta['owner_role_type'],
                'owner_role_label' => $meta['owner_role_label'],
                'owner_display_name' => $meta['owner_display_name'],
                'bank_code' => $b->bank_code,
                'account_last4' => $b->account_last4,
                'account_number_masked' => $b->account_last4 ? '•••• •••• ' . $b->account_last4 : '••••••••',
                'account_holder_name_masked' => $b->account_holder_name_masked,
                'verification_status' => $b->verification_status,
                'verification_method' => $b->verification_method,
                'verified_at' => $b->verified_at?->toIso8601String(),
                'verified_by_user_id' => $b->verified_by_user_id,
                'rejected_at' => $b->rejected_at?->toIso8601String(),
                'rejection_reason' => $b->rejection_reason,
                'created_at' => $b->created_at?->toIso8601String(),
            ];
        });

        return ApiResponse::success($banks);
    }

    /**
     * Resolve actual organization type (PROVIDER vs MERCHANT) and display name
     * from identity-service because finance tables historically use MERCHANT_ORGANIZATION
     * for both partner organization types.
     *
     * @param string[] $orgIds
     * @return array<string, array{type: string, display_name: string|null}>
     */
    private function resolveOrganizationMetaMap(array $orgIds, IdentityServiceClient $identityClient): array
    {
        $map = [];
        foreach ($orgIds as $orgId) {
            if ($orgId === '') {
                continue;
            }
            $cacheKey = 'fin_org_meta_' . $orgId;
            try {
                $cached = \Illuminate\Support\Facades\Cache::get($cacheKey);
                if (is_array($cached) && !empty($cached['type'])) {
                    $map[$orgId] = $cached;
                    continue;
                }
            } catch (\Throwable) {
                // ignore cache read errors
            }

            $profile = $identityClient->getOrganizationPublicProfile($orgId);
            if (is_array($profile) && !empty($profile['type'])) {
                $entry = [
                    'type' => strtoupper((string) $profile['type']),
                    'display_name' => isset($profile['display_name']) ? (string) $profile['display_name'] : null,
                ];
                $map[$orgId] = $entry;
                try {
                    \Illuminate\Support\Facades\Cache::put($cacheKey, $entry, 300);
                } catch (\Throwable) {
                    // ignore cache write errors
                }
            }
        }
        return $map;
    }

    /**
     * @param array<string, array{type: string, display_name: string|null}> $orgMetaMap
     * @return array{owner_role_type: string, owner_role_label: string, owner_display_name: string|null}
     */
    private function formatOwnerRoleMeta(?string $ownerType, string $ownerExternalId, array $orgMetaMap): array
    {
        if ($ownerType === 'CUSTOMER') {
            return [
                'owner_role_type' => 'CUSTOMER',
                'owner_role_label' => 'Pelanggan',
                'owner_display_name' => null,
            ];
        }

        if ($ownerType === 'MERCHANT_ORGANIZATION') {
            $org = $orgMetaMap[$ownerExternalId] ?? null;
            if ($org && ($org['type'] === 'PROVIDER' || $org['type'] === 'SERVICE_PROVIDER')) {
                return [
                    'owner_role_type' => 'PROVIDER',
                    'owner_role_label' => 'Provider Jasa',
                    'owner_display_name' => $org['display_name'],
                ];
            }
            if ($org && $org['type'] === 'MERCHANT') {
                return [
                    'owner_role_type' => 'MERCHANT',
                    'owner_role_label' => 'Merchant',
                    'owner_display_name' => $org['display_name'],
                ];
            }
            return [
                'owner_role_type' => 'PARTNER_ORG',
                'owner_role_label' => 'Mitra Organisasi',
                'owner_display_name' => null,
            ];
        }

        return [
            'owner_role_type' => (string) ($ownerType ?: 'UNKNOWN'),
            'owner_role_label' => (string) ($ownerType ?: 'Pengguna'),
            'owner_display_name' => null,
        ];
    }

    public function verifyBankDestination(Request $request, string $id): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $bank = BankDestination::find($id);
        if (!$bank) {
            return ApiResponse::error('BANK_DESTINATION_NOT_FOUND', 'Rekening bank tidak ditemukan.', 404);
        }
        if (empty($bank->account_number_ciphertext) || empty($bank->bank_code) || empty($bank->account_holder_name_ciphertext)) {
            return ApiResponse::error('INVALID_BANK_DESTINATION', 'Data rekening bank tidak lengkap untuk diverifikasi.', 422);
        }

        $bank->update([
            'verification_status' => 'VERIFIED',
            'verification_method' => 'MANUAL_ADMIN',
            'verified_at' => now(),
            'verified_by_user_id' => $actor?->actorId,
            'rejected_at' => null,
            'rejected_by_user_id' => null,
            'rejection_reason' => null,
        ]);

        FinanceAuditLog::create([
            'actor_user_id' => $actor?->actorId,
            'actor_service' => 'finance-service',
            'action' => 'BANK_DESTINATION_VERIFIED_MANUAL',
            'subject_type' => 'BankDestination',
            'subject_id' => $bank->id,
            'result' => 'SUCCESS',
            'after_state' => ['verification_status' => 'VERIFIED', 'verification_method' => 'MANUAL_ADMIN'],
        ]);

        return ApiResponse::success([
            'id' => $bank->id,
            'verification_status' => $bank->verification_status,
            'verification_method' => $bank->verification_method,
            'verified_at' => $bank->verified_at?->toIso8601String(),
        ], 'Rekening bank berhasil diverifikasi secara manual.');
    }

    public function rejectBankDestination(Request $request, string $id): JsonResponse
    {
        $actor = AuthenticatedActor::fromRequest($request);
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);
        $bank = BankDestination::find($id);
        if (!$bank) {
            return ApiResponse::error('BANK_DESTINATION_NOT_FOUND', 'Rekening bank tidak ditemukan.', 404);
        }

        $bank->update([
            'verification_status' => 'REJECTED',
            'verification_method' => 'MANUAL_ADMIN',
            'rejected_at' => now(),
            'rejected_by_user_id' => $actor?->actorId,
            'rejection_reason' => trim((string) $validated['reason']),
        ]);

        FinanceAuditLog::create([
            'actor_user_id' => $actor?->actorId,
            'actor_service' => 'finance-service',
            'action' => 'BANK_DESTINATION_REJECTED_MANUAL',
            'subject_type' => 'BankDestination',
            'subject_id' => $bank->id,
            'result' => 'SUCCESS',
            'after_state' => ['verification_status' => 'REJECTED', 'rejection_reason' => $bank->rejection_reason],
        ]);

        return ApiResponse::success([
            'id' => $bank->id,
            'verification_status' => $bank->verification_status,
            'rejection_reason' => $bank->rejection_reason,
        ], 'Rekening bank ditolak.');
    }

    public function reconciliation(Request $request): JsonResponse
    {
        $totalDebit = (int) LedgerLine::where('entry_side', 'DEBIT')->sum('amount_idr');
        $totalCredit = (int) LedgerLine::where('entry_side', 'CREDIT')->sum('amount_idr');

        $isBalanced = ($totalDebit === $totalCredit);

        $totalPaidPayments = (int) PaymentIntent::where('status', 'PAID')->sum('amount_idr');
        $totalMaturedReleased = (int) HeldOrderFund::where('status', 'RELEASED_TO_SPAY')->sum('merchant_entitlement_idr');
        $totalHeldNow = (int) HeldOrderFund::whereIn('status', ['HELD', 'HOLD_BLOCKED'])->sum('gross_held_idr');
        $totalRefundsSucceeded = (int) RefundTransaction::where('status', 'SUCCEEDED')->sum('credited_amount_idr');
        $totalRefundExceptions = (int) RefundTransaction::whereNotNull('exception_status')->count();
        $totalRefundShortfall = (int) RefundTransaction::sum('shortfall_amount_idr');
        $totalWithdrawalsCompleted = (int) WithdrawalRequest::where('status', 'SUCCEEDED')->where('is_mock', false)->sum('requested_amount_idr');
        $totalWithdrawalsMockCompleted = (int) WithdrawalRequest::where('status', 'SUCCEEDED')->where('is_mock', true)->sum('requested_amount_idr');
        $totalWithdrawalAdminFees = (int) WithdrawalRequest::where('status', 'SUCCEEDED')->where('is_mock', false)->sum('transfer_fee_idr');
        $totalActualBankFees = (int) WithdrawalRequest::where('status', 'SUCCEEDED')->where('is_mock', false)->sum('actual_bank_fee_idr');
        $totalCustomerLiability = (int) \App\Models\SPayAccount::where('owner_type', 'CUSTOMER')->sum(DB::raw('available_idr + withdrawal_locked_idr'));
        $totalPartnerLiability = (int) \App\Models\SPayAccount::where('owner_type', 'MERCHANT_ORGANIZATION')->sum(DB::raw('available_idr + withdrawal_locked_idr'));

        return ApiResponse::success([
            'is_double_entry_balanced' => $isBalanced,
            'total_debit_idr' => $totalDebit,
            'total_credit_idr' => $totalCredit,
            'discrepancy_idr' => abs($totalDebit - $totalCredit),
            'metrics' => [
                'total_paid_payments_idr' => $totalPaidPayments,
                'total_held_escrow_idr' => $totalHeldNow,
                'total_matured_held_released_idr' => $totalMaturedReleased,
                'total_refunds_succeeded_idr' => $totalRefundsSucceeded,
                'total_refund_exceptions' => $totalRefundExceptions,
                'total_refund_shortfall_idr' => $totalRefundShortfall,
                'total_withdrawals_completed_idr' => $totalWithdrawalsCompleted,
                'total_withdrawals_mock_completed_idr' => $totalWithdrawalsMockCompleted,
                'total_withdrawal_admin_fees_idr' => $totalWithdrawalAdminFees,
                'total_actual_bank_fees_idr' => $totalActualBankFees,
                'total_customer_spay_liability_idr' => $totalCustomerLiability,
                'total_partner_spay_liability_idr' => $totalPartnerLiability,
            ],
            'audit_status' => $isBalanced ? ($totalRefundExceptions > 0 ? 'BALANCED_WITH_EXCEPTIONS' : 'CLEAN_AND_BALANCED') : 'IMBALANCE_DETECTED',
        ]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $query = FinanceAuditLog::latest();

        if ($event = $request->query('event')) {
            $query->where('action', $event);
        }

        if ($entityType = $request->query('entity_type')) {
            $query->where('subject_type', $entityType);
        }

        $logs = $query->paginate((int) $request->query('per_page', 25));

        return ApiResponse::success($logs);
    }
}

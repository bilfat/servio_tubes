<?php

declare(strict_types=1);

namespace App\Domain\Finance\Payments;

use App\Domain\Finance\Integration\OutboxDispatcherService;
use App\Domain\Finance\Notifications\NotificationClient;
use App\Models\FinanceAuditLog;
use App\Models\HeldOrderFund;
use App\Models\LedgerJournal;
use App\Models\LedgerLine;
use App\Models\OutboxEvent;
use App\Models\PaymentEvent;
use App\Models\PaymentIntent;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PaymentVerificationService
{
    public function verifyFromGateway(
        PaymentIntent $intent,
        string $outcome,
        string $providerEventId,
        ?int $reportedAmountIdr = null,
        ?array $rawPayload = null,
        ?string $actorUserId = null
    ): PaymentIntent {
        $normalizedOutcome = strtoupper(trim($outcome));
        if (!in_array($normalizedOutcome, ['PAID', 'SUCCESS', 'FAILED', 'EXPIRED', 'CANCELLED'], true)) {
            return $intent->load('checkout.paymentAllocations');
        }

        return $this->processOutcome(
            paymentIdentifier: $intent->id,
            outcome: $normalizedOutcome,
            providerEventId: $providerEventId,
            reportedAmountIdr: $reportedAmountIdr,
            providerName: $intent->provider ?: 'DOKU',
            rawPayload: $rawPayload,
            actorUserId: $actorUserId
        );
    }

    /**
     * Authoritative FluxPay verification handling dynamic method selection, fee_bearer
     * (MERCHANT vs CUSTOMER), net settlement, cancellation, and late payment recording.
     *
     * @param array{
     *   provider_transaction_id?: string|null,
     *   order_amount_idr?: int|null,
     *   fee_idr?: int|null,
     *   total_payment_idr?: int|null,
     *   net_amount_idr?: int|null,
     *   fee_bearer?: string|null,
     *   selected_method?: string|null
     * } $fluxpayData
     */
    public function verifyFromFluxPay(
        PaymentIntent $intent,
        string $outcome,
        string $providerEventId,
        array $fluxpayData,
        ?array $rawPayload = null,
        ?string $actorUserId = null
    ): PaymentIntent {
        $normalizedOutcome = strtoupper(trim($outcome));
        if (!in_array($normalizedOutcome, ['PAID', 'SUCCESS', 'FAILED', 'EXPIRED', 'CANCELLED'], true)) {
            return $intent->load('checkout.paymentAllocations');
        }

        $isPaid = in_array($normalizedOutcome, ['PAID', 'SUCCESS'], true);
        $isCancelled = ($normalizedOutcome === 'CANCELLED');
        $justTransitionedToPaid = false;
        $transitionedOutcome = null;
        $latePaymentMessage = null;
        $isLateConflict = false;

        $updatedIntent = DB::transaction(function () use (
            $intent,
            $normalizedOutcome,
            $isPaid,
            $isCancelled,
            $providerEventId,
            $fluxpayData,
            $rawPayload,
            $actorUserId,
            &$justTransitionedToPaid,
            &$transitionedOutcome,
            &$latePaymentMessage,
            &$isLateConflict
        ) {
            /** @var PaymentIntent|null $locked */
            $locked = PaymentIntent::with('checkout.paymentAllocations')
                ->where('id', $intent->id)
                ->lockForUpdate()
                ->first();

            if (!$locked) {
                throw new HttpException(404, 'Tagihan pembayaran tidak ditemukan.');
            }

            // Idempotency: deduplicate identical FluxPay event ID
            if (PaymentEvent::where('provider', 'FLUXPAY')->where('provider_event_id', $providerEventId)->exists()) {
                return $locked;
            }

            $baseAmountIdr = $locked->base_amount_idr > 0
                ? (int) $locked->base_amount_idr
                : (int) $locked->amount_idr;

            $orderAmount = $fluxpayData['order_amount_idr'] ?? null;
            $feeIdr = max(0, (int) ($fluxpayData['fee_idr'] ?? 0));
            $feeBearer = strtoupper((string) ($fluxpayData['fee_bearer'] ?? $locked->fee_bearer ?? 'MERCHANT'));
            if (!in_array($feeBearer, ['MERCHANT', 'CUSTOMER'], true)) {
                $feeBearer = 'MERCHANT';
            }
            $totalPayment = $fluxpayData['total_payment_idr'] ?? ($feeBearer === 'CUSTOMER' ? ($baseAmountIdr + $feeIdr) : $baseAmountIdr);
            $netAmount = $fluxpayData['net_amount_idr'] ?? ($feeBearer === 'MERCHANT' ? max(0, $baseAmountIdr - $feeIdr) : $baseAmountIdr);
            $selectedMethod = !empty($fluxpayData['selected_method']) ? strtolower((string) $fluxpayData['selected_method']) : null;
            $txId = !empty($fluxpayData['provider_transaction_id']) ? (string) $fluxpayData['provider_transaction_id'] : $locked->provider_transaction_id;

            // Validate order principal amount (Servio base order amount MUST match FluxPay `amount`)
            if ($orderAmount !== null && (int) $orderAmount !== $baseAmountIdr) {
                PaymentEvent::create([
                    'payment_intent_id' => $locked->id,
                    'provider' => 'FLUXPAY',
                    'provider_event_id' => $providerEventId,
                    'event_type' => 'PAYMENT_INVALID_AMOUNT',
                    'reported_amount_idr' => (int) $orderAmount,
                    'received_at' => now(),
                    'validation_result' => 'AMOUNT_MISMATCH',
                    'payload' => $rawPayload ?? ['expected_base' => $baseAmountIdr, 'reported_amount' => $orderAmount],
                ]);
                throw new HttpException(422, 'Nominal order FluxPay tidak sesuai dengan tagihan Servio.');
            }

            // Already PAID -> strictly idempotent, never downgrade
            if ($locked->status === 'PAID') {
                if ($isPaid) {
                    OutboxEvent::firstOrCreate([
                        'event_type' => 'finance.payment.confirmed.v1',
                        'aggregate_type' => 'PaymentIntent',
                        'aggregate_id' => $locked->id,
                    ], [
                        'payload' => [
                            'checkout_group_id' => $locked->checkout?->checkout_group_id,
                            'payment_id' => $locked->id,
                            'amount_idr' => $baseAmountIdr,
                            'gross_paid_idr' => $locked->amount_idr,
                            'gateway_fee_idr' => (int) ($locked->gateway_fee_idr ?? 0),
                            'fee_bearer' => $locked->fee_bearer,
                            'net_settlement_idr' => $locked->net_settlement_idr,
                            'provider' => 'FLUXPAY',
                            'currency' => $locked->currency,
                            'paid_at' => ($locked->paid_at ?? now())->toIso8601String(),
                            'merchant_order_ids' => $locked->checkout?->paymentAllocations?->pluck('merchant_order_id')->filter()->values()->all() ?? [],
                        ],
                    ]);
                }
                return $locked;
            }

            // Late payment protection: VA / retail paid AFTER intent expired or cancelled
            if ($isPaid && in_array($locked->status, ['CANCELLED', 'VOIDED', 'EXPIRED', 'FAILED'], true)) {
                PaymentEvent::create([
                    'payment_intent_id' => $locked->id,
                    'provider' => 'FLUXPAY',
                    'provider_event_id' => $providerEventId,
                    'event_type' => 'PAYMENT_LATE_RECEIVED',
                    'reported_amount_idr' => (int) $totalPayment,
                    'received_at' => now(),
                    'validation_result' => 'LATE_PAYMENT',
                    'payload' => $rawPayload ?? $fluxpayData,
                ]);
                $isLateConflict = true;
                $latePaymentMessage = "Pembayaran terlambat diterima dari FluxPay pada tagihan berstatus {$locked->status}. Tercatat untuk rekonsiliasi manual tanpa duplikasi escrow.";
                return $locked;
            }

            // Update instruction snapshot with actual selected method & fees when available
            $instruction = is_array($locked->instruction_payload) ? $locked->instruction_payload : [];
            if ($selectedMethod !== null) {
                $instruction['selected_method'] = $selectedMethod;
            }
            $instruction['fee_idr'] = $feeIdr;
            $instruction['total_payment_idr'] = (int) $totalPayment;
            $instruction['net_amount_idr'] = (int) $netAmount;
            $instruction['fee_bearer'] = $feeBearer;

            $feeSnapshot = is_array($locked->gateway_fee_snapshot) ? $locked->gateway_fee_snapshot : [];
            $feeSnapshot = array_merge($feeSnapshot, [
                'provider' => 'FLUXPAY',
                'fee_bearer' => $feeBearer,
                'selected_method' => $selectedMethod ?? ($feeSnapshot['selected_method'] ?? null),
                'base_amount_idr' => $baseAmountIdr,
                'gateway_fee_idr' => $feeIdr,
                'total_amount_idr' => (int) $totalPayment,
                'net_settlement_idr' => (int) $netAmount,
            ]);

            if ($isCancelled) {
                if (in_array($locked->status, ['PENDING'], true)) {
                    $locked->update([
                        'status' => 'CANCELLED',
                        'is_active' => false,
                        'provider_transaction_id' => $txId,
                        'last_provider_event_id' => $providerEventId,
                        'instruction_payload' => $instruction,
                        'gateway_raw_response' => $rawPayload ?? $locked->gateway_raw_response,
                    ]);
                    $transitionedOutcome = 'CANCELLED';
                }

                PaymentEvent::create([
                    'payment_intent_id' => $locked->id,
                    'provider' => 'FLUXPAY',
                    'provider_event_id' => $providerEventId,
                    'event_type' => 'PAYMENT_CANCELLED',
                    'reported_amount_idr' => $orderAmount ?? $baseAmountIdr,
                    'received_at' => now(),
                    'validation_result' => 'CANCELLED',
                    'payload' => $rawPayload ?? $fluxpayData,
                ]);
                return $locked;
            }

            if ($normalizedOutcome === 'EXPIRED' || $normalizedOutcome === 'FAILED') {
                $targetStatus = $normalizedOutcome;
                $locked->update([
                    'status' => $targetStatus,
                    'is_active' => false,
                    'provider_transaction_id' => $txId,
                    'last_provider_event_id' => $providerEventId,
                    'instruction_payload' => $instruction,
                    'gateway_raw_response' => $rawPayload ?? $locked->gateway_raw_response,
                ]);
                $transitionedOutcome = $targetStatus;

                // Keep checkout business deadline separate from 30-minute FluxPay link expiry!
                // Only mark checkout FAILED on explicit provider failure; on 30-min link EXPIRED,
                // keep checkout eligible for issuing a new link until the 6h business deadline passes.
                $checkout = $locked->checkout;
                $checkoutDeadline = $checkout
                    ? ($checkout->quoted_at ?? $checkout->created_at ?? now())
                        ->copy()
                        ->addHours((int) config('finance.payment_expiry_hours', 6))
                    : null;

                if ($targetStatus === 'FAILED') {
                    $checkout?->update(['status' => 'FAILED']);
                    OutboxEvent::create([
                        'event_type' => 'finance.payment.failed.v1',
                        'aggregate_type' => 'PaymentIntent',
                        'aggregate_id' => $locked->id,
                        'payload' => [
                            'checkout_group_id' => $checkout?->checkout_group_id,
                            'payment_id' => $locked->id,
                            'provider' => 'FLUXPAY',
                            'status' => 'FAILED',
                        ],
                    ]);
                } elseif ($checkoutDeadline !== null && now()->gte($checkoutDeadline)) {
                    $checkout?->update(['status' => 'EXPIRED']);
                    OutboxEvent::create([
                        'event_type' => 'finance.payment.expired.v1',
                        'aggregate_type' => 'PaymentIntent',
                        'aggregate_id' => $locked->id,
                        'payload' => [
                            'checkout_group_id' => $checkout?->checkout_group_id,
                            'payment_id' => $locked->id,
                            'provider' => 'FLUXPAY',
                            'status' => 'EXPIRED',
                        ],
                    ]);
                }

                PaymentEvent::create([
                    'payment_intent_id' => $locked->id,
                    'provider' => 'FLUXPAY',
                    'provider_event_id' => $providerEventId,
                    'event_type' => $targetStatus === 'EXPIRED' ? 'PAYMENT_EXPIRED' : 'PAYMENT_FAILED',
                    'reported_amount_idr' => $orderAmount ?? $baseAmountIdr,
                    'received_at' => now(),
                    'validation_result' => $targetStatus,
                    'payload' => $rawPayload ?? $fluxpayData,
                ]);
                return $locked;
            }

            // Atomic PAID settlement with exact FluxPay fee_bearer double-entry ledger
            $paidAt = now();
            $effectiveChannel = $selectedMethod ? strtoupper($selectedMethod) : ($locked->channel_code ?: 'HOSTED_CHECKOUT');
            $locked->update([
                'status' => 'PAID',
                'paid_at' => $paidAt,
                'is_active' => false,
                'provider_transaction_id' => $txId,
                'channel_code' => $effectiveChannel,
                'amount_idr' => (int) $totalPayment,
                'base_amount_idr' => $baseAmountIdr,
                'gateway_fee_idr' => $feeIdr,
                'fee_bearer' => $feeBearer,
                'net_settlement_idr' => (int) $netAmount,
                'gateway_fee_snapshot' => $feeSnapshot,
                'instruction_payload' => $instruction,
                'last_provider_event_id' => $providerEventId,
                'gateway_raw_response' => $rawPayload ?? $locked->gateway_raw_response,
            ]);

            $locked->checkout?->update(['status' => 'PAID']);
            $justTransitionedToPaid = true;
            $transitionedOutcome = 'PAID';

            PaymentEvent::create([
                'payment_intent_id' => $locked->id,
                'provider' => 'FLUXPAY',
                'provider_event_id' => $providerEventId,
                'event_type' => 'PAYMENT_PAID',
                'reported_amount_idr' => (int) $totalPayment,
                'provider_occurred_at' => $paidAt,
                'received_at' => $paidAt,
                'validation_result' => 'VALID',
                'payload' => $rawPayload ?? $fluxpayData,
            ]);

            $merchantOrderIds = [];
            $totalPlatformSubsidy = 0;
            $totalGrossHeld = 0;

            foreach ($locked->checkout->paymentAllocations as $alloc) {
                $alloc->update(['status' => 'PAID']);
                $merchantOrderIds[] = $alloc->merchant_order_id;

                $allocFeeSnapshot = $alloc->fee_snapshot ?? [];
                $discountBearer = $allocFeeSnapshot['discount_bearer'] ?? 'MERCHANT';
                $discountAmount = (int) ($alloc->discount_allocated_idr ?? 0);

                $grossHeldForOrder = (int) $alloc->customer_total_idr;
                if ($discountBearer === 'PLATFORM' && $discountAmount > 0) {
                    $grossHeldForOrder += $discountAmount;
                    $totalPlatformSubsidy += $discountAmount;
                }
                $totalGrossHeld += $grossHeldForOrder;

                HeldOrderFund::firstOrCreate(
                    ['payment_allocation_id' => $alloc->id],
                    [
                        'status' => 'HELD',
                        'gross_held_idr' => $grossHeldForOrder,
                        'merchant_entitlement_idr' => $alloc->merchant_net_entitlement_idr,
                    ]
                );
            }

            // Strictly balanced double-entry journal:
            // - fee_bearer = MERCHANT:
            //     DR GATEWAY_PROVIDER_CLEARING (net_amount)
            //     DR GATEWAY_FEE_EXPENSE       (fee)   [if fee > 0]
            //     DR PLATFORM_PROMO_EXPENSE    (subsidy) [if subsidy > 0]
            //     CR ORDER_FUNDS_HELD          (base_amount + subsidy)  -> partner entitlement preserved!
            // - fee_bearer = CUSTOMER:
            //     DR GATEWAY_PROVIDER_CLEARING (total_payment = base + fee)
            //     DR PLATFORM_PROMO_EXPENSE    (subsidy) [if subsidy > 0]
            //     CR ORDER_FUNDS_HELD          (base_amount + subsidy)
            //     CR GATEWAY_FEE_CLEARING      (fee)   [if fee > 0]
            $journal = LedgerJournal::create([
                'journal_type' => 'PAYMENT_SETTLEMENT',
                'source_type' => 'PaymentIntent',
                'source_id' => $locked->id,
                'payment_intent_id' => $locked->id,
                'currency' => $locked->currency,
                'posted_at' => $paidAt,
                'description' => 'Pembayaran FluxPay checkout ' . $locked->checkout->checkout_group_id . " lunas (fee_bearer={$feeBearer})",
            ]);

            if ($feeBearer === 'MERCHANT') {
                $netDebit = max(0, $baseAmountIdr - $feeIdr);
                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'GATEWAY_PROVIDER_CLEARING',
                    'entry_side' => 'DEBIT',
                    'amount_idr' => $netDebit,
                ]);
                if ($feeIdr > 0) {
                    LedgerLine::create([
                        'ledger_journal_id' => $journal->id,
                        'account_code' => 'GATEWAY_FEE_EXPENSE',
                        'entry_side' => 'DEBIT',
                        'amount_idr' => $feeIdr,
                    ]);
                }
            } else {
                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'GATEWAY_PROVIDER_CLEARING',
                    'entry_side' => 'DEBIT',
                    'amount_idr' => $baseAmountIdr + $feeIdr,
                ]);
            }

            if ($totalPlatformSubsidy > 0) {
                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'PLATFORM_PROMO_EXPENSE',
                    'entry_side' => 'DEBIT',
                    'amount_idr' => $totalPlatformSubsidy,
                ]);
            }

            LedgerLine::create([
                'ledger_journal_id' => $journal->id,
                'account_code' => 'ORDER_FUNDS_HELD',
                'entry_side' => 'CREDIT',
                'amount_idr' => $totalGrossHeld,
            ]);

            if ($feeBearer === 'CUSTOMER' && $feeIdr > 0) {
                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'GATEWAY_FEE_CLEARING',
                    'entry_side' => 'CREDIT',
                    'amount_idr' => $feeIdr,
                ]);
            }

            OutboxEvent::create([
                'event_type' => 'finance.payment.confirmed.v1',
                'aggregate_type' => 'PaymentIntent',
                'aggregate_id' => $locked->id,
                'payload' => [
                    'checkout_group_id' => $locked->checkout->checkout_group_id,
                    'payment_id' => $locked->id,
                    'amount_idr' => $baseAmountIdr,
                    'gross_paid_idr' => (int) $totalPayment,
                    'gateway_fee_idr' => $feeIdr,
                    'fee_bearer' => $feeBearer,
                    'net_settlement_idr' => (int) $netAmount,
                    'provider' => 'FLUXPAY',
                    'provider_transaction_id' => $txId,
                    'currency' => $locked->currency,
                    'paid_at' => $paidAt->toIso8601String(),
                    'merchant_order_ids' => $merchantOrderIds,
                ],
            ]);

            FinanceAuditLog::create([
                'actor_user_id' => $actorUserId ?? 'FLUXPAY_GATEWAY',
                'actor_service' => 'finance-service',
                'action' => 'PAYMENT_GATEWAY_SETTLED',
                'subject_type' => 'PaymentIntent',
                'subject_id' => $locked->id,
                'result' => 'SUCCESS',
                'after_state' => [
                    'status' => 'PAID',
                    'provider' => 'FLUXPAY',
                    'provider_transaction_id' => $txId,
                    'base_amount_idr' => $baseAmountIdr,
                    'gateway_fee_idr' => $feeIdr,
                    'fee_bearer' => $feeBearer,
                    'total_payment_idr' => (int) $totalPayment,
                    'net_settlement_idr' => (int) $netAmount,
                    'selected_method' => $selectedMethod,
                ],
            ]);

            return $locked;
        }, 3);

        if ($isLateConflict) {
            throw new HttpException(409, $latePaymentMessage ?? 'Pembayaran terlambat terdeteksi dan dicatat untuk rekonsiliasi.');
        }

        if ($transitionedOutcome !== null && in_array($transitionedOutcome, ['PAID', 'FAILED', 'EXPIRED'], true)) {
            $this->dispatchPaymentNotification($updatedIntent, $transitionedOutcome);
        }

        try {
            app(OutboxDispatcherService::class)->dispatchPendingEvents();
        } catch (\Throwable $e) {
            Log::warning('PaymentVerificationService(FluxPay): Outbox dispatch deferred: ' . $e->getMessage());
        }

        if ($justTransitionedToPaid) {
            try {
                app(PaymentReceiptDispatcher::class)->dispatchForIntent($updatedIntent);
            } catch (\Throwable $e) {
                Log::warning('PaymentVerificationService(FluxPay): Receipt dispatch deferred: ' . $e->getMessage());
            }
        }

        return $updatedIntent->fresh(['checkout.paymentAllocations']) ?? $updatedIntent;
    }

    private function processOutcome(
        string $paymentIdentifier,
        string $outcome,
        string $providerEventId,
        ?int $reportedAmountIdr,
        string $providerName,
        ?array $rawPayload,
        ?string $actorUserId
    ): PaymentIntent {
        $isExpired = false;
        $expiredMessage = null;
        $justTransitionedToPaid = false;
        $transitionedOutcome = null;

        $intent = DB::transaction(function () use (
            $paymentIdentifier,
            $outcome,
            $providerEventId,
            $reportedAmountIdr,
            $providerName,
            $rawPayload,
            $actorUserId,
            &$isExpired,
            &$expiredMessage,
            &$justTransitionedToPaid,
            &$transitionedOutcome
        ) {
            /** @var PaymentIntent|null $intent */
            $cleanId = ltrim($paymentIdentifier, '#');
            $cleanNoDiag = preg_replace('/^INV-(DIAG|EXEC)-/', '', $cleanId);

            $orderJasaId = null;
            try {
                $orderJasaId = \App\Support\UnifiedTables::table('order_jasa', 'service_orders')
                    ->where('order_no', $cleanNoDiag)
                    ->orWhere('order_no', $cleanId)
                    ->orWhere('order_no', $paymentIdentifier)
                    ->value('id');
            } catch (\Throwable) {}

            $intent = PaymentIntent::where('id', $paymentIdentifier)
                ->orWhere('id', $cleanId)
                ->orWhere('provider_reference', $paymentIdentifier)
                ->orWhere('provider_reference', $cleanId)
                ->orWhere('finance_checkout_id', $paymentIdentifier)
                ->orWhere('finance_checkout_id', $cleanId)
                ->orWhereHas('checkout', function ($q) use ($paymentIdentifier, $cleanId, $cleanNoDiag, $orderJasaId) {
                    $q->where('checkout_group_id', $paymentIdentifier)
                      ->orWhere('checkout_group_id', $cleanId)
                      ->orWhere('checkout_group_id', 'like', "%{$cleanId}%")
                      ->orWhere('checkout_group_id', 'like', "%{$cleanNoDiag}%");
                    if ($orderJasaId) {
                        $q->orWhere('checkout_group_id', 'like', "%{$orderJasaId}%");
                    }
                })
                ->orWhereHas('checkout.paymentAllocations', function ($q) use ($paymentIdentifier, $cleanId, $cleanNoDiag, $orderJasaId) {
                    $q->where('merchant_order_id', $paymentIdentifier)
                      ->orWhere('merchant_order_id', $cleanId)
                      ->orWhere('merchant_order_id', 'like', "%{$cleanId}%")
                      ->orWhere('merchant_order_id', 'like', "%{$cleanNoDiag}%");
                    if ($orderJasaId) {
                        $q->orWhere('merchant_order_id', 'like', "%{$orderJasaId}%");
                    }
                })
                ->lockForUpdate()
                ->first();

            if (!$intent) {
                throw new HttpException(404, 'Tagihan pembayaran tidak ditemukan.');
            }

            $effectiveProvider = $intent->provider ?: $providerName;
            $isSuccess = in_array($outcome, ['SUCCESS', 'PAID'], true);

            // Deduplicate identical provider event under lock
            $existingEvent = PaymentEvent::where('payment_intent_id', $intent->id)
                ->where('provider_event_id', $providerEventId)
                ->first();

            if ($existingEvent) {
                return $intent->load('checkout.paymentAllocations');
            }

            $baseAmountIdr = $intent->base_amount_idr > 0
                ? (int) $intent->base_amount_idr
                : max(0, (int) $intent->amount_idr - (int) ($intent->gateway_fee_idr ?? 0));
            $gatewayFeeIdr = (int) ($intent->gateway_fee_idr ?? 0);

            // Already PAID -> strictly idempotent, never downgrade
            if ($intent->status === 'PAID') {
                if ($isSuccess) {
                    OutboxEvent::firstOrCreate([
                        'event_type' => 'finance.payment.confirmed.v1',
                        'aggregate_type' => 'PaymentIntent',
                        'aggregate_id' => $intent->id,
                    ], [
                        'payload' => [
                            'checkout_group_id' => $intent->checkout?->checkout_group_id,
                            'payment_id' => $intent->id,
                            'amount_idr' => $baseAmountIdr,
                            'gross_paid_idr' => $intent->amount_idr,
                            'gateway_fee_idr' => $gatewayFeeIdr,
                            'currency' => $intent->currency,
                            'paid_at' => ($intent->paid_at ?? now())->toIso8601String(),
                            'merchant_order_ids' => $intent->checkout?->paymentAllocations?->pluck('merchant_order_id')->filter()->values()->all() ?? [],
                        ],
                    ]);
                }
                return $intent->load('checkout.paymentAllocations');
            }

            if ($intent->status === 'FAILED') {
                if ($isSuccess) {
                    throw new HttpException(409, 'Pembayaran ditolak: tagihan telah berstatus FAILED dan tidak dapat diubah menjadi PAID.');
                }
                return $intent->load('checkout.paymentAllocations');
            }

            if (in_array($intent->status, ['CANCELLED', 'VOIDED'], true)) {
                if ($isSuccess) {
                    throw new HttpException(409, 'Pembayaran ditolak: tagihan telah dibatalkan (VOIDED/CANCELLED) dan tidak dapat dibayar.');
                }
                return $intent->load('checkout.paymentAllocations');
            }

            // Explicit EXPIRED outcome from gateway OR local timestamp expiry
            if ($outcome === 'EXPIRED' || $intent->status === 'EXPIRED' || ($intent->status === 'PENDING' && $intent->expires_at && now()->gte($intent->expires_at))) {
                $wasAlreadyExpired = $intent->status === 'EXPIRED';
                $intent->update(['status' => 'EXPIRED', 'is_active' => false]);
                if (!$wasAlreadyExpired) {
                    $transitionedOutcome = 'EXPIRED';
                }

                $checkout = $intent->checkout;
                $checkoutDeadline = $checkout
                    ? ($checkout->quoted_at ?? $checkout->created_at ?? now())
                        ->copy()
                        ->addHours((int) config('finance.payment_expiry_hours', 6))
                    : null;
                $isEarlyMidtransQris = (
                    $effectiveProvider === 'MIDTRANS'
                    && $intent->method === 'QRIS'
                    && !$isSuccess
                    && $checkoutDeadline !== null
                    && now()->lt($checkoutDeadline)
                );

                if (!$isEarlyMidtransQris) {
                    $checkout?->update(['status' => 'EXPIRED']);

                    OutboxEvent::create([
                        'event_type' => 'finance.payment.expired.v1',
                        'aggregate_type' => 'PaymentIntent',
                        'aggregate_id' => $intent->id,
                        'payload' => [
                            'checkout_group_id' => $checkout?->checkout_group_id,
                            'payment_id' => $intent->id,
                            'status' => 'EXPIRED',
                        ],
                    ]);
                }

                PaymentEvent::firstOrCreate(
                    [
                        'payment_intent_id' => $intent->id,
                        'provider_event_id' => $providerEventId,
                    ],
                    [
                        'provider' => $effectiveProvider,
                        'event_type' => 'PAYMENT_EXPIRED',
                        'reported_amount_idr' => $reportedAmountIdr,
                        'received_at' => now(),
                        'validation_result' => 'EXPIRED',
                        'payload' => $rawPayload ?? ['reason' => 'Event arrived at or after expiration timestamp'],
                    ]
                );

                if ($isSuccess) {
                    $isExpired = true;
                    $expiredMessage = 'Pembayaran ditolak: tagihan telah kedaluwarsa.';
                }
                return $intent->load('checkout.paymentAllocations');
            }

            // Amount mismatch guard
            if ($reportedAmountIdr !== null && (int) $reportedAmountIdr !== (int) $intent->amount_idr) {
                PaymentEvent::create([
                    'payment_intent_id' => $intent->id,
                    'provider' => $effectiveProvider,
                    'provider_event_id' => $providerEventId,
                    'event_type' => 'PAYMENT_INVALID_AMOUNT',
                    'reported_amount_idr' => $reportedAmountIdr,
                    'received_at' => now(),
                    'validation_result' => 'AMOUNT_MISMATCH',
                    'payload' => ['expected' => $intent->amount_idr, 'reported' => $reportedAmountIdr],
                ]);

                throw new HttpException(422, 'Jumlah pembayaran yang dilaporkan tidak sesuai dengan nilai tagihan.');
            }

            // FAILED outcome
            if ($outcome === 'FAILED') {
                $intent->update([
                    'status' => 'FAILED',
                    'is_active' => false,
                    'last_provider_event_id' => $providerEventId,
                ]);
                $transitionedOutcome = 'FAILED';

                $intent->checkout?->update(['status' => 'FAILED']);

                PaymentEvent::create([
                    'payment_intent_id' => $intent->id,
                    'provider' => $effectiveProvider,
                    'provider_event_id' => $providerEventId,
                    'event_type' => 'PAYMENT_FAILED',
                    'reported_amount_idr' => $reportedAmountIdr ?? $intent->amount_idr,
                    'received_at' => now(),
                    'validation_result' => 'FAILED',
                    'payload' => $rawPayload ?? ['outcome' => 'FAILED'],
                ]);

                OutboxEvent::create([
                    'event_type' => 'finance.payment.failed.v1',
                    'aggregate_type' => 'PaymentIntent',
                    'aggregate_id' => $intent->id,
                    'payload' => [
                        'checkout_group_id' => $intent->checkout?->checkout_group_id,
                        'payment_id' => $intent->id,
                        'status' => 'FAILED',
                    ],
                ]);

                return $intent->load('checkout.paymentAllocations');
            }

            // SUCCESS / PAID atomic settlement
            $paidAt = now();
            $intent->update([
                'status' => 'PAID',
                'paid_at' => $paidAt,
                'is_active' => false,
                'last_provider_event_id' => $providerEventId,
                'gateway_raw_response' => $rawPayload ?? $intent->gateway_raw_response,
            ]);

            $intent->checkout?->update(['status' => 'PAID']);
            $justTransitionedToPaid = true;
            $transitionedOutcome = 'PAID';

            PaymentEvent::create([
                'payment_intent_id' => $intent->id,
                'provider' => $effectiveProvider,
                'provider_event_id' => $providerEventId,
                'event_type' => 'PAYMENT_PAID',
                'reported_amount_idr' => $reportedAmountIdr ?? $intent->amount_idr,
                'provider_occurred_at' => $paidAt,
                'received_at' => $paidAt,
                'validation_result' => 'VALID',
                'payload' => $rawPayload ?? [
                    'outcome' => 'SUCCESS',
                    'amount_idr' => $intent->amount_idr,
                    'base_amount_idr' => $baseAmountIdr,
                    'gateway_fee_idr' => $gatewayFeeIdr,
                ],
            ]);

            $merchantOrderIds = [];
            $totalPlatformSubsidy = 0;
            $totalGrossHeld = 0;

            foreach ($intent->checkout->paymentAllocations as $alloc) {
                $alloc->update(['status' => 'PAID']);
                $merchantOrderIds[] = $alloc->merchant_order_id;

                $feeSnapshot = $alloc->fee_snapshot ?? [];
                $discountBearer = $feeSnapshot['discount_bearer'] ?? 'MERCHANT';
                $discountAmount = (int) ($alloc->discount_allocated_idr ?? 0);

                $grossHeldForOrder = (int) $alloc->customer_total_idr;
                if ($discountBearer === 'PLATFORM' && $discountAmount > 0) {
                    $grossHeldForOrder += $discountAmount;
                    $totalPlatformSubsidy += $discountAmount;
                }

                $totalGrossHeld += $grossHeldForOrder;

                HeldOrderFund::firstOrCreate(
                    ['payment_allocation_id' => $alloc->id],
                    [
                        'status' => 'HELD',
                        'gross_held_idr' => $grossHeldForOrder,
                        'merchant_entitlement_idr' => $alloc->merchant_net_entitlement_idr,
                    ]
                );
            }

            // Balanced Double-Entry Ledger Journal:
            // Debit clearing = amount_idr (= base_amount_idr + gateway_fee_idr)
            // Debit promo (if any) = totalPlatformSubsidy
            // Credit ORDER_FUNDS_HELD = totalGrossHeld (= base_amount_idr + totalPlatformSubsidy)
            // Credit GATEWAY_FEE_CLEARING (if Option B fee > 0) = gateway_fee_idr
            $clearingAccount = $effectiveProvider === 'MOCK' ? 'MOCK_PROVIDER_CLEARING' : 'GATEWAY_PROVIDER_CLEARING';

            $journal = LedgerJournal::create([
                'journal_type' => 'PAYMENT_SETTLEMENT',
                'source_type' => 'PaymentIntent',
                'source_id' => $intent->id,
                'payment_intent_id' => $intent->id,
                'currency' => $intent->currency,
                'posted_at' => $paidAt,
                'description' => 'Pembayaran tagihan checkout ' . $intent->checkout->checkout_group_id . ' lunas',
            ]);

            LedgerLine::create([
                'ledger_journal_id' => $journal->id,
                'account_code' => $clearingAccount,
                'entry_side' => 'DEBIT',
                'amount_idr' => $intent->amount_idr,
            ]);

            if ($totalPlatformSubsidy > 0) {
                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'PLATFORM_PROMO_EXPENSE',
                    'entry_side' => 'DEBIT',
                    'amount_idr' => $totalPlatformSubsidy,
                ]);
            }

            LedgerLine::create([
                'ledger_journal_id' => $journal->id,
                'account_code' => 'ORDER_FUNDS_HELD',
                'entry_side' => 'CREDIT',
                'amount_idr' => $totalGrossHeld,
            ]);

            if ($gatewayFeeIdr > 0) {
                LedgerLine::create([
                    'ledger_journal_id' => $journal->id,
                    'account_code' => 'GATEWAY_FEE_CLEARING',
                    'entry_side' => 'CREDIT',
                    'amount_idr' => $gatewayFeeIdr,
                ]);
            }

            // Outbox event to 05A / 05B carries base order payable amount + Option B fee metadata
            OutboxEvent::create([
                'event_type' => 'finance.payment.confirmed.v1',
                'aggregate_type' => 'PaymentIntent',
                'aggregate_id' => $intent->id,
                'payload' => [
                    'checkout_group_id' => $intent->checkout->checkout_group_id,
                    'payment_id' => $intent->id,
                    'amount_idr' => $baseAmountIdr,
                    'gross_paid_idr' => $intent->amount_idr,
                    'gateway_fee_idr' => $gatewayFeeIdr,
                    'currency' => $intent->currency,
                    'paid_at' => $paidAt->toIso8601String(),
                    'merchant_order_ids' => $merchantOrderIds,
                ],
            ]);

            FinanceAuditLog::create([
                'actor_user_id' => $actorUserId ?? 'PAYMENT_GATEWAY',
                'actor_service' => 'finance-service',
                'action' => 'PAYMENT_GATEWAY_SETTLED',
                'subject_type' => 'PaymentIntent',
                'subject_id' => $intent->id,
                'result' => 'SUCCESS',
                'after_state' => [
                    'status' => 'PAID',
                    'amount_idr' => $intent->amount_idr,
                    'base_amount_idr' => $baseAmountIdr,
                    'gateway_fee_idr' => $gatewayFeeIdr,
                    'provider' => $effectiveProvider,
                ],
            ]);

            return $intent->load('checkout.paymentAllocations');
        }, 3);

        if ($transitionedOutcome !== null) {
            $this->dispatchPaymentNotification($intent, $transitionedOutcome);
        }

        if ($isExpired) {
            throw new HttpException(410, $expiredMessage ?? 'Pembayaran ditolak: tagihan telah kedaluwarsa.');
        }

        // Post-commit: immediately dispatch outbox event to 05A / 05B
        try {
            app(OutboxDispatcherService::class)->dispatchPendingEvents();
        } catch (\Throwable $e) {
            Log::warning('PaymentVerificationService: Post-commit outbox dispatch deferred: ' . $e->getMessage());
        }

        // Post-commit: send payment receipt email via identity-service / Brevo if newly PAID
        if ($justTransitionedToPaid) {
            try {
                app(PaymentReceiptDispatcher::class)->dispatchForIntent($intent);
            } catch (\Throwable $e) {
                Log::warning('PaymentVerificationService: Receipt email dispatch deferred: ' . $e->getMessage());
            }
        }

        return $intent->fresh(['checkout.paymentAllocations']) ?? $intent;
    }

    private function dispatchPaymentNotification(PaymentIntent $intent, string $outcome): void
    {
        $intent->loadMissing(['checkout.paymentAllocations']);
        $checkout = $intent->checkout;
        $customerId = $checkout?->customer_id;

        if (empty($customerId)) {
            return;
        }

        $allocations = $checkout?->paymentAllocations ?? collect();
        $firstAlloc = $allocations->first();
        $checkoutGroupId = (string) ($checkout?->checkout_group_id ?? '');
        $firstOrderId = (string) ($firstAlloc?->merchant_order_id ?? '');
        $purpose = (string) ($firstAlloc?->fee_snapshot['purpose'] ?? '');

        $isOrderJasa = in_array($purpose, ['DIAGNOSIS', 'SERVICE_EXECUTION'], true)
            || str_starts_with($checkoutGroupId, 'CHK-JSA-')
            || str_starts_with($checkoutGroupId, 'SO-')
            || str_starts_with($checkoutGroupId, '#SO-')
            || str_contains($checkoutGroupId, 'SO-')
            || str_starts_with($firstOrderId, 'SO-')
            || str_starts_with($firstOrderId, '#SO-');

        if ($allocations->count() === 1 && $firstOrderId !== '') {
            $targetRoute = $isOrderJasa ? "/orders/{$firstOrderId}" : "/orders/products/{$firstOrderId}";
        } else {
            $targetRoute = '/spay';
        }

        $formattedAmount = number_format((int) $intent->amount_idr, 0, ',', '.');
        [$title, $summary, $badgeLabel] = match ($outcome) {
            'PAID' => [
                'Pembayaran Berhasil',
                "Pembayaran sebesar Rp{$formattedAmount} telah berhasil dikonfirmasi.",
                'Lunas',
            ],
            'FAILED' => [
                'Pembayaran Gagal',
                "Pembayaran sebesar Rp{$formattedAmount} gagal diproses.",
                'Gagal',
            ],
            'EXPIRED' => [
                'Pembayaran Kedaluwarsa',
                "Batas waktu pembayaran sebesar Rp{$formattedAmount} telah berakhir.",
                'Kedaluwarsa',
            ],
            default => [
                'Pembaruan Status Pembayaran',
                "Status pembayaran Anda telah diperbarui menjadi {$outcome}.",
                null,
            ],
        };

        app(NotificationClient::class)->dispatchAfterCommit([
            'recipient_user_id' => (string) $customerId,
            'recipient_role' => 'CUSTOMER',
            'category' => 'PAYMENT',
            'event_type' => 'PAYMENT_' . $outcome,
            'source_service' => 'finance-service',
            'dedup_key' => substr("06:payment:{$intent->id}:{$outcome}", 0, 160),
            'title' => $title,
            'summary' => $summary,
            'target_route' => $targetRoute,
            'badge_label' => $badgeLabel,
            'metadata' => [
                'payment_id' => (string) $intent->id,
                'checkout_group_id' => $checkoutGroupId,
                'amount_idr' => (int) $intent->amount_idr,
                'status' => $outcome,
            ],
        ]);
    }
}


<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Finance\Payments\FluxPayClient;
use App\Domain\Finance\Payments\PaymentVerificationService;
use App\Models\FinanceAuditLog;
use App\Models\PaymentEvent;
use App\Models\PaymentIntent;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpException;

class FluxPayWebhookController extends Controller
{
    public function __construct(
        protected FluxPayClient $fluxPayClient,
        protected PaymentVerificationService $verificationService
    ) {}

    /**
     * Public FluxPay HTTP Webhook receiver secured by HMAC-SHA256("{timestamp}.{rawBody}", apiKey).
     * Endpoint: POST /api/v1/finance/webhooks/fluxpay
     */
    public function handle(Request $request): JsonResponse
    {
        $rawBody = (string) $request->getContent();
        $verification = $this->fluxPayClient->verifyWebhookSignature($request, $rawBody);

        if (!($verification['valid'] ?? false)) {
            Log::warning('FluxPay webhook signature validation failed', [
                'reason' => $verification['reason'] ?? 'UNKNOWN',
                'event_id' => $verification['event_id'] ?? null,
                'event' => $verification['event'] ?? null,
                'ip' => $request->ip(),
            ]);

            return ApiResponse::error(
                'INVALID_FLUXPAY_WEBHOOK_SIGNATURE',
                'Signature webhook FluxPay tidak valid.',
                401,
                ['reason' => $verification['reason'] ?? 'SIGNATURE_MISMATCH']
            );
        }

        $payload = json_decode($rawBody, true);
        if (!is_array($payload)) {
            return ApiResponse::error('INVALID_WEBHOOK_PAYLOAD', 'Payload JSON webhook FluxPay tidak valid.', 400);
        }

        // Validate project slug matches configured project (if provided in payload)
        $configuredSlug = $this->fluxPayClient->getProjectSlug();
        $incomingSlug = trim((string) ($payload['project'] ?? ''));
        if ($configuredSlug !== '' && $incomingSlug !== '' && !hash_equals($configuredSlug, $incomingSlug)) {
            Log::warning('FluxPay webhook project slug mismatch', [
                'event_id' => $verification['event_id'] ?? ($payload['id'] ?? null),
                'incoming_project' => $incomingSlug,
            ]);
            return ApiResponse::error('PROJECT_SLUG_MISMATCH', 'Project webhook FluxPay tidak sesuai.', 401);
        }

        $eventName = strtolower(trim((string) ($verification['event'] ?? ($payload['event'] ?? ''))));
        $eventId = trim((string) ($verification['event_id'] ?? ($payload['id'] ?? '')));
        $data = is_array($payload['data'] ?? null) ? $payload['data'] : [];

        $transactionId = trim((string) ($data['id'] ?? ''));
        $referenceId = trim((string) ($data['reference_id'] ?? ''));

        if ($referenceId === '' && $transactionId === '') {
            return ApiResponse::error('MISSING_TRANSACTION_REFERENCE', 'reference_id atau id transaksi FluxPay wajib disertakan.', 422);
        }

        // Strictly match FLUXPAY intents (never cross-process legacy DOKU/Midtrans intents)
        $intent = PaymentIntent::with('checkout')
            ->where('provider', 'FLUXPAY')
            ->where(function ($q) use ($transactionId, $referenceId) {
                if ($transactionId !== '') {
                    $q->where('provider_transaction_id', $transactionId);
                }
                if ($referenceId !== '') {
                    $q->orWhere('provider_reference', $referenceId);
                }
            })
            ->first();

        if (!$intent) {
            Log::warning('FluxPay webhook received for unknown transaction', [
                'event_id' => $eventId,
                'event' => $eventName,
                'transaction_id' => $transactionId,
                'reference_id' => $referenceId,
            ]);

            return ApiResponse::success([
                'received' => true,
                'processed' => false,
                'reference_id' => $referenceId,
                'transaction_id' => $transactionId,
                'reason' => 'UNKNOWN_TRANSACTION',
            ]);
        }

        // Event-level deduplication by X-FluxPay-Event-Id
        if ($eventId !== '') {
            $alreadyProcessed = PaymentEvent::where('provider', 'FLUXPAY')
                ->where('provider_event_id', $eventId)
                ->first();
            if ($alreadyProcessed) {
                return ApiResponse::success([
                    'received' => true,
                    'processed' => true,
                    'duplicate' => true,
                    'payment_id' => $intent->id,
                    'status' => $intent->status,
                ]);
            }
        }

        $rawStatus = (string) ($data['status'] ?? '');
        $outcome = match ($eventName) {
            'transaction.paid' => 'PAID',
            'transaction.expired' => 'EXPIRED',
            'transaction.cancelled' => 'CANCELLED',
            'transaction.failed' => 'FAILED',
            default => $this->fluxPayClient->mapFluxPayStatus($rawStatus),
        };

        $orderAmountIdr = isset($data['amount']) && is_numeric($data['amount']) ? (int) round((float) $data['amount']) : null;
        $feeIdr = isset($data['fee']) && is_numeric($data['fee']) ? (int) round((float) $data['fee']) : null;
        $totalPaymentIdr = isset($data['total_payment']) && is_numeric($data['total_payment']) ? (int) round((float) $data['total_payment']) : null;
        $netAmountIdr = isset($data['net_amount']) && is_numeric($data['net_amount']) ? (int) round((float) $data['net_amount']) : null;
        $feeBearer = isset($data['fee_bearer']) && $data['fee_bearer'] !== '' ? strtoupper((string) $data['fee_bearer']) : null;
        $selectedMethod = isset($data['method']) && $data['method'] !== '' ? strtolower((string) $data['method']) : null;

        $providerEventId = $eventId !== ''
            ? $eventId
            : ('FLUXPAY-' . ($referenceId !== '' ? $referenceId : $transactionId) . '-' . $outcome . '-' . ($transactionId ?: 'tx'));

        // Handle non-final intermediate state cleanly
        if ($outcome === 'PENDING') {
            PaymentEvent::firstOrCreate(
                [
                    'provider' => 'FLUXPAY',
                    'provider_event_id' => $providerEventId,
                ],
                [
                    'payment_intent_id' => $intent->id,
                    'event_type' => 'WEBHOOK_PENDING',
                    'reported_amount_idr' => $orderAmountIdr ?? $intent->base_amount_idr,
                    'validation_result' => 'PENDING',
                    'payload' => $payload,
                    'received_at' => now(),
                ]
            );

            return ApiResponse::success([
                'received' => true,
                'processed' => false,
                'payment_id' => $intent->id,
                'status' => $intent->status,
            ]);
        }

        // Handle FluxPay settlement metadata carefully (base order amount vs gateway fee vs net settlement)
        $fluxpayMeta = [
            'provider_transaction_id' => $transactionId !== '' ? $transactionId : $intent->provider_transaction_id,
            'order_amount_idr' => $orderAmountIdr,
            'fee_idr' => $feeIdr,
            'total_payment_idr' => $totalPaymentIdr,
            'net_amount_idr' => $netAmountIdr,
            'fee_bearer' => $feeBearer,
            'selected_method' => $selectedMethod,
        ];

        try {
            $updatedIntent = $this->verificationService->verifyFromFluxPay(
                intent: $intent,
                outcome: $outcome,
                providerEventId: $providerEventId,
                fluxpayData: $fluxpayMeta,
                rawPayload: $payload,
                actorUserId: 'FLUXPAY_WEBHOOK'
            );
        } catch (HttpException $e) {
            if ($e->getStatusCode() === 409 || $e->getStatusCode() === 410) {
                // Late payment on CANCELLED/EXPIRED intent or conflict: log durably and return 200 so FluxPay stops retrying
                // while Ops Finance sees the recorded exception event in payment_events & finance_audit_logs.
                FinanceAuditLog::create([
                    'actor_user_id' => 'FLUXPAY_WEBHOOK',
                    'actor_service' => 'finance-service',
                    'action' => 'FLUXPAY_WEBHOOK_CONFLICT_RECORDED',
                    'subject_type' => 'PaymentIntent',
                    'subject_id' => $intent->id,
                    'result' => 'FAILED',
                    'after_state' => [
                        'event_id' => $providerEventId,
                        'event' => $eventName,
                        'outcome' => $outcome,
                        'intent_status' => $intent->status,
                        'http_code' => $e->getStatusCode(),
                        'message' => $e->getMessage(),
                        'fluxpay_meta' => $fluxpayMeta,
                    ],
                ]);

                return ApiResponse::success([
                    'received' => true,
                    'processed' => false,
                    'requires_reconciliation' => true,
                    'payment_id' => $intent->id,
                    'status' => $intent->status,
                    'reason' => $e->getMessage(),
                ]);
            }

            return ApiResponse::error(
                'FLUXPAY_WEBHOOK_REJECTED',
                $e->getMessage(),
                $e->getStatusCode()
            );
        }

        return ApiResponse::success([
            'received' => true,
            'processed' => true,
            'payment_id' => $updatedIntent->id,
            'reference_id' => $referenceId,
            'transaction_id' => $updatedIntent->provider_transaction_id,
            'status' => $updatedIntent->status,
        ]);
    }
}

<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Domain\Finance\Payments\DokuCheckoutClient;
use App\Domain\Finance\Payments\PaymentVerificationService;
use App\Models\PaymentEvent;
use App\Models\PaymentIntent;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpException;

class DokuWebhookController extends Controller
{
    public function __construct(
        protected DokuCheckoutClient $dokuClient,
        protected PaymentVerificationService $verificationService
    ) {}

    /**
     * Public DOKU Checkout HTTP Notification receiver secured by HMAC-SHA256 signature verification.
     */
    public function handle(Request $request): JsonResponse
    {
        $rawBody = (string) $request->getContent();
        $verification = $this->dokuClient->verifyWebhookSignature($request, $rawBody);

        if (!($verification['valid'] ?? false)) {
            $incomingClientId = trim((string) $request->header('Client-Id', ''));
            $maskedClientId = strlen($incomingClientId) > 8
                ? substr($incomingClientId, 0, 6) . '****' . substr($incomingClientId, -4)
                : ($incomingClientId !== '' ? '****' : null);
            Log::warning('DOKU webhook signature validation failed', [
                'reason' => $verification['reason'] ?? 'UNKNOWN',
                'request_id' => $request->header('Request-Id'),
                'client_id_masked' => $maskedClientId,
                'ip' => $request->ip(),
                'uri' => $request->getRequestUri(),
            ]);

            return ApiResponse::error(
                'INVALID_DOKU_WEBHOOK_SIGNATURE',
                'Signature webhook DOKU tidak valid.',
                403,
                ['reason' => $verification['reason'] ?? 'SIGNATURE_MISMATCH']
            );
        }

        $payload = json_decode($rawBody, true);
        if (!is_array($payload)) {
            return ApiResponse::error('INVALID_WEBHOOK_PAYLOAD', 'Payload JSON webhook DOKU tidak valid.', 400);
        }

        $invoiceNumber = trim((string) ($payload['order']['invoice_number'] ?? ''));
        if ($invoiceNumber === '') {
            return ApiResponse::error('MISSING_INVOICE_NUMBER', 'order.invoice_number wajib disertakan pada webhook DOKU.', 422);
        }

        $intent = PaymentIntent::with('checkout')
            ->where('provider_reference', $invoiceNumber)
            ->orWhere('id', $invoiceNumber)
            ->first();

        if (!$intent) {
            Log::warning('DOKU webhook received for unknown invoice_number', [
                'invoice_number' => $invoiceNumber,
                'request_id' => $request->header('Request-Id'),
            ]);

            return ApiResponse::success([
                'received' => true,
                'processed' => false,
                'invoice_number' => $invoiceNumber,
                'reason' => 'UNKNOWN_INVOICE_NUMBER',
            ]);
        }

        $txStatus = strtoupper(trim((string) ($payload['transaction']['status'] ?? '')));
        $orderStatus = strtoupper(trim((string) ($payload['order']['status'] ?? '')));
        $outcome = $this->dokuClient->mapDokuStatus($txStatus, $orderStatus);

        $rawAmount = $payload['order']['amount'] ?? ($payload['transaction']['amount'] ?? null);
        $reportedAmountIdr = is_numeric($rawAmount) ? (int) round((float) $rawAmount) : null;

        $txRef = trim((string) (
            $payload['transaction']['original_request_id']
            ?? $request->header('Request-Id')
            ?? $invoiceNumber
        ));
        $statusKey = $txStatus !== '' ? $txStatus : ($orderStatus !== '' ? $orderStatus : $outcome);
        $providerEventId = "DOKU-{$invoiceNumber}-{$statusKey}-{$txRef}";

        // Ignore/log non-final intermediate notifications cleanly
        if ($outcome === 'PENDING') {
            PaymentEvent::firstOrCreate(
                [
                    'payment_intent_id' => $intent->id,
                    'provider_event_id' => $providerEventId,
                ],
                [
                    'provider' => 'DOKU',
                    'event_type' => 'WEBHOOK_PENDING',
                    'reported_amount_idr' => $reportedAmountIdr ?? $intent->amount_idr,
                    'validation_result' => 'PENDING',
                    'payload' => $payload,
                    'received_at' => now(),
                ]
            );

            return ApiResponse::success([
                'received' => true,
                'processed' => false,
                'invoice_number' => $invoiceNumber,
                'status' => $intent->status,
            ]);
        }

        try {
            $updatedIntent = $this->verificationService->verifyFromGateway(
                intent: $intent,
                outcome: $outcome,
                providerEventId: $providerEventId,
                reportedAmountIdr: $reportedAmountIdr,
                rawPayload: $payload,
                actorUserId: 'DOKU_WEBHOOK'
            );
        } catch (HttpException $e) {
            return ApiResponse::error(
                'DOKU_WEBHOOK_REJECTED',
                $e->getMessage(),
                $e->getStatusCode()
            );
        }

        return ApiResponse::success([
            'received' => true,
            'processed' => true,
            'payment_id' => $updatedIntent->id,
            'invoice_number' => $invoiceNumber,
            'status' => $updatedIntent->status,
        ]);
    }
}

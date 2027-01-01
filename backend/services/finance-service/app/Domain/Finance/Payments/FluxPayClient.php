<?php

declare(strict_types=1);

namespace App\Domain\Finance\Payments;

use Carbon\Carbon;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Official FluxPay API v1 Client (Hosted Checkout via POST /payment-links).
 * Docs: https://docs.fluxpay.id/
 */
class FluxPayClient implements PaymentGatewayInterface
{
    public const PAYMENT_METHODS_PATH = '/payment-methods';
    public const PAYMENT_LINKS_PATH = '/payment-links';
    public const TRANSACTIONS_PATH = '/transactions';
    public const DEFAULT_WEBHOOK_PATH = '/api/v1/finance/webhooks/fluxpay';
    public const WEBHOOK_MAX_AGE_SECONDS = 300;
    public const LINK_EXPIRY_MINUTES = 30;

    public function driver(): string
    {
        return 'fluxpay';
    }

    public function providerName(): string
    {
        return 'FLUXPAY';
    }

    public function isEnabled(): bool
    {
        return strtolower((string) config('finance.payment_driver', 'doku')) === 'fluxpay'
            && $this->getProjectSlug() !== ''
            && $this->getApiKey() !== '';
    }

    public function hasCredentials(): bool
    {
        return $this->getProjectSlug() !== '' && $this->getApiKey() !== '';
    }

    public function getProjectSlug(): string
    {
        return trim((string) config('finance.fluxpay.project_slug', ''), " \t\n\r\0\x0B\"'");
    }

    public function getApiKey(): string
    {
        return trim((string) config('finance.fluxpay.api_key', ''), " \t\n\r\0\x0B\"'");
    }

    /**
     * Normalized base URL guaranteed to end with `/v1` exactly once (no duplicate `/v1/v1`).
     */
    public function getBaseUrl(): string
    {
        $configured = rtrim(trim((string) config('finance.fluxpay.base_url', 'https://api.fluxpay.id/v1'), " \t\n\r\0\x0B\"'"), '/');
        if ($configured === '') {
            return 'https://api.fluxpay.id/v1';
        }

        // Collapse accidental duplicate `/v1` suffixes
        while (str_ends_with(strtolower($configured), '/v1/v1')) {
            $configured = substr($configured, 0, -3);
        }

        $parsed = parse_url($configured);
        if (!empty($parsed['scheme']) && !empty($parsed['host'])) {
            $port = isset($parsed['port']) ? ':' . (int) $parsed['port'] : '';
            $path = rtrim((string) ($parsed['path'] ?? ''), '/');
            if ($path === '') {
                $path = '/v1';
            } elseif (!str_ends_with(strtolower($path), '/v1')) {
                $path .= '/v1';
            }
            return strtolower((string) $parsed['scheme']) . '://' . strtolower((string) $parsed['host']) . $port . $path;
        }

        return str_ends_with(strtolower($configured), '/v1') ? $configured : ($configured . '/v1');
    }

    public function getEnvironment(): string
    {
        $baseUrl = strtolower($this->getBaseUrl());
        if (str_contains($baseUrl, 'sandbox.fluxpay.id')) {
            return 'sandbox';
        }
        $key = $this->getApiKey();
        if ($key !== '' && str_starts_with($key, 'fp_test_')) {
            return 'sandbox';
        }
        return 'production';
    }

    public function hasEnvironmentKeyMismatch(): bool
    {
        $key = $this->getApiKey();
        if ($key === '') {
            return false;
        }
        $isSandboxUrl = str_contains(strtolower($this->getBaseUrl()), 'sandbox.fluxpay.id');
        if ($isSandboxUrl && str_starts_with($key, 'fp_live_')) {
            return true;
        }
        if (!$isSandboxUrl && str_starts_with($key, 'fp_test_')) {
            return true;
        }
        return false;
    }

    public function getSafeStatusSummary(): array
    {
        $driver = strtolower((string) config('finance.payment_driver', 'doku'));
        $slug = $this->getProjectSlug();
        $apiKey = $this->getApiKey();
        $env = $this->getEnvironment();

        return [
            'driver' => $driver,
            'gateway_name' => 'FluxPay Checkout',
            'checkout_mode' => 'HOSTED_CHECKOUT',
            'environment' => $env,
            'base_url' => $this->getBaseUrl(),
            'project_slug' => $slug !== '' ? $slug : null,
            'has_project_slug' => $slug !== '',
            'has_api_key' => $apiKey !== '',
            'api_key_masked' => $this->maskKey($apiKey),
            'env_key_mismatch' => $this->hasEnvironmentKeyMismatch(),
            'white_label_mode' => false,
            'payment_link_expiry_minutes' => self::LINK_EXPIRY_MINUTES,
            'payment_expiry_hours' => (int) config('finance.payment_expiry_hours', 6),
            'webhook_path' => (string) config('finance.fluxpay.webhook_path', self::DEFAULT_WEBHOOK_PATH),
            'callback_web_url' => rtrim((string) config('finance.fluxpay.callback_web_url', 'https://servio-tubes.vercel.app'), '/'),
        ];
    }

    /**
     * GET /payment-methods — fetches active channels, limits, fee tiers, and global fee_bearer.
     *
     * @return array{fee_bearer: string|null, methods: array<int, array<string, mixed>>, request_id: string|null}
     */
    public function getPaymentMethods(?string $type = null): array
    {
        $this->assertReadyForApiCall();

        $query = [];
        if ($type !== null && in_array(strtolower(trim($type)), ['qris', 'va', 'ewallet', 'retail'], true)) {
            $query['type'] = strtolower(trim($type));
        }

        $res = $this->request('GET', self::PAYMENT_METHODS_PATH, $query);
        $data = (array) ($res['data'] ?? []);
        $methods = is_array($data['methods'] ?? null) ? $data['methods'] : [];

        return [
            'fee_bearer' => isset($data['fee_bearer']) ? strtolower((string) $data['fee_bearer']) : null,
            'methods' => $methods,
            'request_id' => isset($res['request_id']) ? (string) $res['request_id'] : null,
        ];
    }

    /**
     * Non-destructive connection probe using GET /payment-methods (creates zero transactions).
     */
    public function probeConnection(): array
    {
        if ($this->getProjectSlug() === '' || $this->getApiKey() === '') {
            return [
                'ok' => false,
                'driver' => 'fluxpay',
                'environment' => $this->getEnvironment(),
                'message' => 'FLUXPAY_PROJECT_SLUG atau FLUXPAY_API_KEY belum dikonfigurasi pada server.',
                'fee_bearer' => null,
                'methods' => [],
                'methods_count' => 0,
                'qris_customer_fee_warning' => false,
            ];
        }

        if ($this->hasEnvironmentKeyMismatch()) {
            return [
                'ok' => false,
                'driver' => 'fluxpay',
                'environment' => $this->getEnvironment(),
                'message' => 'Ketidakcocokan environment FluxPay: API key fp_test_ hanya untuk Sandbox dan fp_live_ hanya untuk Production.',
                'fee_bearer' => null,
                'methods' => [],
                'methods_count' => 0,
                'qris_customer_fee_warning' => false,
            ];
        }

        try {
            $result = $this->getPaymentMethods();
            $methods = $result['methods'];
            $feeBearer = $result['fee_bearer'];
            $hasQris = collect($methods)->contains(
                fn ($m) => is_array($m) && strtolower((string) ($m['type'] ?? $m['method'] ?? '')) === 'qris'
            );
            $qrisWarning = ($hasQris && $feeBearer === 'customer');

            return [
                'ok' => true,
                'driver' => 'fluxpay',
                'environment' => $this->getEnvironment(),
                'base_url' => $this->getBaseUrl(),
                'request_id' => $result['request_id'],
                'fee_bearer' => $feeBearer,
                'methods_count' => count($methods),
                'methods' => $methods,
                'qris_customer_fee_warning' => $qrisWarning,
                'message' => $qrisWarning
                    ? 'Koneksi FluxPay berhasil, namun fee_bearer project saat ini CUSTOMER padahal QRIS aktif. Aktifkan "Fee by merchant" di dashboard FluxPay agar MDR QRIS tidak dibebankan ke customer.'
                    : 'Koneksi FluxPay berhasil. ' . count($methods) . ' metode pembayaran aktif (fee_bearer: ' . ($feeBearer ?: 'unknown') . ').',
            ];
        } catch (HttpException $e) {
            return [
                'ok' => false,
                'driver' => 'fluxpay',
                'environment' => $this->getEnvironment(),
                'message' => $e->getMessage(),
                'fee_bearer' => null,
                'methods' => [],
                'methods_count' => 0,
                'qris_customer_fee_warning' => false,
            ];
        }
    }

    /**
     * POST /payment-links — creates a FluxPay Hosted Checkout payment link (fixed 30-min expiry).
     *
     * @return array{
     *   provider_transaction_id: string,
     *   provider_reference: string,
     *   checkout_url: string,
     *   expires_at: Carbon,
     *   status: string,
     *   fee_idr: int|null,
     *   total_payment_idr: int|null,
     *   net_amount_idr: int|null,
     *   fee_bearer: string|null,
     *   method: string|null,
     *   instruction: array<string, mixed>,
     *   raw: array<string, mixed>
     * }
     */
    public function createPaymentLink(
        string $paymentId,
        string $checkoutGroupId,
        string $referenceId,
        int $amountIdr,
        string $description,
        string $idempotencyKey,
        array $customerDetails = [],
        ?array $methods = null,
        ?string $source = null,
        ?string $explicitCallbackUrl = null,
        array $metadata = []
    ): array {
        $this->assertReadyForApiCall();

        $sanitizedRef = $this->sanitizeReferenceId($referenceId);
        if ($amountIdr < 1000) {
            throw new HttpException(422, 'Nominal pembayaran terlalu kecil untuk diproses melalui FluxPay.');
        }

        $returnUrl = $this->buildReturnUrl($paymentId, $checkoutGroupId, $sanitizedRef, $source, $explicitCallbackUrl);
        $cancelUrl = $returnUrl . (str_contains($returnUrl, '?') ? '&' : '?') . 'cancelled=1';

        $payload = [
            'reference_id' => $sanitizedRef,
            'amount' => $amountIdr,
            'description' => Str::limit(trim($description) !== '' ? trim($description) : ('Pembayaran Servio ' . $checkoutGroupId), 255, ''),
            'return_url' => $returnUrl,
            'cancel_url' => $cancelUrl,
        ];

        $safeCustomer = $this->buildSafeCustomerPayload($customerDetails);
        if (!empty($safeCustomer)) {
            $payload['customer'] = $safeCustomer;
        }

        if (!empty($methods)) {
            $cleanMethods = array_values(array_unique(array_filter(array_map(
                fn ($m) => strtolower(trim((string) $m)),
                $methods
            ))));
            if (!empty($cleanMethods)) {
                $payload['methods'] = $cleanMethods;
            }
        }

        if (!empty($metadata)) {
            $payload['metadata'] = array_slice($metadata, 0, 20);
        }

        $safeIdemKey = $this->sanitizeIdempotencyKey($idempotencyKey);

        try {
            $res = $this->request('POST', self::PAYMENT_LINKS_PATH, $payload, $safeIdemKey);
        } catch (HttpException $e) {
            // FluxPay docs: duplicate_reference_id (409) returns error.transaction_id so retry reuses the same txn
            if ($e->getStatusCode() === 409) {
                $existing = $this->findTransactionByReference($sanitizedRef);
                if (!empty($existing['data']['id']) && !empty($existing['data']['checkout_url'])) {
                    return $this->normalizeTransactionResponse((array) $existing['data'], $existing, $sanitizedRef, $amountIdr);
                }
            }
            throw $e;
        }

        $trx = (array) ($res['data'] ?? []);
        if (empty($trx['id']) || (empty($trx['checkout_url']) && strtolower((string) ($trx['status'] ?? '')) !== 'paid')) {
            Log::error('FluxPay payment link response missing id or checkout_url', [
                'reference_id' => $sanitizedRef,
                'request_id' => $res['request_id'] ?? null,
                'has_id' => !empty($trx['id']),
                'has_checkout_url' => !empty($trx['checkout_url']),
            ]);
            throw new HttpException(502, 'Respons FluxPay tidak menyertakan tautan pembayaran yang valid.');
        }

        return $this->normalizeTransactionResponse($trx, $res, $sanitizedRef, $amountIdr);
    }

    /**
     * GET /transactions/{id} — fetches live status (FluxPay also checks upstream).
     */
    public function getTransaction(string $transactionId): array
    {
        $this->assertReadyForApiCall();
        $res = $this->request('GET', self::TRANSACTIONS_PATH . '/' . rawurlencode(trim($transactionId)));
        $data = (array) ($res['data'] ?? []);
        return $this->formatStatusResult($data, $res);
    }

    /**
     * GET /transactions?reference_id={reference_id}
     */
    public function findTransactionByReference(string $referenceId): array
    {
        $this->assertReadyForApiCall();
        $res = $this->request('GET', self::TRANSACTIONS_PATH, [
            'reference_id' => $this->sanitizeReferenceId($referenceId),
        ]);
        // API may return single object or list under `data`
        $data = $res['data'] ?? null;
        if (is_array($data) && isset($data[0]) && is_array($data[0])) {
            $res['data'] = $data[0];
        }
        return $res;
    }

    public function getTransactionStatus(string $transactionIdOrRef, bool $isFluxPayId = true): array
    {
        if ($isFluxPayId && str_starts_with(strtoupper(trim($transactionIdOrRef)), 'FPX')) {
            return $this->getTransaction($transactionIdOrRef);
        }

        $res = $this->findTransactionByReference($transactionIdOrRef);
        $data = (array) ($res['data'] ?? []);
        if (empty($data['id']) && $isFluxPayId) {
            return $this->getTransaction($transactionIdOrRef);
        }

        return $this->formatStatusResult($data, $res);
    }

    /**
     * POST /transactions/{id}/cancel — cancels a pending transaction cleanly.
     */
    public function cancelTransaction(string $transactionId): bool
    {
        if (!$this->hasCredentials() || trim($transactionId) === '') {
            return false;
        }
        try {
            $this->request('POST', self::TRANSACTIONS_PATH . '/' . rawurlencode(trim($transactionId)) . '/cancel');
            return true;
        } catch (HttpException $e) {
            // 409 means already paid/expired/cancelled — safe to treat as non-fatal during cleanup
            if ($e->getStatusCode() === 409 || $e->getStatusCode() === 404) {
                return false;
            }
            Log::warning('FluxPay cancel transaction failed', [
                'transaction_id' => $transactionId,
                'http_status' => $e->getStatusCode(),
                'message' => $e->getMessage(),
            ]);
            return false;
        }
    }

    /**
     * Verify incoming FluxPay webhook signature using HMAC-SHA256("{timestamp}.{rawBody}", apiKey).
     *
     * @return array{valid: bool, reason: ?string, event_id: ?string, event: ?string}
     */
    public function verifyWebhookSignature(Request $request, string $rawBody): array
    {
        $apiKey = $this->getApiKey();
        if ($apiKey === '') {
            return [
                'valid' => false,
                'reason' => 'FLUXPAY_API_KEY_MISSING',
                'event_id' => null,
                'event' => null,
            ];
        }

        $timestamp = trim((string) $request->header('X-FluxPay-Timestamp', ''));
        $signature = trim((string) $request->header('X-FluxPay-Signature', ''));
        $eventId = trim((string) $request->header('X-FluxPay-Event-Id', ''));
        $event = trim((string) $request->header('X-FluxPay-Event', ''));

        if ($timestamp === '' || $signature === '') {
            return [
                'valid' => false,
                'reason' => 'MISSING_SIGNATURE_HEADERS',
                'event_id' => $eventId !== '' ? $eventId : null,
                'event' => $event !== '' ? $event : null,
            ];
        }

        if (!ctype_digit($timestamp)) {
            return [
                'valid' => false,
                'reason' => 'INVALID_TIMESTAMP_FORMAT',
                'event_id' => $eventId !== '' ? $eventId : null,
                'event' => $event !== '' ? $event : null,
            ];
        }

        if (abs(time() - (int) $timestamp) > self::WEBHOOK_MAX_AGE_SECONDS) {
            return [
                'valid' => false,
                'reason' => 'TIMESTAMP_EXPIRED',
                'event_id' => $eventId !== '' ? $eventId : null,
                'event' => $event !== '' ? $event : null,
            ];
        }

        $expected = hash_hmac('sha256', $timestamp . '.' . $rawBody, $apiKey);
        if (!hash_equals(strtolower($expected), strtolower($signature))) {
            return [
                'valid' => false,
                'reason' => 'SIGNATURE_MISMATCH',
                'event_id' => $eventId !== '' ? $eventId : null,
                'event' => $event !== '' ? $event : null,
            ];
        }

        return [
            'valid' => true,
            'reason' => null,
            'event_id' => $eventId !== '' ? $eventId : null,
            'event' => $event !== '' ? $event : null,
        ];
    }

    public function mapFluxPayStatus(string $rawStatus): string
    {
        return match (strtolower(trim($rawStatus))) {
            'paid', 'succeeded', 'settled', 'completed' => 'PAID',
            'expired' => 'EXPIRED',
            'cancelled', 'canceled', 'voided' => 'CANCELLED',
            'failed', 'rejected' => 'FAILED',
            default => 'PENDING',
        };
    }

    private function formatStatusResult(array $data, array $rawEnvelope): array
    {
        $rawStatus = (string) ($data['status'] ?? 'pending');
        $feeBearer = isset($data['fee_bearer']) ? strtoupper((string) $data['fee_bearer']) : null;
        $amountIdr = isset($data['amount']) && is_numeric($data['amount']) ? (int) round((float) $data['amount']) : null;
        $feeIdr = isset($data['fee']) && is_numeric($data['fee']) ? (int) round((float) $data['fee']) : null;
        $totalPaymentIdr = isset($data['total_payment']) && is_numeric($data['total_payment'])
            ? (int) round((float) $data['total_payment'])
            : null;
        $netAmountIdr = isset($data['net_amount']) && is_numeric($data['net_amount'])
            ? (int) round((float) $data['net_amount'])
            : null;

        return [
            'outcome' => $this->mapFluxPayStatus($rawStatus),
            'transaction_id' => isset($data['id']) ? (string) $data['id'] : null,
            'reference_id' => isset($data['reference_id']) ? (string) $data['reference_id'] : null,
            'transaction_status' => strtoupper($rawStatus),
            'method' => isset($data['method']) && $data['method'] !== '' ? strtolower((string) $data['method']) : null,
            'amount_idr' => $amountIdr,
            'fee_idr' => $feeIdr,
            'total_payment_idr' => $totalPaymentIdr,
            'net_amount_idr' => $netAmountIdr,
            'fee_bearer' => $feeBearer,
            'checkout_url' => isset($data['checkout_url']) ? (string) $data['checkout_url'] : null,
            'paid_at' => isset($data['paid_at']) ? (string) $data['paid_at'] : null,
            'cancelled_at' => isset($data['cancelled_at']) ? (string) $data['cancelled_at'] : null,
            'expires_at' => isset($data['expires_at']) ? (string) $data['expires_at'] : null,
            'request_id' => isset($rawEnvelope['request_id']) ? (string) $rawEnvelope['request_id'] : null,
            'raw' => $rawEnvelope,
        ];
    }

    private function normalizeTransactionResponse(array $trx, array $rawEnvelope, string $referenceId, int $requestedAmountIdr): array
    {
        $expiresAtRaw = $trx['expires_at'] ?? null;
        try {
            $expiresAt = $expiresAtRaw ? Carbon::parse((string) $expiresAtRaw) : now()->addMinutes(self::LINK_EXPIRY_MINUTES);
        } catch (\Throwable) {
            $expiresAt = now()->addMinutes(self::LINK_EXPIRY_MINUTES);
        }

        $checkoutUrl = (string) ($trx['checkout_url'] ?? '');
        $feeIdr = isset($trx['fee']) && is_numeric($trx['fee']) ? (int) round((float) $trx['fee']) : null;
        $totalPaymentIdr = isset($trx['total_payment']) && is_numeric($trx['total_payment'])
            ? (int) round((float) $trx['total_payment'])
            : null;
        $netAmountIdr = isset($trx['net_amount']) && is_numeric($trx['net_amount'])
            ? (int) round((float) $trx['net_amount'])
            : null;
        $feeBearer = isset($trx['fee_bearer']) && $trx['fee_bearer'] !== '' ? strtoupper((string) $trx['fee_bearer']) : null;
        $selectedMethod = isset($trx['method']) && $trx['method'] !== '' ? strtolower((string) $trx['method']) : null;

        return [
            'provider_transaction_id' => (string) $trx['id'],
            'provider_reference' => (string) ($trx['reference_id'] ?? $referenceId),
            'checkout_url' => $checkoutUrl,
            'expires_at' => $expiresAt,
            'status' => $this->mapFluxPayStatus((string) ($trx['status'] ?? 'pending')),
            'fee_idr' => $feeIdr,
            'total_payment_idr' => $totalPaymentIdr,
            'net_amount_idr' => $netAmountIdr,
            'fee_bearer' => $feeBearer,
            'method' => $selectedMethod,
            'instruction' => [
                'type' => 'FLUXPAY_HOSTED_CHECKOUT',
                'gateway' => 'FLUXPAY',
                'environment' => $this->getEnvironment(),
                'transaction_id' => (string) $trx['id'],
                'reference_id' => (string) ($trx['reference_id'] ?? $referenceId),
                'checkout_url' => $checkoutUrl,
                'payment_url' => $checkoutUrl,
                'amount_idr' => $requestedAmountIdr,
                'fee_idr' => $feeIdr,
                'total_payment_idr' => $totalPaymentIdr,
                'net_amount_idr' => $netAmountIdr,
                'fee_bearer' => $feeBearer,
                'selected_method' => $selectedMethod,
                'expires_at' => $expiresAt->toIso8601String(),
                'request_id' => $rawEnvelope['request_id'] ?? null,
            ],
            'raw' => $rawEnvelope,
        ];
    }

    /**
     * Performs HTTP call to FluxPay with sanitized logging, exponential backoff on 429/transient 5xx
     * (only safe retries: GET or POST carrying Idempotency-Key).
     */
    private function request(string $method, string $path, array $payload = [], ?string $idempotencyKey = null): array
    {
        $url = $this->getBaseUrl() . $path;
        $timeoutSec = max(5, (int) ceil(((int) config('finance.fluxpay.timeout_ms', 12000)) / 1000));
        $upperMethod = strtoupper($method);
        $canRetry = ($upperMethod === 'GET') || ($upperMethod === 'POST' && $idempotencyKey !== null);
        $maxAttempts = $canRetry ? 2 : 1;

        $lastError = null;
        for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
            $headers = [
                'X-Project-Slug' => $this->getProjectSlug(),
                'Accept' => 'application/json',
            ];
            if ($upperMethod !== 'GET') {
                $headers['Content-Type'] = 'application/json';
            }
            if ($idempotencyKey !== null && $idempotencyKey !== '') {
                $headers['Idempotency-Key'] = $idempotencyKey;
            }

            try {
                $req = Http::connectTimeout(5)
                    ->timeout($timeoutSec)
                    ->withToken($this->getApiKey())
                    ->withHeaders($headers);

                /** @var Response $response */
                $response = match ($upperMethod) {
                    'GET' => $req->get($url, $payload),
                    'POST' => $req->post($url, $payload),
                    default => throw new HttpException(500, 'Metode HTTP FluxPay tidak didukung.'),
                };
            } catch (ConnectionException $e) {
                $lastError = $e->getMessage();
                Log::warning('FluxPay connection error', [
                    'method' => $upperMethod,
                    'path' => $path,
                    'attempt' => $attempt,
                    'error' => Str::limit($e->getMessage(), 200),
                ]);
                if ($attempt < $maxAttempts) {
                    usleep(400_000 * $attempt);
                    continue;
                }
                throw new HttpException(504, 'Tidak dapat terhubung ke layanan pembayaran FluxPay. Silakan coba lagi.');
            }

            $requestId = (string) ($response->header('X-Request-Id') ?: ($response->json('request_id') ?? ''));
            $json = $response->json();

            if ($response->status() === 429 && $attempt < $maxAttempts) {
                $retryAfter = min(3, max(1, (int) ($response->header('Retry-After') ?: 1)));
                Log::warning('FluxPay rate limited (429), backing off', [
                    'path' => $path,
                    'retry_after_s' => $retryAfter,
                    'request_id' => $requestId,
                ]);
                sleep($retryAfter);
                continue;
            }

            if ($response->status() >= 500 && $attempt < $maxAttempts) {
                Log::warning('FluxPay transient 5xx, retrying safely', [
                    'path' => $path,
                    'http_status' => $response->status(),
                    'request_id' => $requestId,
                ]);
                usleep(400_000 * $attempt);
                continue;
            }

            if (!is_array($json)) {
                Log::error('FluxPay returned non-JSON response', [
                    'path' => $path,
                    'http_status' => $response->status(),
                    'request_id' => $requestId,
                ]);
                throw new HttpException(502, 'Respons layanan pembayaran FluxPay tidak valid.');
            }

            if (!$response->successful() || ($json['success'] ?? false) !== true) {
                $errCode = (string) ($json['error']['code'] ?? 'fluxpay_error');
                $errMsg = (string) ($json['error']['message'] ?? 'Permintaan ke FluxPay gagal.');
                Log::error('FluxPay API error', [
                    'method' => $upperMethod,
                    'path' => $path,
                    'http_status' => $response->status(),
                    'error_code' => $errCode,
                    'error_message' => Str::limit($errMsg, 240),
                    'request_id' => $requestId,
                ]);

                // Map upstream status cleanly
                $mappedStatus = match ($response->status()) {
                    400, 422 => 422,
                    401, 403 => 502,
                    404 => 404,
                    409 => 409,
                    429 => 429,
                    503 => 503,
                    default => 502,
                };
                throw new HttpException($mappedStatus, $this->toCustomerFriendlyError($errCode, $errMsg));
            }

            if ($requestId !== '' && !isset($json['request_id'])) {
                $json['request_id'] = $requestId;
            }
            return $json;
        }

        throw new HttpException(502, 'Gagal menghubungi layanan pembayaran FluxPay: ' . ($lastError ?: 'unknown error'));
    }

    private function toCustomerFriendlyError(string $code, string $upstreamMessage): string
    {
        return match ($code) {
            'amount_not_supported' => 'Nominal transaksi belum didukung oleh metode pembayaran yang tersedia saat ini.',
            'method_unavailable' => 'Metode pembayaran sedang tidak tersedia. Silakan coba beberapa saat lagi.',
            'rate_limit_exceeded' => 'Terlalu banyak permintaan pembayaran dalam waktu singkat. Silakan coba kembali sebentar lagi.',
            'api_maintenance' => 'Layanan pembayaran sedang dalam pemeliharaan sementara.',
            'invalid_credentials', 'missing_credentials' => 'Konfigurasi koneksi layanan pembayaran belum valid.',
            'project_not_approved', 'project_inactive', 'account_suspended', 'account_not_verified', 'ip_not_allowed' => 'Layanan pembayaran sedang belum dapat menerima transaksi baru.',
            default => $upstreamMessage !== '' ? $upstreamMessage : 'Pembayaran belum dapat diproses saat ini.',
        };
    }

    private function assertReadyForApiCall(): void
    {
        if ($this->getProjectSlug() === '' || $this->getApiKey() === '') {
            throw new HttpException(503, 'Kredensial FluxPay belum dikonfigurasi pada server.');
        }
        if ($this->hasEnvironmentKeyMismatch()) {
            throw new HttpException(503, 'Ketidakcocokan antara URL environment FluxPay dan awalan API key.');
        }
    }

    private function sanitizeReferenceId(string $ref): string
    {
        $clean = preg_replace('/[^A-Za-z0-9._\-:#\/]/', '-', trim($ref)) ?? '';
        $clean = substr($clean, 0, 64);
        return $clean !== '' ? $clean : ('SRV-' . strtoupper((string) Str::ulid()));
    }

    private function sanitizeIdempotencyKey(string $key): string
    {
        $clean = preg_replace('/[^A-Za-z0-9._\-:]/', '-', trim($key)) ?? '';
        if (strlen($clean) < 8) {
            $clean = 'srv-pay-' . str_pad($clean, 8, '0');
        }
        return substr($clean, 0, 64);
    }

    private function buildReturnUrl(
        string $paymentId,
        string $checkoutGroupId,
        string $referenceId,
        ?string $source = null,
        ?string $explicitCallbackUrl = null
    ): string {
        $webBase = rtrim((string) config('finance.fluxpay.callback_web_url', 'https://servio-tubes.vercel.app'), '/');
        if (!str_starts_with(strtolower($webBase), 'https://')) {
            $webBase = 'https://servio-tubes.vercel.app';
        }

        $trimmedExplicit = trim((string) ($explicitCallbackUrl ?? ''));
        if ($trimmedExplicit !== '') {
            $parsed = parse_url($trimmedExplicit);
            $scheme = strtolower((string) ($parsed['scheme'] ?? ''));
            $host = strtolower((string) ($parsed['host'] ?? ''));
            $portSuffix = isset($parsed['port']) ? ':' . (int) $parsed['port'] : '';
            $isTrustedHost = $host !== '' && (
                str_ends_with($host, '.vercel.app')
                || str_ends_with($host, '.web.app')
                || str_ends_with($host, '.firebaseapp.com')
            );

            // FluxPay strictly requires a valid https:// URL for return_url and cancel_url.
            if ($scheme === 'https' && $isTrustedHost) {
                $path = trim((string) ($parsed['path'] ?? ''), '/');
                $hasQuery = !empty($parsed['query']);
                if ($hasQuery && $path !== '' && strlen($trimmedExplicit) <= 240) {
                    return $trimmedExplicit;
                }
                $webBase = "https://{$host}{$portSuffix}";
            }
        }

        $orderDomain = str_starts_with($checkoutGroupId, 'CHK-JSA-') ? 'SERVICE' : 'PRODUCT';
        $orderRef = $checkoutGroupId;
        if ($orderDomain === 'SERVICE' && preg_match('/^CHK-JSA-(.+?)-(diagnosis|service_execution)(?:-att\d+)?$/i', $checkoutGroupId, $m)) {
            $orderRef = $m[1];
        }

        $normalizedSource = in_array($source, ['web', 'mobile'], true) ? $source : 'web';

        // Keep return_url compact (<= 230 chars so cancel_url with "&cancelled=1" stays <= 255 chars).
        // FluxPay automatically appends ?trx_id=...&reference_id=...; backend verifies using payment_id.
        $query = http_build_query([
            'payment_id' => $paymentId,
            'order_domain' => $orderDomain,
            'order_id' => $orderRef,
            'source' => $normalizedSource,
        ]);

        $url = "{$webBase}/payments/return?{$query}";
        if (strlen($url) > 230) {
            $minimalQuery = http_build_query([
                'payment_id' => $paymentId,
                'order_domain' => $orderDomain,
                'source' => $normalizedSource,
            ]);
            $url = "{$webBase}/payments/return?{$minimalQuery}";
        }

        return $url;
    }

    private function buildSafeCustomerPayload(array $details): array
    {
        $payload = [];

        $name = trim((string) ($details['name'] ?? ''));
        if ($name !== '') {
            $payload['name'] = Str::limit(preg_replace('/[^\p{L}\p{N}\s\.\-]+/u', ' ', $name) ?: 'Pelanggan Servio', 100, '');
        }

        $email = trim((string) ($details['email'] ?? ''));
        if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $payload['email'] = $email;
        }

        $digits = preg_replace('/\D+/', '', (string) ($details['phone'] ?? '')) ?? '';
        if (strlen($digits) >= 8 && strlen($digits) <= 15) {
            if (str_starts_with($digits, '62')) {
                $digits = '0' . substr($digits, 2);
            }
            $payload['phone'] = $digits;
        }

        return $payload;
    }

    private function maskKey(string $key): ?string
    {
        if ($key === '') {
            return null;
        }
        $len = strlen($key);
        if ($len <= 10) {
            return str_repeat('*', $len);
        }
        return substr($key, 0, 8) . str_repeat('*', max(4, $len - 12)) . substr($key, -4);
    }
}

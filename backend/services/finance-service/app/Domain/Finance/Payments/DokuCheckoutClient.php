<?php

declare(strict_types=1);

namespace App\Domain\Finance\Payments;

use App\Models\PaymentConfiguration;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class DokuCheckoutClient
{
    public const CHECKOUT_PATH = '/checkout/v1/payment';
    public const STATUS_PATH_PREFIX = '/orders/v1/status/';
    public const DEFAULT_WEBHOOK_PATH = '/api/v1/finance/webhooks/doku';

    public function isEnabled(): bool
    {
        return strtolower((string) config('finance.payment_driver', 'mock')) === 'doku'
            && $this->getClientId() !== ''
            && $this->getSecretKey() !== '';
    }

    public function getClientId(): string
    {
        return trim((string) config('finance.doku.client_id', ''), " \t\n\r\0\x0B\"'");
    }

    public function getSecretKey(): string
    {
        return trim((string) config('finance.doku.secret_key', ''), " \t\n\r\0\x0B\"'");
    }

    public function getBaseUrl(): string
    {
        $configured = rtrim(trim((string) config('finance.doku.base_url', ''), " \t\n\r\0\x0B\"'"), '/');
        if ($configured !== '') {
            // Defensively strip accidental endpoint path suffixes (e.g. /checkout/v1/payment)
            foreach ([self::CHECKOUT_PATH, self::STATUS_PATH_PREFIX] as $suffix) {
                $trimmedSuffix = rtrim($suffix, '/');
                if ($trimmedSuffix !== '' && str_ends_with(strtolower($configured), strtolower($trimmedSuffix))) {
                    $configured = rtrim(substr($configured, 0, -strlen($trimmedSuffix)), '/');
                }
            }
            $parsed = parse_url($configured);
            if (!empty($parsed['scheme']) && !empty($parsed['host'])) {
                $port = isset($parsed['port']) ? ':' . (int) $parsed['port'] : '';
                return strtolower((string) $parsed['scheme']) . '://' . strtolower((string) $parsed['host']) . $port;
            }
            return $configured;
        }

        return strtolower((string) config('finance.doku.env', 'production')) === 'sandbox'
            ? 'https://api-sandbox.doku.com'
            : 'https://api.doku.com';
    }

    public function getSafeStatusSummary(): array
    {
        $driver = strtolower((string) config('finance.payment_driver', 'mock'));
        $env = strtolower((string) config('finance.doku.env', 'production'));
        $clientId = $this->getClientId();
        $secretKey = $this->getSecretKey();

        return [
            'driver' => $driver,
            'gateway_name' => 'DOKU Checkout',
            'checkout_mode' => 'HOSTED_CHECKOUT',
            'environment' => $env,
            'base_url' => $this->getBaseUrl(),
            'has_client_id' => $clientId !== '',
            'client_id_masked' => $this->maskKey($clientId),
            'has_secret_key' => $secretKey !== '',
            'secret_key_masked' => $this->maskKey($secretKey),
            'white_label_mode' => false,
            'payment_expiry_hours' => (int) config('finance.payment_expiry_hours', 6),
            'webhook_path' => (string) config('finance.doku.webhook_path', self::DEFAULT_WEBHOOK_PATH),
            'callback_web_url' => rtrim((string) config('finance.doku.callback_web_url', 'https://servio-tubes.vercel.app'), '/'),
        ];
    }

    private function maskKey(string $key): ?string
    {
        if ($key === '') {
            return null;
        }
        $len = strlen($key);
        if ($len <= 8) {
            return str_repeat('*', $len);
        }

        return substr($key, 0, 6) . str_repeat('*', max(4, $len - 10)) . substr($key, -4);
    }

    /**
     * Generate DOKU Digest: Base64(SHA256(rawJsonBytes)).
     */
    public function generateDigest(string $rawBody): string
    {
        return base64_encode(hash('sha256', $rawBody, true));
    }

    /**
     * Generate DOKU HMAC-SHA256 Signature (without Digest for GET, with Digest for POST/Webhook).
     */
    public function generateSignature(
        string $clientId,
        string $requestId,
        string $requestTimestamp,
        string $requestTarget,
        string $secretKey,
        ?string $digest = null
    ): string {
        $lines = [
            "Client-Id:{$clientId}",
            "Request-Id:{$requestId}",
            "Request-Timestamp:{$requestTimestamp}",
            "Request-Target:{$requestTarget}",
        ];

        if ($digest !== null && $digest !== '') {
            $lines[] = "Digest:{$digest}";
        }

        $stringToSign = implode("\n", $lines);
        $hmac = base64_encode(hash_hmac('sha256', $stringToSign, $secretKey, true));

        return "HMACSHA256={$hmac}";
    }

    /**
     * Verify incoming DOKU HTTP Webhook Notification signature using constant-time comparison.
     *
     * @return array{valid: bool, reason: ?string, matched_target: ?string}
     */
    public function verifyWebhookSignature(Request $request, string $rawBody): array
    {
        $configuredClientId = $this->getClientId();
        $secretKey = $this->getSecretKey();

        if ($configuredClientId === '' || $secretKey === '') {
            return [
                'valid' => false,
                'reason' => 'DOKU_CREDENTIALS_MISSING',
                'matched_target' => null,
            ];
        }

        $incomingClientId = trim((string) $request->header('Client-Id', ''));
        $requestId = trim((string) $request->header('Request-Id', ''));
        $requestTimestamp = trim((string) $request->header('Request-Timestamp', ''));
        $incomingSignature = trim((string) $request->header('Signature', ''));

        if ($incomingClientId === '' || $requestId === '' || $requestTimestamp === '' || $incomingSignature === '') {
            return [
                'valid' => false,
                'reason' => 'MISSING_DOKU_SIGNATURE_HEADERS',
                'matched_target' => null,
            ];
        }

        if (!hash_equals($configuredClientId, $incomingClientId)) {
            return [
                'valid' => false,
                'reason' => 'CLIENT_ID_MISMATCH',
                'matched_target' => null,
            ];
        }

        $digest = $this->generateDigest($rawBody);
        $configuredTarget = '/' . ltrim((string) config('finance.doku.webhook_path', self::DEFAULT_WEBHOOK_PATH), '/');
        $rawRequestUri = (string) $request->getRequestUri();
        $pathOnly = '/' . ltrim((string) $request->path(), '/');
        $uriNoQuery = explode('?', $rawRequestUri, 2)[0] ?: $pathOnly;

        $candidateTargets = array_values(array_unique(array_filter([
            $configuredTarget,
            self::DEFAULT_WEBHOOK_PATH,
            '/finance-service' . self::DEFAULT_WEBHOOK_PATH,
            $uriNoQuery,
            $rawRequestUri,
            $pathOnly,
        ])));

        foreach ($candidateTargets as $target) {
            $expected = $this->generateSignature(
                clientId: $incomingClientId,
                requestId: $requestId,
                requestTimestamp: $requestTimestamp,
                requestTarget: $target,
                secretKey: $secretKey,
                digest: $digest
            );

            if (hash_equals($expected, $incomingSignature)) {
                return [
                    'valid' => true,
                    'reason' => null,
                    'matched_target' => $target,
                ];
            }
        }

        return [
            'valid' => false,
            'reason' => 'SIGNATURE_MISMATCH',
            'matched_target' => null,
        ];
    }

    /**
     * Safely verify DOKU API credentials & HMAC signature using a read-only GET probe.
     */
    public function probeConnection(): array
    {
        $clientId = $this->getClientId();
        $secretKey = $this->getSecretKey();
        $env = strtolower((string) config('finance.doku.env', 'production'));
        $baseUrl = $this->getBaseUrl();

        if ($clientId === '' || $secretKey === '') {
            return [
                'connected' => false,
                'environment' => $env,
                'base_url' => $baseUrl,
                'message' => 'Kredensial DOKU (DOKU_CLIENT_ID / DOKU_SECRET_KEY) belum dikonfigurasi.',
            ];
        }

        $probeInvoice = 'SRV-HEALTH-PROBE-NONEXISTENT';
        $target = self::STATUS_PATH_PREFIX . $probeInvoice;
        $requestId = (string) Str::uuid();
        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $signature = $this->generateSignature(
            clientId: $clientId,
            requestId: $requestId,
            requestTimestamp: $timestamp,
            requestTarget: $target,
            secretKey: $secretKey,
            digest: null
        );

        $startedAt = microtime(true);
        try {
            $response = Http::connectTimeout(5)
                ->timeout(10)
                ->withHeaders([
                    'Client-Id' => $clientId,
                    'Request-Id' => $requestId,
                    'Request-Timestamp' => $timestamp,
                    'Signature' => $signature,
                    'Accept' => 'application/json',
                ])
                ->get("{$baseUrl}{$target}");

            $durationMs = (int) round((microtime(true) - $startedAt) * 1000);
            $status = $response->status();
            $json = $response->json();
            $jsonArr = is_array($json) ? $json : [];
            $errorCode = $this->extractErrorCode($jsonArr);
            $errorMessage = $this->extractErrorMessage($jsonArr, $response->body());
            $dateHeader = trim((string) $response->header('Date'));
            $clockSkewSeconds = null;
            if ($dateHeader !== '') {
                $remoteTs = strtotime($dateHeader);
                if ($remoteTs !== false) {
                    $clockSkewSeconds = time() - $remoteTs;
                }
            }

            // 404 or "not found" proves HMAC signature & Client-Id were accepted cleanly by DOKU
            if ($status === 404 || $response->successful() || str_contains(strtolower($errorMessage), 'not found')) {
                $envLabel = $env === 'production' ? 'Production' : 'Sandbox';
                return [
                    'connected' => true,
                    'environment' => $env,
                    'base_url' => $baseUrl,
                    'http_status' => $status,
                    'error_code' => $errorCode,
                    'clock_skew_seconds' => $clockSkewSeconds,
                    'duration_ms' => $durationMs,
                    'message' => "Koneksi DOKU Checkout {$envLabel} terhubung dan signature HMAC-SHA256 tervalidasi.",
                ];
            }

            Log::warning('DOKU Checkout connection probe rejected', [
                'doku_request_id' => $requestId,
                'endpoint' => $target,
                'base_url' => $baseUrl,
                'env' => $env,
                'client_id_masked' => $this->maskKey($clientId),
                'http_status' => $status,
                'error_code' => $errorCode,
                'error_message' => $this->sanitizeString($errorMessage),
                'clock_skew_seconds' => $clockSkewSeconds,
                'duration_ms' => $durationMs,
            ]);

            if ($status === 401 || $status === 403) {
                return [
                    'connected' => false,
                    'environment' => $env,
                    'base_url' => $baseUrl,
                    'http_status' => $status,
                    'error_code' => $errorCode,
                    'clock_skew_seconds' => $clockSkewSeconds,
                    'duration_ms' => $durationMs,
                    'message' => 'Autentikasi DOKU ditolak (' . $status . '). Periksa DOKU_CLIENT_ID dan DOKU_SECRET_KEY.',
                ];
            }

            return [
                'connected' => false,
                'environment' => $env,
                'base_url' => $baseUrl,
                'http_status' => $status,
                'error_code' => $errorCode,
                'clock_skew_seconds' => $clockSkewSeconds,
                'duration_ms' => $durationMs,
                'message' => 'DOKU Checkout merespons status HTTP ' . $status . ($errorMessage !== '' ? ": {$errorMessage}" : '.'),
            ];
        } catch (\Throwable $e) {
            Log::warning('DOKU Checkout connection probe failed', [
                'doku_request_id' => $requestId,
                'endpoint' => $target,
                'base_url' => $baseUrl,
                'env' => $env,
                'client_id_masked' => $this->maskKey($clientId),
                'exception' => get_class($e),
                'error' => $this->sanitizeString($e->getMessage()),
                'duration_ms' => (int) round((microtime(true) - $startedAt) * 1000),
            ]);
            return [
                'connected' => false,
                'environment' => $env,
                'base_url' => $baseUrl,
                'message' => 'Tidak dapat menjangkau endpoint DOKU Checkout saat ini.',
            ];
        }
    }

    /**
     * Create a DOKU Checkout payment session via POST /checkout/v1/payment.
     */
    public function createCheckoutPayment(
        PaymentConfiguration $channel,
        string $paymentId,
        string $checkoutGroupId,
        string $invoiceNumber,
        int $grossAmountIdr,
        Carbon $issuedAt,
        Carbon $expiresAt,
        array $customerDetails = [],
        string $itemSummary = 'Pembayaran Transaksi Servio',
        ?string $source = null,
        ?string $explicitCallbackUrl = null
    ): array {
        $clientId = $this->getClientId();
        $secretKey = $this->getSecretKey();
        $baseUrl = $this->getBaseUrl();
        $timeoutSec = min(20, max(5, (int) ceil(((int) config('finance.doku.timeout_ms', 12000)) / 1000)));
        $dokuEnv = strtolower((string) config('finance.doku.env', 'production'));

        if ($clientId === '' || $secretKey === '') {
            throw new HttpException(503, 'Kredensial DOKU Checkout belum dikonfigurasi pada Finance Service.');
        }

        if ($grossAmountIdr < 1) {
            throw new HttpException(422, 'Nominal transaksi DOKU minimal Rp 1.');
        }

        $channelCode = strtoupper((string) $channel->code);
        $dueMinutes = max(
            1,
            min(999999, (int) ceil(max(60, now()->diffInSeconds($expiresAt, false)) / 60))
        );

        $callbackUrl = $this->buildCallbackUrl(
            paymentId: $paymentId,
            checkoutGroupId: $checkoutGroupId,
            invoiceNumber: $invoiceNumber,
            source: $source,
            explicitCallbackUrl: $explicitCallbackUrl
        );
        $cancelCallbackUrl = $callbackUrl . (str_contains($callbackUrl, '?') ? '&' : '?') . 'cancelled=1';

        $orderDomain = str_starts_with($checkoutGroupId, 'CHK-JSA-') ? 'SERVICE' : 'PRODUCT';
        $safeItemId = Str::limit(
            preg_replace('/[^A-Za-z0-9\-_]/', '', $checkoutGroupId) ?: 'ITEM-SERVIO',
            32,
            ''
        );
        $safeItemName = Str::limit(
            trim(preg_replace('/[^\p{L}\p{N}\s\-\.\#\/]+/u', ' ', $itemSummary) ?: 'Pembayaran Servio'),
            80,
            ''
        );

        $paymentSection = [
            'payment_due_date' => $dueMinutes,
        ];
        // Intentionally omit payment_method_types so DOKU Checkout always displays
        // all payment channels activated directly in the DOKU Back Office dashboard.

        $payload = [
            'order' => [
                'amount' => $grossAmountIdr,
                'invoice_number' => $invoiceNumber,
                'currency' => 'IDR',
                'callback_url' => $callbackUrl,
                'callback_url_cancel' => $cancelCallbackUrl,
                'callback_url_result' => $callbackUrl,
                'language' => 'ID',
                'auto_redirect' => true,
                'disable_retry_payment' => false,
                'line_items' => [
                    [
                        'id' => $safeItemId,
                        'name' => $safeItemName,
                        'quantity' => 1,
                        'price' => $grossAmountIdr,
                    ],
                ],
            ],
            'payment' => $paymentSection,
        ];

        $customerPayload = $this->buildSafeCustomerPayload($customerDetails);
        if (!empty($customerPayload)) {
            $payload['customer'] = $customerPayload;
        }

        $rawBody = json_encode($payload, JSON_UNESCAPED_SLASHES);
        if ($rawBody === false) {
            throw new HttpException(500, 'Gagal menyusun payload JSON untuk DOKU Checkout.');
        }

        $requestId = (string) Str::uuid();
        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $digest = $this->generateDigest($rawBody);
        $signature = $this->generateSignature(
            clientId: $clientId,
            requestId: $requestId,
            requestTimestamp: $timestamp,
            requestTarget: self::CHECKOUT_PATH,
            secretKey: $secretKey,
            digest: $digest
        );

        $endpoint = "{$baseUrl}" . self::CHECKOUT_PATH;
        $callbackHost = parse_url($callbackUrl, PHP_URL_HOST) ?: null;
        $startedAt = microtime(true);

        try {
            $response = Http::connectTimeout(min(5, $timeoutSec))
                ->timeout($timeoutSec)
                ->withHeaders([
                    'Client-Id' => $clientId,
                    'Request-Id' => $requestId,
                    'Request-Timestamp' => $timestamp,
                    'Signature' => $signature,
                    'Accept' => 'application/json',
                ])
                ->withBody($rawBody, 'application/json')
                ->post($endpoint);
        } catch (\Illuminate\Http\Client\ConnectionException $e) {
            Log::warning('DOKU Checkout connection timeout', [
                'doku_request_id' => $requestId,
                'endpoint' => self::CHECKOUT_PATH,
                'base_url' => $baseUrl,
                'env' => $dokuEnv,
                'client_id_masked' => $this->maskKey($clientId),
                'checkout_group_id' => $checkoutGroupId,
                'invoice_number' => $invoiceNumber,
                'channel_code' => $channelCode,
                'amount_idr' => $grossAmountIdr,
                'duration_ms' => (int) round((microtime(true) - $startedAt) * 1000),
                'error' => $this->sanitizeString($e->getMessage()),
            ]);
            throw new HttpException(504, 'Koneksi ke DOKU Checkout terputus atau melewati batas waktu. Silakan coba lagi.');
        }

        $durationMs = (int) round((microtime(true) - $startedAt) * 1000);
        $rawResponseBody = $response->body();
        $decoded = $response->json();
        $data = is_array($decoded) ? $decoded : [];

        if (!$response->successful()) {
            $httpStatus = $response->status();
            $errCode = $this->extractErrorCode($data);
            $errMsg = $this->extractErrorMessage($data, $rawResponseBody);

            Log::error('DOKU Checkout creation failed', [
                'doku_request_id' => $requestId,
                'endpoint' => self::CHECKOUT_PATH,
                'base_url' => $baseUrl,
                'env' => $dokuEnv,
                'client_id_masked' => $this->maskKey($clientId),
                'checkout_group_id' => $checkoutGroupId,
                'invoice_number' => $invoiceNumber,
                'channel_code' => $channelCode,
                'amount_idr' => $grossAmountIdr,
                'callback_host' => $callbackHost,
                'callback_url_length' => strlen($callbackUrl),
                'has_customer_email' => isset($customerPayload['email']),
                'has_customer_phone' => isset($customerPayload['phone']),
                'http_status' => $httpStatus,
                'doku_error_code' => $errCode,
                'doku_error_message' => $this->sanitizeString($errMsg),
                'duration_ms' => $durationMs,
            ]);

            $detail = $errMsg !== '' ? $errMsg : "HTTP {$httpStatus}";
            if ($errCode !== null && !str_contains($detail, $errCode)) {
                $detail = "[{$errCode}] {$detail}";
            }
            throw new HttpException(502, 'Gagal membuat sesi pembayaran di DOKU Checkout: ' . $this->sanitizeString($detail, 300));
        }

        $paymentData = $data['response']['payment'] ?? $data['payment'] ?? [];
        $orderData = $data['response']['order'] ?? $data['order'] ?? [];
        $paymentUrl = trim((string) ($paymentData['url'] ?? ''));

        if ($paymentUrl === '') {
            Log::error('DOKU Checkout did not return payment.url', [
                'doku_request_id' => $requestId,
                'endpoint' => self::CHECKOUT_PATH,
                'base_url' => $baseUrl,
                'env' => $dokuEnv,
                'checkout_group_id' => $checkoutGroupId,
                'invoice_number' => $invoiceNumber,
                'http_status' => $response->status(),
                'duration_ms' => $durationMs,
                'response_keys' => array_keys($data),
                'body_sanitized' => $this->sanitizeForLog($data),
            ]);
            throw new HttpException(502, 'DOKU Checkout tidak mengembalikan tautan pembayaran yang valid.');
        }

        Log::info('DOKU Checkout session created', [
            'doku_request_id' => $requestId,
            'endpoint' => self::CHECKOUT_PATH,
            'env' => $dokuEnv,
            'checkout_group_id' => $checkoutGroupId,
            'invoice_number' => $invoiceNumber,
            'http_status' => $response->status(),
            'duration_ms' => $durationMs,
            'payment_url_host' => parse_url($paymentUrl, PHP_URL_HOST) ?: null,
        ]);

        $tokenId = isset($paymentData['token_id']) ? (string) $paymentData['token_id'] : null;
        $expiredDateRaw = isset($paymentData['expired_date']) ? (string) $paymentData['expired_date'] : null;
        $parsedExpiry = $this->parseDokuExpiry($expiredDateRaw) ?? $expiresAt;
        $returnedInvoice = trim((string) ($orderData['invoice_number'] ?? $invoiceNumber));

        return [
            'provider_reference' => $returnedInvoice,
            'external_status' => 'PENDING',
            'expires_at' => $parsedExpiry,
            'payment_url' => $paymentUrl,
            'token_id' => $tokenId,
            'raw' => $data,
            'instruction' => [
                'type' => 'DOKU_CHECKOUT',
                'gateway' => 'DOKU',
                'environment' => strtolower((string) config('finance.doku.env', 'production')),
                'order_domain' => $orderDomain,
                'channel_code' => $channelCode,
                'channel_name' => $channel->name,
                'invoice_number' => $returnedInvoice,
                'token_id' => $tokenId,
                'payment_url' => $paymentUrl,
                'checkout_url' => $paymentUrl,
                'redirect_url' => $paymentUrl,
                'callback_url' => $callbackUrl,
                'expired_date' => $expiredDateRaw,
                'payment_due_date_minutes' => $dueMinutes,
                'payment_method_types' => ['ALL_ACTIVE_CHANNELS'],
                'instructions' => [
                    'Klik tombol "Bayar via DOKU Checkout" untuk membuka halaman pembayaran resmi DOKU.',
                    "Pilih atau selesaikan pembayaran melalui kanal {$channel->name} sebelum batas waktu berakhir.",
                    'Setelah menyelesaikan pembayaran di DOKU, kembali ke Servio untuk memverifikasi status otomatis dari backend.',
                ],
            ],
        ];
    }

    /**
     * Actively inspect current transaction status via GET /orders/v1/status/{invoice_number}.
     */
    public function getOrderStatus(string $invoiceNumber): array
    {
        $clientId = $this->getClientId();
        $secretKey = $this->getSecretKey();
        $baseUrl = $this->getBaseUrl();
        $timeoutSec = min(20, max(5, (int) ceil(((int) config('finance.doku.timeout_ms', 12000)) / 1000)));
        $dokuEnv = strtolower((string) config('finance.doku.env', 'production'));

        if ($clientId === '' || $secretKey === '' || trim($invoiceNumber) === '') {
            return ['outcome' => 'PENDING', 'raw' => null];
        }

        $safeInvoice = rawurlencode(trim($invoiceNumber));
        $target = self::STATUS_PATH_PREFIX . $safeInvoice;
        $requestId = (string) Str::uuid();
        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $signature = $this->generateSignature(
            clientId: $clientId,
            requestId: $requestId,
            requestTimestamp: $timestamp,
            requestTarget: $target,
            secretKey: $secretKey,
            digest: null
        );

        try {
            $response = Http::timeout($timeoutSec)
                ->withHeaders([
                    'Client-Id' => $clientId,
                    'Request-Id' => $requestId,
                    'Request-Timestamp' => $timestamp,
                    'Signature' => $signature,
                    'Accept' => 'application/json',
                ])
                ->get("{$baseUrl}{$target}");

            $data = is_array($response->json()) ? $response->json() : [];
            if (!$response->successful()) {
                if ($response->status() !== 404) {
                    Log::warning('DOKU Checkout status sync returned non-success', [
                        'doku_request_id' => $requestId,
                        'endpoint' => $target,
                        'invoice_number' => $invoiceNumber,
                        'http_status' => $response->status(),
                        'error_code' => $this->extractErrorCode($data),
                        'error_message' => $this->sanitizeString($this->extractErrorMessage($data, $response->body())),
                    ]);
                }
                return [
                    'outcome' => 'PENDING',
                    'transaction_status' => 'UNKNOWN',
                    'raw' => $data,
                ];
            }

            $tx = $data['transaction'] ?? [];
            $order = $data['order'] ?? [];
            $txStatus = strtoupper((string) ($tx['status'] ?? ''));
            $orderStatus = strtoupper((string) ($order['status'] ?? ''));
            $amountRaw = $order['amount'] ?? $tx['amount'] ?? null;

            return [
                'outcome' => $this->mapDokuStatus($txStatus, $orderStatus),
                'transaction_status' => $txStatus !== '' ? $txStatus : $orderStatus,
                'order_status' => $orderStatus,
                'transaction_id' => $tx['original_request_id'] ?? ($tx['payment_code'] ?? $invoiceNumber),
                'invoice_number' => $order['invoice_number'] ?? $invoiceNumber,
                'gross_amount_idr' => $amountRaw !== null ? (int) round((float) $amountRaw) : null,
                'payment_channel' => $data['channel']['id'] ?? ($tx['payment_channel'] ?? null),
                'raw' => $data,
            ];
        } catch (\Throwable $e) {
            Log::warning('DOKU Checkout status sync exception', [
                'doku_request_id' => $requestId,
                'endpoint' => $target,
                'invoice_number' => $invoiceNumber,
                'exception' => get_class($e),
                'error' => $this->sanitizeString($e->getMessage()),
            ]);
            return ['outcome' => 'PENDING', 'raw' => null];
        }
    }

    private function extractErrorCode(array $data): ?string
    {
        $candidates = [
            $data['error']['code'] ?? null,
            $data['error']['type'] ?? null,
            $data['code'] ?? null,
        ];
        foreach ($candidates as $candidate) {
            if (is_string($candidate) && trim($candidate) !== '') {
                return trim($candidate);
            }
        }
        return null;
    }

    private function extractErrorMessage(array $data, string $rawBody): string
    {
        $parts = [];
        $sources = [
            $data['error']['message'] ?? null,
            $data['error_messages'] ?? null,
            $data['message'] ?? null,
        ];
        foreach ($sources as $source) {
            if (is_string($source) && trim($source) !== '') {
                $parts[] = trim($source);
            } elseif (is_array($source)) {
                array_walk_recursive($source, function ($v) use (&$parts): void {
                    if (is_scalar($v) && trim((string) $v) !== '') {
                        $parts[] = trim((string) $v);
                    }
                });
            }
            if (!empty($parts)) {
                return implode('; ', array_values(array_unique($parts)));
            }
        }

        $trimmedBody = trim(preg_replace('/\s+/', ' ', strip_tags($rawBody)) ?? '');
        return $trimmedBody !== '' ? Str::limit($trimmedBody, 300, '...') : '';
    }

    private function sanitizeString(string $value, int $limit = 400): string
    {
        $redacted = $value;
        $secretKey = $this->getSecretKey();
        if ($secretKey !== '') {
            $redacted = str_replace($secretKey, '<REDACTED>', $redacted);
        }
        $redacted = preg_replace('/HMACSHA256=[A-Za-z0-9+\/=]+/i', 'HMACSHA256=<REDACTED>', $redacted) ?? $redacted;
        $redacted = preg_replace('/(secret[_-]?key|signature|authorization|password|token)["\']?\s*[:=]\s*["\']?[^"\'\s,}]+/i', '$1=<REDACTED>', $redacted) ?? $redacted;
        $redacted = preg_replace('/\s+/', ' ', trim($redacted)) ?? '';
        return Str::limit($redacted, $limit, '...');
    }

    private function sanitizeForLog(mixed $value): mixed
    {
        if (is_array($value)) {
            $out = [];
            foreach ($value as $k => $v) {
                $keyLower = strtolower((string) $k);
                if (
                    str_contains($keyLower, 'secret')
                    || str_contains($keyLower, 'signature')
                    || str_contains($keyLower, 'password')
                    || str_contains($keyLower, 'authorization')
                    || str_contains($keyLower, 'token')
                    || $keyLower === 'email'
                    || $keyLower === 'phone'
                ) {
                    $out[$k] = '<REDACTED>';
                } else {
                    $out[$k] = $this->sanitizeForLog($v);
                }
            }
            return $out;
        }
        if (is_string($value)) {
            return $this->sanitizeString($value, 200);
        }
        return $value;
    }

    public function mapDokuStatus(string $txStatus, string $orderStatus = ''): string
    {
        $tx = strtoupper(trim($txStatus));
        $ord = strtoupper(trim($orderStatus));

        if (in_array($tx, ['SUCCESS', 'SETTLED', 'CAPTURED', 'PAID'], true) || $ord === 'ORDER_COMPLETED') {
            return 'PAID';
        }

        if ($tx === 'EXPIRED' || $ord === 'ORDER_EXPIRED') {
            return 'EXPIRED';
        }

        if (in_array($tx, ['FAILED', 'CANCELLED', 'VOIDED', 'REJECTED', 'DENIED'], true) || in_array($ord, ['ORDER_CANCELLED', 'ORDER_FAILED'], true)) {
            return 'FAILED';
        }

        return 'PENDING';
    }

    /**
     * Map Servio Option B channel code to DOKU Checkout payment_method_types identifiers.
     *
     * @return string[]|null
     */
    public function mapChannelToDokuPaymentMethodTypes(string $channelCode): ?array
    {
        return match (strtoupper(trim($channelCode))) {
            'QRIS' => ['QRIS'],
            'VA_BCA' => ['VIRTUAL_ACCOUNT_BCA'],
            'VA_BNI' => ['VIRTUAL_ACCOUNT_BNI'],
            'VA_BRI' => ['VIRTUAL_ACCOUNT_BRI'],
            'VA_MANDIRI' => ['VIRTUAL_ACCOUNT_BANK_MANDIRI'],
            'VA_PERMATA' => ['VIRTUAL_ACCOUNT_BANK_PERMATA'],
            'VA' => [
                'VIRTUAL_ACCOUNT_BCA',
                'VIRTUAL_ACCOUNT_BANK_MANDIRI',
                'VIRTUAL_ACCOUNT_BRI',
                'VIRTUAL_ACCOUNT_BNI',
                'VIRTUAL_ACCOUNT_BANK_PERMATA',
            ],
            'EWALLET', 'EMONEY' => ['EMONEY_OVO', 'EMONEY_DANA', 'EMONEY_SHOPEE_PAY', 'EMONEY_LINKAJA'],
            'CREDIT_CARD' => ['CREDIT_CARD'],
            default => null, // DOKU_CHECKOUT / DOKU exposes all channels activated in DOKU Back Office
        };
    }

    private function buildCallbackUrl(
        string $paymentId,
        string $checkoutGroupId,
        string $invoiceNumber,
        ?string $source = null,
        ?string $explicitCallbackUrl = null
    ): string {
        $webBase = rtrim((string) config('finance.doku.callback_web_url', 'https://servio-tubes.vercel.app'), '/');
        if (!str_starts_with($webBase, 'http')) {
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
                || in_array($host, ['localhost', '127.0.0.1'], true)
            );
            $isAllowedScheme = $scheme === 'https' || ($scheme === 'http' && in_array($host, ['localhost', '127.0.0.1'], true));

            if ($isAllowedScheme && $isTrustedHost) {
                $path = trim((string) ($parsed['path'] ?? ''), '/');
                $hasQuery = !empty($parsed['query']);
                if ($hasQuery && $path !== '') {
                    return $trimmedExplicit;
                }
                $webBase = "{$scheme}://{$host}{$portSuffix}";
            }
        }

        $orderDomain = str_starts_with($checkoutGroupId, 'CHK-JSA-') ? 'SERVICE' : 'PRODUCT';
        $orderRef = $checkoutGroupId;
        if ($orderDomain === 'SERVICE' && preg_match('/^CHK-JSA-(.+?)-(diagnosis|service_execution)(?:-att\d+)?$/i', $checkoutGroupId, $m)) {
            $orderRef = $m[1];
        }

        $normalizedSource = in_array($source, ['web', 'mobile'], true) ? $source : 'web';
        $fullQuery = http_build_query([
            'payment_id' => $paymentId,
            'order_domain' => $orderDomain,
            'order_id' => $orderRef,
            'source' => $normalizedSource,
        ]);

        $url = "{$webBase}/payments/doku-return?{$fullQuery}";
        // DOKU Checkout strictly enforces max 255 characters for callback_url & callback_url_cancel (+ "&cancelled=1" = 12 chars)
        if (strlen($url) > 240) {
            $minimalQuery = http_build_query([
                'payment_id' => $paymentId,
                'order_domain' => $orderDomain,
                'source' => $normalizedSource,
            ]);
            $url = "{$webBase}/payments/doku-return?{$minimalQuery}";
        }

        return $url;
    }

    private function buildSafeCustomerPayload(array $details): array
    {
        $payload = [];

        $id = trim((string) ($details['id'] ?? ''));
        if ($id !== '') {
            $payload['id'] = Str::limit($id, 50, '');
        }

        $name = trim((string) ($details['name'] ?? ''));
        if ($name !== '') {
            $payload['name'] = Str::limit(preg_replace('/[^\p{L}\p{N}\s\.\-]+/u', ' ', $name) ?: 'Pelanggan Servio', 50, '');
        }

        $email = trim((string) ($details['email'] ?? ''));
        if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $payload['email'] = $email;
        }

        $digits = preg_replace('/\D+/', '', (string) ($details['phone'] ?? '')) ?? '';
        if (strlen($digits) >= 8 && strlen($digits) <= 15) {
            if (str_starts_with($digits, '0')) {
                $digits = '62' . substr($digits, 1);
            }
            $payload['phone'] = $digits;
        }

        return $payload;
    }

    private function parseDokuExpiry(?string $value): ?Carbon
    {
        if (!$value || trim($value) === '') {
            return null;
        }

        $trimmed = trim($value);

        try {
            // DOKU Checkout returns compact UTC format YYYYMMDDHHmmss
            if (preg_match('/^\d{14}$/', $trimmed) === 1) {
                return Carbon::createFromFormat('YmdHis', $trimmed, 'UTC')
                    ->setTimezone(config('app.timezone', 'Asia/Jakarta'));
            }

            return Carbon::parse($trimmed)->setTimezone(config('app.timezone', 'Asia/Jakarta'));
        } catch (\Throwable) {
            return null;
        }
    }
}


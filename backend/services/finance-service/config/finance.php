<?php

return [
    'payment_driver' => strtolower(trim((string) env('PAYMENT_GATEWAY', env('FINANCE_PAYMENT_DRIVER', 'doku')))), // 'fluxpay', 'doku', 'midtrans', or 'mock'
    'mock_payment_enabled' => filter_var(env('FINANCE_MOCK_PAYMENT_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
    'mock_payout_enabled' => filter_var(env('FINANCE_MOCK_PAYOUT_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
    'withdrawal_mode' => strtolower(trim((string) env('FINANCE_WITHDRAWAL_MODE', 'manual_admin'))),
    'internal_service_key' => env('FINANCE_INTERNAL_SERVICE_KEY'),
    'gateway_key' => env('FINANCE_GATEWAY_KEY'),
    'step_up_secret' => env('FINANCE_STEP_UP_SECRET'),
    'platform_subsidy_enabled' => env('FINANCE_PLATFORM_SUBSIDY_ENABLED', false),

    'fluxpay' => [
        'base_url' => rtrim((string) env('FLUXPAY_BASE_URL', 'https://api.fluxpay.id/v1'), '/'),
        'project_slug' => env('FLUXPAY_PROJECT_SLUG', ''),
        'api_key' => env('FLUXPAY_API_KEY', ''),
        'webhook_path' => env('FLUXPAY_WEBHOOK_PATH', '/api/v1/finance/webhooks/fluxpay'),
        'callback_web_url' => rtrim((string) env('FLUXPAY_CALLBACK_URL', env('APP_FRONTEND_URL', 'https://servio-tubes.vercel.app')), '/'),
        'timeout_ms' => (int) env('FLUXPAY_TIMEOUT_MS', 15000),
        'payment_link_expiry_minutes' => 30,
    ],

    'doku' => [
        'env' => strtolower(trim((string) env('DOKU_ENV', 'production'))),
        'client_id' => env('DOKU_CLIENT_ID', ''),
        'secret_key' => env('DOKU_SECRET_KEY', ''),
        'base_url' => env('DOKU_BASE_URL', strtolower(trim((string) env('DOKU_ENV', 'production'))) === 'sandbox'
            ? 'https://api-sandbox.doku.com'
            : 'https://api.doku.com'),
        'webhook_path' => env('DOKU_WEBHOOK_PATH', '/api/v1/finance/webhooks/doku'),
        'callback_web_url' => rtrim((string) env('DOKU_CALLBACK_URL', env('APP_FRONTEND_URL', 'https://servio-tubes.vercel.app')), '/'),
        'timeout_ms' => (int) env('DOKU_TIMEOUT_MS', 12000),
        'payment_due_minutes' => (int) env('DOKU_PAYMENT_DUE_MINUTES', 360),
    ],

    'midtrans' => [
        'env' => env('MIDTRANS_ENV', 'sandbox'),
        'server_key' => env('MIDTRANS_ENV', 'sandbox') === 'production'
            ? env('MIDTRANS_PRODUCTION_SERVER_KEY', env('MIDTRANS_SERVER_KEY', ''))
            : env('MIDTRANS_SANDBOX_SERVER_KEY', env('MIDTRANS_SERVER_KEY', '')),
        'client_key' => env('MIDTRANS_ENV', 'sandbox') === 'production'
            ? env('MIDTRANS_PRODUCTION_CLIENT_KEY', env('MIDTRANS_CLIENT_KEY', ''))
            : env('MIDTRANS_SANDBOX_CLIENT_KEY', env('MIDTRANS_CLIENT_KEY', '')),
        'qris_acquirer' => env('MIDTRANS_QRIS_ACQUIRER', 'gopay'),
        'base_url' => env('MIDTRANS_ENV', 'sandbox') === 'production'
            ? 'https://api.midtrans.com'
            : 'https://api.sandbox.midtrans.com',
        'timeout_ms' => (int) env('MIDTRANS_TIMEOUT_MS', 10000),
    ],
    
    'min_withdrawal_idr' => (int) env('FINANCE_MIN_WITHDRAWAL_IDR', 20000),
    'max_withdrawal_idr' => (int) env('FINANCE_MAX_WITHDRAWAL_IDR', 20000000),
    'withdrawal_fee_policy_version' => 'WD-FEE-2027-01',
    'withdrawal_fee_tiers' => [
        [
            'code' => 'TIER_1',
            'label' => 'Rp20.000 - Rp5.000.000',
            'min_amount_idr' => 20000,
            'max_amount_idr' => 5000000,
            'fee_idr' => 8000,
        ],
        [
            'code' => 'TIER_2',
            'label' => 'Rp5.000.001 - Rp20.000.000',
            'min_amount_idr' => 5000001,
            'max_amount_idr' => 20000000,
            'fee_idr' => 11000,
        ],
    ],
    'hold_duration_hours' => 120, // 5 days (120 hours) after order COMPLETED
    'payment_expiry_hours' => 6, // 6 hours expiration for QRIS / VA
    
    'services' => [
        'identity' => [
            'base_url' => env('IDENTITY_INTERNAL_BASE_URL', 'http://127.0.0.1:8001'),
            'internal_key' => env('IDENTITY_INTERNAL_SERVICE_KEY', env('FINANCE_INTERNAL_SERVICE_KEY', env('SERVICE_INTERNAL_SERVICE_KEY', 'servio_local_internal_service_key_2026'))),
            'timeout_ms' => (int) env('FINANCE_IDENTITY_TIMEOUT_MS', 3000),
        ],
        'order' => [
            'base_url' => env('ORDER_INTERNAL_BASE_URL', 'http://127.0.0.1:8005'),
            'internal_key' => env('ORDER_INTERNAL_SERVICE_KEY', env('FINANCE_INTERNAL_SERVICE_KEY', env('SERVICE_INTERNAL_SERVICE_KEY', 'servio_local_internal_service_key_2026'))),
            'timeout_ms' => max(8000, (int) env('FINANCE_ORDER_TIMEOUT_MS', 10000)),
        ],
        'order_jasa' => [
            'base_url' => env('ORDER_JASA_INTERNAL_BASE_URL', 'http://127.0.0.1:8007'),
            'internal_key' => env('ORDER_JASA_INTERNAL_SERVICE_KEY', env('FINANCE_INTERNAL_SERVICE_KEY', env('SERVICE_INTERNAL_SERVICE_KEY', 'servio_local_internal_service_key_2026'))),
            'timeout_ms' => max(8000, (int) env('FINANCE_ORDER_JASA_TIMEOUT_MS', env('FINANCE_ORDER_TIMEOUT_MS', 10000))),
        ],
        'notification' => [
            'base_url' => env('NOTIFICATION_INTERNAL_BASE_URL', 'http://127.0.0.1:8010'),
            'internal_key' => env('NOTIFICATION_INTERNAL_SERVICE_KEY', env('FINANCE_INTERNAL_SERVICE_KEY', env('SERVICE_INTERNAL_SERVICE_KEY', 'servio_local_internal_service_key_2026'))),
            'timeout_ms' => (int) env('NOTIFICATION_TIMEOUT_MS', 2000),
        ],
    ],
];

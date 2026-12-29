<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'brevo' => [
        'api_key' => env('BREVO_API_KEY'),
        'sender_email' => env('BREVO_SENDER_EMAIL', 'nabilalfatih34@gmail.com'),
        'sender_name' => env('BREVO_SENDER_NAME', 'Servio Service'),
    ],

    'notification' => [
        'base_url' => env('NOTIFICATION_INTERNAL_BASE_URL', 'http://127.0.0.1:8010'),
        'internal_key' => env('NOTIFICATION_INTERNAL_SERVICE_KEY', env('IDENTITY_INTERNAL_SERVICE_KEY', 'servio_local_internal_service_key_2026')),
        'timeout_ms' => (int) env('NOTIFICATION_TIMEOUT_MS', 2000),
    ],

    'internal' => [
        'service_key' => env('IDENTITY_INTERNAL_SERVICE_KEY', env('SERVICE_INTERNAL_SERVICE_KEY', 'servio_local_internal_service_key_2026')),
    ],

];

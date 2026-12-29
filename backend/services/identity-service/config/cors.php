<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    |
    | Here you may configure your settings for cross-origin resource sharing
    | or "CORS". This determines what cross-origin operations may execute
    | in web browsers. You are free to adjust these settings as needed.
    |
    | To learn more: https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
    |
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter(array_unique([
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:3001',
        'http://127.0.0.1:3001',
        'https://servio-tubes.vercel.app',
        env('FRONTEND_URL'),
        env('FIREBASE_WEB_URL'),
    ]))),

    'allowed_origins_patterns' => [
        '#^https?://localhost(:\d+)?$#',
        '#^https?://127\.0\.0\.1(:\d+)?$#',
        '#^https://[a-zA-Z0-9-]+\.vercel\.app$#',
        '#^https://[a-zA-Z0-9-]+\.web\.app$#',
        '#^https://[a-zA-Z0-9-]+\.firebaseapp\.com$#',
    ],

    'allowed_headers' => ['*'],

    'exposed_headers' => ['X-Request-ID', 'X-Correlation-ID', 'ETag'],

    'max_age' => 0,

    'supports_credentials' => true,

];

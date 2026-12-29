<?php

use App\Http\Controllers\WorkerMediaController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json(['service' => 'SERVIO Order Jasa Microservice', 'status' => 'UP']);
});

Route::get('/storage/{folder}/{filename}', [WorkerMediaController::class, 'show'])
    ->where('folder', 'customer_media|worker_media')
    ->withoutMiddleware('web');

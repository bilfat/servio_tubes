<?php

use App\Http\Controllers\Api\AfterSalesMediaController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'service' => 'SERVIO After-Sales & Feedback Microservice',
        'status' => 'UP',
        'version' => '1.0.0',
    ]);
});

Route::get('/storage/after_sales_media/{filename}', [AfterSalesMediaController::class, 'show'])
    ->withoutMiddleware('web');

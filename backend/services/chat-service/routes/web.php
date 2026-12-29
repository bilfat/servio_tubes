<?php

use App\Http\Controllers\MediaUploadController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'service' => 'SERVIO Chat Service',
        'status' => 'healthy',
        'version' => '1.0.0',
    ]);
});

Route::get('/storage/chat-media/{filename}', [MediaUploadController::class, 'show'])
    ->withoutMiddleware('web');
Route::get('/storage/chat_media/{filename}', [MediaUploadController::class, 'show'])
    ->withoutMiddleware('web');

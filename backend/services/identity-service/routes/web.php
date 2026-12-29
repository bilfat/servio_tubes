<?php

use App\Http\Controllers\Api\ProfileOrganizationController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Fallback for legacy /storage/avatars/* paths when container disk was rebuilt
Route::get('/storage/avatars/{filename}', [ProfileOrganizationController::class, 'showAvatarMedia'])
    ->withoutMiddleware('web');

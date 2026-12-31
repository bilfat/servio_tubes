<?php

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment('Order Jasa — Reliable & Transparent');
})->purpose('Display an inspiring quote');

Schedule::command('order-jasa:process-timeouts')
    ->everyMinute()
    ->withoutOverlapping()
    ->runInBackground();

Schedule::command('order-jasa:dispatch-outbox --limit=50')
    ->everyMinute()
    ->withoutOverlapping()
    ->runInBackground();

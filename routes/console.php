<?php

use App\Models\User;
use Illuminate\Support\Facades\Schedule;

Schedule::call(function () {
    User::whereNotNull('deactivation_scheduled_at')
        ->where('deactivation_scheduled_at', '<=', now())
        ->update(['status' => 0]);
})->everyMinute();

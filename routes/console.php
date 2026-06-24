<?php

use App\Models\User;
use Illuminate\Support\Facades\Schedule;
use App\Console\Commands\GenerateEmployeeSalaries;

Schedule::call(function () {
    User::whereNotNull('deactivation_scheduled_at')
        ->where('deactivation_scheduled_at', '<=', now())
        ->update(['status' => 0]);
})->everyMinute();
Schedule::command('employees:generate-salaries')
    ->monthlyOn(15, '09:00');

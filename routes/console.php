<?php

use App\Models\User;
use Illuminate\Support\Facades\Schedule;
use App\Console\Commands\GenerateEmployeeSalaries;

Schedule::call(function () {
    User::whereNotNull('deactivation_scheduled_at')
        ->where('deactivation_scheduled_at', '<=', now())
        ->update(['status' => 0]);
})->everyMinute();
// Auto salary generation disabled so TA/DA and attendance can be reviewed manually before generating.
// Schedule::command('employees:generate-salaries')
//     ->monthlyOn(1, '09:00');
Schedule::command('backup:run --only-db')->dailyAt('00:00');
Schedule::command('backup:clean')->dailyAt('00:30');

<?php

use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Support\Facades\Log;


return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__ . '/../routes/web.php',
        api: __DIR__ . '/../routes/api.php',
        commands: __DIR__ . '/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->statefulApi();
        $middleware->encryptCookies(except: ['torvexpos_lang']);

        $middleware->alias([
            'check.dashboard' => \App\Http\Middleware\CheckDashboardAccess::class,
            'permission' => \App\Http\Middleware\CheckPermission::class,
        ]);
    })
    ->withSchedule(function (Schedule $schedule) {
        $schedule->call(function () {
            $count = User::where('status', 1)
                ->whereNotNull('deactivation_scheduled_at')
                ->where('deactivation_scheduled_at', '<=', now())
                ->update(['status' => 0]);
            Log::info("Deactivated {$count} users at " . now());
        })->everyMinute();

        $schedule->call(function () {
            $count = \App\Models\Depot::where('status', 1)
                ->whereNotNull('deactivation_scheduled_at')
                ->where('deactivation_scheduled_at', '<=', now())
                ->update(['status' => 0]);
            Log::info("Deactivated {$count} depots at " . now());
        })->everyMinute();

        // Auto-lock expired depot contracts strictly at midnight (12:00 AM)
        $schedule->call(function () {
            $today = \Carbon\Carbon::today()->toDateString();
            $expiredDepotIds = \App\Models\DepotSubscription::whereNotNull('expiry_date')
                ->whereDate('expiry_date', '<', $today)
                ->pluck('depot_id')
                ->all();

            if (!empty($expiredDepotIds)) {
                \App\Models\DepotSubscription::whereIn('depot_id', $expiredDepotIds)
                    ->where('is_active_subscription', true)
                    ->update(['is_active_subscription' => false]);

                $lockedCount = \App\Models\Depot::whereIn('id', $expiredDepotIds)
                    ->where('status', 1)
                    ->update(['status' => 0]);

                Log::info("Auto-locked {$lockedCount} expired depots at midnight ({$today}).");
            }
        })->dailyAt('00:00');
    })
    ->withExceptions(function (Exceptions $exceptions) {})->create();

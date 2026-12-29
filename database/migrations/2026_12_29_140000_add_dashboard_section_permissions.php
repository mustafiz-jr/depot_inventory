<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();

        $dashboardPerms = [
            ['name' => 'dashboard.view', 'module' => 'dashboard', 'label' => 'View Dashboard & Quick Actions'],
            ['name' => 'dashboard.live_balances', 'module' => 'dashboard', 'label' => 'Live Cash & Bank Balances'],
            ['name' => 'dashboard.today_dues_summary', 'module' => 'dashboard', 'label' => "Dues, Today's Work & Attendance"],
            ['name' => 'dashboard.income_expense_kpis', 'module' => 'dashboard', 'label' => 'Stock Value & Income/Expense'],
            ['name' => 'dashboard.charts', 'module' => 'dashboard', 'label' => 'Charts & Trends'],
            ['name' => 'dashboard.insights', 'module' => 'dashboard', 'label' => 'Top Lists & Due Aging'],
            ['name' => 'notifications.view', 'module' => 'dashboard', 'label' => "Today's Entries & Notifications"],
        ];

        $newKeys = [
            'dashboard.live_balances',
            'dashboard.today_dues_summary',
            'dashboard.income_expense_kpis',
            'dashboard.insights',
        ];

        foreach ($dashboardPerms as $perm) {
            $exists = DB::table('permissions')->where('name', $perm['name'])->exists();
            if ($exists) {
                DB::table('permissions')
                    ->where('name', $perm['name'])
                    ->update([
                        'module' => $perm['module'],
                        'label' => $perm['label'],
                        'updated_at' => $now,
                    ]);
            } else {
                DB::table('permissions')->insert([
                    'name' => $perm['name'],
                    'module' => $perm['module'],
                    'label' => $perm['label'],
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        // Preserve access for existing roles that already have dashboard.view
        // (Super Admin can then lock/unlock any of the 7 sections individually).
        $viewPermId = DB::table('permissions')->where('name', 'dashboard.view')->value('id');
        if ($viewPermId) {
            $roleIds = DB::table('role_permissions')
                ->where('permission_id', $viewPermId)
                ->pluck('role_id')
                ->unique()
                ->all();

            $newPermIds = DB::table('permissions')
                ->whereIn('name', $newKeys)
                ->pluck('id')
                ->all();

            foreach ($roleIds as $roleId) {
                foreach ($newPermIds as $permId) {
                    $has = DB::table('role_permissions')
                        ->where('role_id', $roleId)
                        ->where('permission_id', $permId)
                        ->exists();
                    if (!$has) {
                        DB::table('role_permissions')->insert([
                            'role_id' => $roleId,
                            'permission_id' => $permId,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    }
                }
            }
        }

        // Ensure existing depots with explicit depot_permissions rows have the new permissions enabled by default.
        $depotIds = DB::table('depot_permissions')
            ->distinct()
            ->pluck('depot_id')
            ->all();

        $newPermIds = DB::table('permissions')
            ->whereIn('name', $newKeys)
            ->pluck('id')
            ->all();

        foreach ($depotIds as $depotId) {
            foreach ($newPermIds as $permId) {
                $exists = DB::table('depot_permissions')
                    ->where('depot_id', $depotId)
                    ->where('permission_id', $permId)
                    ->exists();
                if (!$exists) {
                    DB::table('depot_permissions')->insert([
                        'depot_id' => $depotId,
                        'permission_id' => $permId,
                        'is_enabled' => true,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        $newKeys = [
            'dashboard.live_balances',
            'dashboard.today_dues_summary',
            'dashboard.income_expense_kpis',
            'dashboard.insights',
        ];

        $ids = DB::table('permissions')->whereIn('name', $newKeys)->pluck('id')->all();
        if (!empty($ids)) {
            DB::table('role_permissions')->whereIn('permission_id', $ids)->delete();
            DB::table('depot_permissions')->whereIn('permission_id', $ids)->delete();
            DB::table('permissions')->whereIn('id', $ids)->delete();
        }
    }
};

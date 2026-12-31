<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private array $permissions = [
        [
            'module' => 'loans',
            'name' => 'loans.settle_renew',
            'label' => 'Early Settle, Top-Up, Renew & Adjust Loan',
        ],
        [
            'module' => 'loans',
            'name' => 'loans.performance',
            'label' => 'View Loan Performance & Schedule Summary',
        ],
    ];

    public function up(): void
    {
        if (!Schema::hasTable('permissions')) {
            return;
        }

        $now = now();
        $permIds = [];

        foreach ($this->permissions as $perm) {
            DB::table('permissions')->updateOrInsert(
                ['name' => $perm['name']],
                [
                    'module' => $perm['module'],
                    'label' => $perm['label'],
                    'updated_at' => $now,
                    'created_at' => $now,
                ]
            );
            $id = DB::table('permissions')->where('name', $perm['name'])->value('id');
            if ($id) {
                $permIds[] = (int) $id;
            }
        }

        if (empty($permIds)) {
            return;
        }

        // Auto-assign to System Admin role (role_id = 2)
        if (Schema::hasTable('role_permissions')) {
            foreach ($permIds as $permId) {
                DB::table('role_permissions')->insertOrIgnore([
                    'role_id' => 2,
                    'permission_id' => $permId,
                ]);
            }
        }

        // Auto-assign to existing Full ERP ('full') depots ONLY; leave 'custom' depots untouched
        if (Schema::hasTable('depot_subscriptions') && Schema::hasTable('depot_permissions')) {
            $fullDepotIds = DB::table('depot_subscriptions')
                ->where('package_key', 'full')
                ->pluck('depot_id')
                ->unique();

            foreach ($fullDepotIds as $depotId) {
                foreach ($permIds as $permId) {
                    DB::table('depot_permissions')->updateOrInsert(
                        [
                            'depot_id' => (int) $depotId,
                            'permission_id' => $permId,
                        ],
                        [
                            'is_enabled' => true,
                            'updated_at' => $now,
                            'created_at' => $now,
                        ]
                    );
                }
            }
        }
    }

    public function down(): void
    {
        if (!Schema::hasTable('permissions')) {
            return;
        }

        $names = array_column($this->permissions, 'name');
        $permIds = DB::table('permissions')->whereIn('name', $names)->pluck('id');

        if ($permIds->isNotEmpty()) {
            if (Schema::hasTable('depot_permissions')) {
                DB::table('depot_permissions')->whereIn('permission_id', $permIds)->delete();
            }
            if (Schema::hasTable('role_permissions')) {
                DB::table('role_permissions')->whereIn('permission_id', $permIds)->delete();
            }
            DB::table('permissions')->whereIn('id', $permIds)->delete();
        }
    }
};

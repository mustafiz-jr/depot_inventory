<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();

        $defs = [
            [
                'name' => 'customers.performance',
                'module' => 'customers',
                'label' => 'View Customer Performance & Speed',
                'mirror' => 'customers.view',
            ],
            [
                'name' => 'suppliers.performance',
                'module' => 'suppliers',
                'label' => 'View Supplier Performance & Speed',
                'mirror' => 'suppliers.view',
            ],
        ];

        $depotIds = DB::table('depot_permissions')
            ->distinct()
            ->pluck('depot_id')
            ->all();

        foreach ($defs as $def) {
            $permId = DB::table('permissions')->where('name', $def['name'])->value('id');
            if (!$permId) {
                $permId = DB::table('permissions')->insertGetId([
                    'name' => $def['name'],
                    'module' => $def['module'],
                    'label' => $def['label'],
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            $mirrorId = DB::table('permissions')->where('name', $def['mirror'])->value('id');
            if (!$mirrorId) {
                continue;
            }

            $roleIds = DB::table('role_permissions')
                ->where('permission_id', $mirrorId)
                ->pluck('role_id')
                ->unique()
                ->all();

            foreach ($roleIds as $roleId) {
                $exists = DB::table('role_permissions')
                    ->where('role_id', $roleId)
                    ->where('permission_id', $permId)
                    ->exists();
                if (!$exists) {
                    DB::table('role_permissions')->insert([
                        'role_id' => $roleId,
                        'permission_id' => $permId,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }

            foreach ($depotIds as $depotId) {
                $exists = DB::table('depot_permissions')
                    ->where('depot_id', $depotId)
                    ->where('permission_id', $permId)
                    ->exists();
                if (!$exists) {
                    $mirrorEnabled = DB::table('depot_permissions')
                        ->where('depot_id', $depotId)
                        ->where('permission_id', $mirrorId)
                        ->value('is_enabled');
                    DB::table('depot_permissions')->insert([
                        'depot_id' => $depotId,
                        'permission_id' => $permId,
                        'is_enabled' => $mirrorEnabled === null ? true : (bool) $mirrorEnabled,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        $ids = DB::table('permissions')
            ->whereIn('name', ['customers.performance', 'suppliers.performance'])
            ->pluck('id')
            ->all();

        if (!empty($ids)) {
            DB::table('role_permissions')->whereIn('permission_id', $ids)->delete();
            DB::table('depot_permissions')->whereIn('permission_id', $ids)->delete();
            DB::table('permissions')->whereIn('id', $ids)->delete();
        }
    }
};

<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\DepotSubscription;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PermissionController extends Controller
{
    private function isSuperAdmin($user): bool
    {
        return ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }

    public function index()
    {
        $permissions = Permission::orderBy('id')->get();
        return response()->json(['data' => $permissions]);
    }

    public function getRolePermissions($roleId)
    {
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $role = Role::findOrFail($roleId);
        $names = DB::table('role_permissions')
            ->join('permissions', 'role_permissions.permission_id', '=', 'permissions.id')
            ->where('role_permissions.role_id', $role->id)
            ->pluck('permissions.name')
            ->values();

        return response()->json([
            'role' => $role,
            'permissions' => $names,
        ]);
    }

    public function updateRolePermissions(Request $request, $roleId)
    {
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $validated = $request->validate([
            'permissions' => 'required|array',
            'permissions.*' => 'string|exists:permissions,name',
        ]);

        $role = Role::findOrFail($roleId);
        if ((int) $role->id === 1 || strtolower(trim($role->name)) === 'super-admin') {
            return response()->json([
                'message' => 'Super Admin always has full access.',
            ], 422);
        }

        $permIds = Permission::whereIn('name', $validated['permissions'])->pluck('id')->all();

        DB::transaction(function () use ($role, $permIds) {
            DB::table('role_permissions')->where('role_id', $role->id)->delete();
            $rows = array_map(fn($pid) => [
                'role_id' => $role->id,
                'permission_id' => $pid,
                'created_at' => now(),
                'updated_at' => now(),
            ], $permIds);

            if (!empty($rows)) {
                DB::table('role_permissions')->insert($rows);
            }
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Role permissions updated successfully.',
            'count' => count($permIds),
        ]);
    }

    public function getDepotPermissions($depotId)
    {
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $depot = Depot::findOrFail($depotId);
        $subscription = DepotSubscription::firstOrCreate(
            ['depot_id' => $depot->id],
            ['package_key' => 'full', 'yearly_price' => 16000.00]
        );

        $rows = DB::table('depot_permissions')
            ->join('permissions', 'depot_permissions.permission_id', '=', 'permissions.id')
            ->where('depot_permissions.depot_id', $depot->id)
            ->select('permissions.name', 'depot_permissions.is_enabled')
            ->get();

        // If no explicit rows exist yet, default all permissions to enabled
        if ($rows->isEmpty()) {
            $enabledNames = Permission::pluck('name')->values();
        } else {
            $disabled = $rows->where('is_enabled', false)->pluck('name')->all();
            $enabledNames = Permission::whereNotIn('name', $disabled)->pluck('name')->values();
        }

        return response()->json([
            'depot' => $depot,
            'subscription' => $subscription,
            'permissions' => $enabledNames,
        ]);
    }

    public function updateDepotPermissions(Request $request, $depotId)
    {
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $validated = $request->validate([
            'permissions' => 'required|array',
            'permissions.*' => 'string|exists:permissions,name',
            'package_key' => 'nullable|in:basic,medium,full,custom',
            'yearly_price' => 'nullable|numeric|min:0',
        ]);

        $depot = Depot::findOrFail($depotId);
        $enabledSet = array_flip($validated['permissions']);
        $allPermissions = Permission::all();

        DB::transaction(function () use ($depot, $allPermissions, $enabledSet, $validated) {
            foreach ($allPermissions as $perm) {
                DB::table('depot_permissions')->updateOrInsert(
                    ['depot_id' => $depot->id, 'permission_id' => $perm->id],
                    [
                        'is_enabled' => isset($enabledSet[$perm->name]),
                        'updated_at' => now(),
                        'created_at' => now(),
                    ]
                );
            }

            DepotSubscription::updateOrCreate(
                ['depot_id' => $depot->id],
                [
                    'package_key' => $validated['package_key'] ?? 'custom',
                    'yearly_price' => $validated['yearly_price'] ?? 16000.00,
                ]
            );
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Depot permissions updated successfully.',
            'count' => count($validated['permissions']),
        ]);
    }

    public function myPermissions()
    {
        $user = auth()->user();

        if ($this->isSuperAdmin($user)) {
            return response()->json([
                'is_super_admin' => true,
                'permissions' => Permission::pluck('name')->values(),
            ]);
        }

        $rolePermNames = DB::table('role_permissions')
            ->join('permissions', 'role_permissions.permission_id', '=', 'permissions.id')
            ->where('role_permissions.role_id', $user->role_id)
            ->pluck('permissions.name')
            ->all();

        $disabledForDepot = DB::table('depot_permissions')
            ->join('permissions', 'depot_permissions.permission_id', '=', 'permissions.id')
            ->where('depot_permissions.depot_id', $user->depot_id)
            ->where('depot_permissions.is_enabled', false)
            ->pluck('permissions.name')
            ->all();

        $effective = array_values(array_diff($rolePermNames, $disabledForDepot));

        return response()->json([
            'is_super_admin' => false,
            'permissions' => $effective,
        ]);
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\DepotSubscription;
use App\Models\Permission;
use App\Models\Role;
use App\Support\DepotPackageCatalog;
use App\Support\ImpersonationContext;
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
        if (!$this->isSuperAdmin(auth()->user())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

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
        if ($guard = $this->requireSuperAdminPassword($request)) {
            return $guard;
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
        $defaults = DepotPackageCatalog::defaultPrices(DepotPackageCatalog::DEFAULT_PACKAGE);

        $subscription = DepotSubscription::firstOrCreate(
            ['depot_id' => $depot->id],
            [
                'package_key' => DepotPackageCatalog::DEFAULT_PACKAGE,
                'yearly_price' => $defaults['yearly_price'],
            ]
        );

        $normalizedKey = DepotPackageCatalog::normalizePackageKey($subscription->package_key);
        $allPermissionNames = Permission::pluck('name')->all();

        $rows = DB::table('depot_permissions')
            ->join('permissions', 'depot_permissions.permission_id', '=', 'permissions.id')
            ->where('depot_permissions.depot_id', $depot->id)
            ->select('permissions.name', 'depot_permissions.is_enabled')
            ->get();

        if ($rows->isEmpty()) {
            // If no explicit rows exist yet, derive from subscription package (default: full)
            $enabledNames = $normalizedKey === 'half_inventory'
                ? DepotPackageCatalog::permissionNamesForPackage('half_inventory', $allPermissionNames)
                : $allPermissionNames;
        } else {
            $disabled = $rows->where('is_enabled', false)->pluck('name')->all();
            $enabledNames = array_values(array_diff($allPermissionNames, $disabled));
        }

        $enabledFlows = DepotPackageCatalog::enabledFlowsFromPermissions($enabledNames, $allPermissionNames);
        $yearlyPrice = (float) $subscription->yearly_price;
        $monthlyPrice = round($yearlyPrice / 12, 2);

        return response()->json([
            'depot' => $depot,
            'subscription' => [
                ...$subscription->toArray(),
                'package_key' => $normalizedKey,
                'package_name' => DepotPackageCatalog::packageName($normalizedKey),
                'monthly_price' => $monthlyPrice,
                'yearly_price' => round($yearlyPrice, 2),
            ],
            'permissions' => array_values($enabledNames),
            'enabled_flows' => $enabledFlows,
            'packages' => array_values(DepotPackageCatalog::PACKAGES),
        ]);
    }

    public function updateDepotPermissions(Request $request, $depotId)
    {
        if ($guard = $this->requireSuperAdminPassword($request)) {
            return $guard;
        }

        $validated = $request->validate([
            'permissions' => 'required|array',
            'permissions.*' => 'string|exists:permissions,name',
            'package_key' => 'nullable|in:half_inventory,full,custom,basic,medium',
            'monthly_price' => 'nullable|numeric|min:0',
            'yearly_price' => 'nullable|numeric|min:0',
        ]);

        $depot = Depot::findOrFail($depotId);
        $allPermissionNames = Permission::pluck('name')->all();
        $enabledNames = array_values(array_unique($validated['permissions']));

        // Preserve the selected package key (e.g. half_inventory / full) even when
        // individual granular permissions are locked/unlocked for this depot.
        $requestedKey = isset($validated['package_key'])
            ? DepotPackageCatalog::normalizePackageKey($validated['package_key'])
            : null;
        $detectedPackageKey = $requestedKey
            ?: DepotPackageCatalog::detectPackageKey($enabledNames, $allPermissionNames);
        $existingSub = DepotSubscription::where('depot_id', $depot->id)->first();

        $prices = DepotPackageCatalog::resolvePrices(
            $detectedPackageKey,
            isset($validated['monthly_price']) ? (float) $validated['monthly_price'] : null,
            isset($validated['yearly_price']) ? (float) $validated['yearly_price'] : null,
            $existingSub ? (float) $existingSub->yearly_price : null
        );

        $subscription = DB::transaction(function () use ($depot, $enabledNames, $detectedPackageKey, $prices) {
            DepotPackageCatalog::syncDepotPermissions($depot->id, $enabledNames);

            return DepotSubscription::updateOrCreate(
                ['depot_id' => $depot->id],
                [
                    'package_key' => $detectedPackageKey,
                    'yearly_price' => $prices['yearly_price'],
                ]
            );
        });

        $enabledFlows = DepotPackageCatalog::enabledFlowsFromPermissions($enabledNames, $allPermissionNames);

        return response()->json([
            'status' => 'success',
            'message' => 'Depot permissions updated successfully.',
            'count' => count($enabledNames),
            'subscription' => [
                ...$subscription->toArray(),
                'package_key' => $detectedPackageKey,
                'package_name' => DepotPackageCatalog::packageName($detectedPackageKey),
                'monthly_price' => $prices['monthly_price'],
                'yearly_price' => $prices['yearly_price'],
            ],
            'enabled_flows' => $enabledFlows,
        ]);
    }

    public function myPermissions()
    {
        $user = auth()->user();
        $allPermissionNames = Permission::pluck('name')->all();

        $isRealSuper = $this->isSuperAdmin($user);
        $isImpersonating = !$isRealSuper && ImpersonationContext::isImpersonatingDepot();

        if ($isRealSuper || $isImpersonating) {
            $subscription = $isImpersonating && $user->depot_id
                ? DepotSubscription::where('depot_id', $user->depot_id)->first()
                : null;
            $expiryDate = $subscription?->expiry_date
                ? \Carbon\Carbon::parse($subscription->expiry_date)->toDateString()
                : null;

            return response()->json([
                'is_super_admin' => $isRealSuper,
                'is_impersonating' => $isImpersonating,
                'impersonating_admin_name' => $isImpersonating ? ImpersonationContext::adminName() : null,
                'depot_logo_url' => $isImpersonating ? ($user->depot?->logo_url ?: null) : null,
                'permissions' => array_values($allPermissionNames),
                'package_key' => 'full',
                'package_name' => DepotPackageCatalog::packageName('full'),
                'monthly_price' => DepotPackageCatalog::PACKAGES['full']['monthly_price'],
                'yearly_price' => DepotPackageCatalog::PACKAGES['full']['yearly_price'],
                'enabled_flows' => array_keys(DepotPackageCatalog::FLOWS),
                'contract' => $isImpersonating && $expiryDate
                    ? ['expiry_date' => $expiryDate, ...DepotPackageCatalog::remainingBreakdown($expiryDate)]
                    : null,
            ]);
        }

        $rolePermNames = DB::table('role_permissions')
            ->join('permissions', 'role_permissions.permission_id', '=', 'permissions.id')
            ->where('role_permissions.role_id', $user->role_id)
            ->pluck('permissions.name')
            ->all();

        $depotRows = DB::table('depot_permissions')
            ->join('permissions', 'depot_permissions.permission_id', '=', 'permissions.id')
            ->where('depot_permissions.depot_id', $user->depot_id)
            ->select('permissions.name', 'depot_permissions.is_enabled')
            ->get();

        $subscription = $user->depot_id
            ? DepotSubscription::where('depot_id', $user->depot_id)->first()
            : null;
        $packageKey = DepotPackageCatalog::normalizePackageKey($subscription?->package_key);
        $defaultPrices = DepotPackageCatalog::defaultPrices($packageKey);
        $yearlyPrice = (float) ($subscription?->yearly_price ?? $defaultPrices['yearly_price']);

        if ($depotRows->isEmpty()) {
            $depotEnabledNames = $packageKey === 'half_inventory'
                ? DepotPackageCatalog::permissionNamesForPackage('half_inventory', $allPermissionNames)
                : $allPermissionNames;
            $disabledForDepot = array_values(array_diff($allPermissionNames, $depotEnabledNames));
        } else {
            $disabledForDepot = $depotRows->where('is_enabled', false)->pluck('name')->all();
            $depotEnabledNames = array_values(array_diff($allPermissionNames, $disabledForDepot));
        }

        $effective = array_values(array_diff($rolePermNames, $disabledForDepot));
        $enabledFlows = DepotPackageCatalog::enabledFlowsFromPermissions($depotEnabledNames, $allPermissionNames);

        $expiryDate = $subscription?->expiry_date
            ? \Carbon\Carbon::parse($subscription->expiry_date)->toDateString()
            : null;
        $contractBreakdown = DepotPackageCatalog::remainingBreakdown($expiryDate);

        return response()->json([
            'is_super_admin' => false,
            'depot_logo_url' => $user->depot?->logo_url ?: null,
            'permissions' => $effective,
            'package_key' => $packageKey,
            'package_name' => DepotPackageCatalog::packageName($packageKey),
            'monthly_price' => round($yearlyPrice / 12, 2),
            'yearly_price' => round($yearlyPrice, 2),
            'enabled_flows' => $enabledFlows,
            'contract' => [
                'start_date' => $subscription?->start_date
                    ? \Carbon\Carbon::parse($subscription->start_date)->toDateString()
                    : null,
                'expiry_date' => $expiryDate,
                ...$contractBreakdown,
            ],
        ]);
    }
}

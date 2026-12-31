<?php

namespace App\Http\Middleware;

use App\Models\DepotSubscription;
use App\Support\DepotPackageCatalog;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class CheckPermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $isSuperAdmin = ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        if ($isSuperAdmin) {
            return $next($request);
        }

        if (!$user->depot_id) {
            return response()->json([
                'message' => 'No depot assigned to this account.',
                'code' => 'DEPOT_MISSING',
            ], 403);
        }

        // Support pipe-separated OR permissions (e.g. permission:customers.view|sales.create)
        $candidates = array_values(array_filter(array_map('trim', explode('|', $permission))));
        if (empty($candidates)) {
            return response()->json([
                'message' => 'Permission configuration is missing.',
                'code' => 'PERMISSION_CONFIG_MISSING',
            ], 403);
        }

        $permIdsByName = DB::table('permissions')
            ->whereIn('name', $candidates)
            ->pluck('id', 'name')
            ->all();

        // Fail closed when referenced permissions do not exist in the table
        if (empty($permIdsByName)) {
            return response()->json([
                'message' => 'Permission denied.',
                'code' => 'PERMISSION_CONFIG_MISSING',
            ], 403);
        }

        $permIds = array_values($permIdsByName);

        // Fetch depot-level flags; if no explicit rows exist for this depot yet, derive from subscription package
        $hasDepotRows = DB::table('depot_permissions')
            ->where('depot_id', $user->depot_id)
            ->exists();

        $depotFlags = [];
        $fallbackAllowedSet = null;

        if ($hasDepotRows) {
            $depotFlags = DB::table('depot_permissions')
                ->where('depot_id', $user->depot_id)
                ->whereIn('permission_id', $permIds)
                ->pluck('is_enabled', 'permission_id')
                ->all();
        }

        // Also prepare package fallback so newly-added permissions never fail open on disabled flows
        $subscription = DepotSubscription::where('depot_id', $user->depot_id)->first();
        $pkgKey = DepotPackageCatalog::normalizePackageKey($subscription?->package_key);
        if ($pkgKey === 'half_inventory') {
            $allPermNames = DB::table('permissions')->pluck('name')->all();
            $allowedNames = DepotPackageCatalog::permissionNamesForPackage('half_inventory', $allPermNames);
            $fallbackAllowedSet = array_flip($allowedNames);
        }

        // Fetch role-level permissions granted to this user's role
        $rolePermIds = DB::table('role_permissions')
            ->where('role_id', $user->role_id)
            ->whereIn('permission_id', $permIds)
            ->pluck('permission_id')
            ->all();
        $rolePermSet = array_flip($rolePermIds);

        $anyEnabledForDepot = false;

        foreach ($permIdsByName as $permName => $permId) {
            if ($hasDepotRows && array_key_exists($permId, $depotFlags)) {
                $isDepotEnabled = (bool) $depotFlags[$permId];
            } elseif ($fallbackAllowedSet !== null) {
                $isDepotEnabled = isset($fallbackAllowedSet[$permName]);
            } else {
                $isDepotEnabled = !$hasDepotRows;
            }

            if ($isDepotEnabled) {
                $anyEnabledForDepot = true;
                if (isset($rolePermSet[$permId])) {
                    return $next($request);
                }
            }
        }

        if (!$anyEnabledForDepot) {
            return response()->json([
                'message' => 'This feature is disabled for your depot package.',
                'code' => 'FEATURE_DISABLED',
            ], 403);
        }

        return response()->json([
            'message' => 'You do not have permission to perform this action.',
            'code' => 'PERMISSION_DENIED',
        ], 403);
    }
}

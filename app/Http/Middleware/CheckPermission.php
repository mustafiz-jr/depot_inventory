<?php

namespace App\Http\Middleware;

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

        // Support pipe-separated OR permissions (e.g. permission:customers.view|sales.create)
        $candidates = array_values(array_filter(array_map('trim', explode('|', $permission))));
        if (empty($candidates)) {
            return $next($request);
        }

        $permIdsByName = DB::table('permissions')
            ->whereIn('name', $candidates)
            ->pluck('id', 'name')
            ->all();

        // If none of the referenced permissions exist in the table yet, fail open so routes don't break pre-seed
        if (empty($permIdsByName)) {
            return $next($request);
        }

        $permIds = array_values($permIdsByName);

        // Fetch depot-level disabled flags for this depot
        $depotFlags = [];
        if ($user->depot_id) {
            $depotFlags = DB::table('depot_permissions')
                ->where('depot_id', $user->depot_id)
                ->whereIn('permission_id', $permIds)
                ->pluck('is_enabled', 'permission_id')
                ->all();
        }

        // Fetch role-level permissions granted to this user's role
        $rolePermIds = DB::table('role_permissions')
            ->where('role_id', $user->role_id)
            ->whereIn('permission_id', $permIds)
            ->pluck('permission_id')
            ->all();
        $rolePermSet = array_flip($rolePermIds);

        $anyEnabledForDepot = false;

        foreach ($permIds as $permId) {
            $isDepotEnabled = !array_key_exists($permId, $depotFlags) || (bool) $depotFlags[$permId];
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

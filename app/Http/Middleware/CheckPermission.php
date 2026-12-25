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

        $permId = DB::table('permissions')->where('name', $permission)->value('id');
        if (!$permId) {
            return $next($request);
        }

        // Check depot-level feature toggle first (explicit false blocks everyone in the depot)
        if ($user->depot_id) {
            $depotFlag = DB::table('depot_permissions')
                ->where('depot_id', $user->depot_id)
                ->where('permission_id', $permId)
                ->value('is_enabled');

            if ($depotFlag !== null && !$depotFlag) {
                return response()->json([
                    'message' => 'This feature is disabled for your depot.',
                    'code' => 'FEATURE_DISABLED',
                ], 403);
            }
        }

        // Check role-level permission
        $hasRolePerm = DB::table('role_permissions')
            ->where('role_id', $user->role_id)
            ->where('permission_id', $permId)
            ->exists();

        if (!$hasRolePerm) {
            return response()->json([
                'message' => 'You do not have permission to perform this action.',
                'code' => 'PERMISSION_DENIED',
            ], 403);
        }

        return $next($request);
    }
}

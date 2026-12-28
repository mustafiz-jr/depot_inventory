<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

abstract class Controller
{
    /**
     * Enforce Super Admin role + current password re-authentication for sensitive mutations
     * (User, Depot, and Role changes).
     */
    protected function requireSuperAdminPassword(Request $request): ?JsonResponse
    {
        $user = auth()->user();
        $isSuperAdmin = $user && (
            ((int) $user->role_id === 1) ||
            (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin')
        );

        if (!$isSuperAdmin) {
            return response()->json([
                'success' => false,
                'status'  => 'error',
                'message' => 'Unauthorized. Only Super Admin can perform this action.',
            ], 403);
        }

        $adminPassword = $request->input('admin_password') ?: $request->header('X-Admin-Password');
        if (empty($adminPassword) || !is_string($adminPassword)) {
            return response()->json([
                'success' => false,
                'status'  => 'error',
                'message' => 'Super Admin password is required to confirm this action.',
            ], 403);
        }

        if (!Hash::check($adminPassword, $user->password)) {
            return response()->json([
                'success' => false,
                'status'  => 'error',
                'message' => 'Incorrect Super Admin password.',
            ], 403);
        }

        return null;
    }
}

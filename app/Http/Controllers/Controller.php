<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

abstract class Controller
{
    /**
     * Enforce Super Admin role + current password re-authentication for sensitive mutations
     * (User, Depot, and Role changes), with rate limiting against brute-force attempts.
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

        $throttleKey = 'admin-pw:' . $user->id . '|' . $request->ip();
        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            $seconds = RateLimiter::availableIn($throttleKey);
            return response()->json([
                'success' => false,
                'status'  => 'error',
                'message' => "Too many failed attempts. Please try again in {$seconds} seconds.",
            ], 429);
        }

        $bodyPassword = $request->request->get('admin_password')
            ?? (is_array($request->json()->all()) ? ($request->json()->all()['admin_password'] ?? null) : null);
        $adminPassword = $bodyPassword ?: $request->header('X-Admin-Password');

        if (empty($adminPassword) || !is_string($adminPassword)) {
            return response()->json([
                'success' => false,
                'status'  => 'error',
                'message' => 'Super Admin password is required to confirm this action.',
            ], 403);
        }

        if (!Hash::check($adminPassword, $user->password)) {
            RateLimiter::hit($throttleKey, 60);
            return response()->json([
                'success' => false,
                'status'  => 'error',
                'message' => 'Incorrect Super Admin password.',
            ], 403);
        }

        RateLimiter::clear($throttleKey);
        return null;
    }
}

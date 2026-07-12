<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Facades\Auth;

class CheckDashboardAccess
{
    public function handle(Request $request, Closure $next): Response
    {

        $publicRoutes = ['login', 'logout', 'register', 'password/reset', 'password/email', 'password/confirm'];
        if ($request->is($publicRoutes) || $request->is('/')) {
            return $next($request);
        }


        if (!Auth::check()) {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'Unauthenticated.'], 401);
            }
            return redirect('/login');
        }

        $user = Auth::user();


        if ($user->status != 1) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            if ($request->expectsJson()) {
                return response()->json(['message' => 'Account deactivated.'], 403);
            }
            return redirect('/login')->with('error', 'Your account has been deactivated.');
        }


        $allowedRoles = ['super-admin', 'admin', 'manager'];
        $userRole = $user->role->slug ?? $user->role->name ?? '';


        if (!in_array($userRole, $allowedRoles)) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            if ($request->expectsJson()) {
                return response()->json([
                    'message' => 'Access Denied! You do not have permission to access this system.'
                ], 403);
            }
            return redirect('/login')->with('error', 'Access Denied! Unauthorized role.');
        }

        return $next($request);
    }
}

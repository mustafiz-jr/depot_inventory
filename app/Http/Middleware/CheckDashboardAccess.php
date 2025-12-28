<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Facades\Auth;

class CheckDashboardAccess
{
    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (!Auth::check()) {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'Unauthenticated.'], 401);
            }
            return redirect('/login');
        }

        $user = Auth::user();
        $allowedRoles = ['super-admin', 'admin', 'manager'];

        if (!in_array($user->role, $allowedRoles)) {
            if ($request->is('dashboard*') || $request->is('api/dashboard*')) {
                if ($request->expectsJson()) {
                    return response()->json(['message' => 'Access Denied! Insufficient Permissions.'], 403);
                }
                return redirect('/login')->with('error', 'Access Denied!');
            }
        }

        return $next($request);
    }
}

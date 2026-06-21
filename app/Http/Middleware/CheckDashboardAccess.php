<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;

class CheckDashboardAccess
{
    public function handle(Request $request, Closure $next): Response
    {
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
                return response()->json(['message' => 'Account deactivated. Contact admin.'], 403);
            }
            return redirect('/login')->with('error', 'Your account has been deactivated.');
        }

        $allowedRoles = ['super-admin', 'admin', 'manager'];
        $userRole = $user->role->slug ?? $user->role->name ?? '';

        if (!in_array($userRole, $allowedRoles)) {
            if ($request->is('dashboard*') || $request->is('api/dashboard*')) {
                if ($request->expectsJson()) {
                    return response()->json(['message' => 'Access Denied!'], 403);
                }
                return redirect('/login')->with('error', 'Access Denied!');
            }
        }




        return $next($request);
    }
}

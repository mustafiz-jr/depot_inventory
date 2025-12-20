<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckDashboardAccess
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next)
    {
        if (!auth()->check()) {
            return redirect('/login');
        }
        $user = auth()->user();
        $allowedRoles = ['super-admin', 'admin', 'manager'];

        if (!in_array($user->role, $allowedRoles)) {
            if ($request->is('dashboard*')) {
                return redirect('/home')->with('error', 'Access Denied!');
            }
        }

        return $next($request);
    }
}

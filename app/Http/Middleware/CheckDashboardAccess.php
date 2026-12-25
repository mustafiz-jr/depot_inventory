<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Facades\Auth;

class CheckDashboardAccess
{
 
    private const IDLE_TIMEOUT_MINUTES = 30;

    public function handle(Request $request, Closure $next): Response
    {
    
        $publicRoutes = [
            'login', 'logout', 'register',
            'password/reset', 'password/email', 'password/confirm',
        ];
        if ($request->is($publicRoutes) || $request->is('/')) {
            return $next($request);
        }

      
        if (!Auth::check()) {
            return $this->sessionInvalid($request, 'Unauthenticated.');
        }

        /** @var \App\Models\User $user */
        $user = Auth::user();

      
        if ((int) $user->status !== 1) {
            return $this->sessionInvalid($request, 'Your account has been deactivated.');
        }

      
        if ($user->depot && (int) $user->depot->status !== 1) {
            return $this->sessionInvalid($request, 'Your depot has been deactivated.');
        }

        $allowedRoles = ['super-admin', 'admin', 'manager'];
        $userRole = $user->role?->slug ?? $user->role?->name ?? '';

        if (!in_array($userRole, $allowedRoles)) {
            return $this->sessionInvalid($request, 'Access Denied! Unauthorized role.');
        }

        // Enforce 30-minute server-side idle timeout
        if ($request->hasSession()) {
            $now = now()->timestamp;
            $lastActivity = (int) $request->session()->get('last_activity_at_ts', 0);

            if ($lastActivity > 0 && ($now - $lastActivity) > (self::IDLE_TIMEOUT_MINUTES * 60)) {
                return $this->sessionInvalid($request, 'Session expired due to 30 minutes of inactivity.');
            }

            // Do not reset idle timer on background status polling
            if (!$request->is('api/checkStatus')) {
                $request->session()->put('last_activity_at_ts', $now);
            }
        }

        return $next($request);
    }

    private function sessionInvalid(Request $request, string $message): Response
    {
        if (Auth::check()) {
            Auth::logout();
        }
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($request->expectsJson()) {
            return response()->json([
                'message' => $message,
                'code'    => 'SESSION_INVALID',
            ], 401);
        }

        return redirect('/login')->with('error', $message);
    }
}
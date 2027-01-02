<?php

namespace App\Http\Middleware;

use App\Models\DepotSubscription;
use App\Support\ImpersonationContext;
use Carbon\Carbon;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Support\Facades\Auth;

class CheckDashboardAccess
{
    private const IDLE_TIMEOUT_MINUTES = 30;
    private const CONTRACT_EXPIRED_MESSAGE = 'Your contract is expired. Please pay the subscription fee to the software owner to renew your contract.';

    public function handle(Request $request, Closure $next): Response
    {

        $publicRoutes = [
            'login',
            'logout',
            'register',
            'password/reset',
            'password/email',
            'password/confirm',
        ];
        if ($request->is($publicRoutes)) {
            return $next($request);
        }


        if (!Auth::check()) {
            return $this->sessionInvalid($request, 'Unauthenticated.');
        }

        /** @var \App\Models\User $user */
        $user = Auth::user();
        // Special bypass: return-to-admin is always allowed for super admin returning
        if ($request->is('api/return-to-admin') && $request->session()->has('super_admin_return_id')) {
            return $next($request);
        }

        $isImpersonating = ImpersonationContext::isImpersonatingDepot($request);

        if (!$isImpersonating) {
            if ((int) $user->status !== 1) {
                return $this->sessionInvalid($request, 'Your account has been deactivated.');
            }

            if ($user->role && isset($user->role->is_active) && !$user->role->is_active) {
                return $this->sessionInvalid($request, 'Your role has been deactivated.');
            }

            $allowedRoles = ['super-admin', 'admin', 'manager'];
            $userRole = strtolower(trim($user->role?->slug ?? $user->role?->name ?? ''));
            $isSuperAdmin = ((int) $user->role_id === 1) || ($userRole === 'super-admin');

            if (!$isSuperAdmin && !in_array($userRole, $allowedRoles, true)) {
                return $this->sessionInvalid($request, 'Access Denied! Unauthorized role.');
            }

            // Enforce contract expiry lock strictly at midnight 12:00 AM after expiry date passes
            if ($userRole !== 'super-admin' && (int) $user->role_id !== 1 && $user->depot_id) {
                $sub = DepotSubscription::where('depot_id', $user->depot_id)->first();
                if ($sub && $sub->expiry_date && Carbon::today()->greaterThan(Carbon::parse($sub->expiry_date)->startOfDay())) {
                    if ($sub->is_active_subscription) {
                        $sub->update(['is_active_subscription' => false]);
                    }
                    if ($user->depot && (int) $user->depot->status === 1) {
                        $user->depot->update(['status' => 0]);
                    }
                    return $this->sessionInvalid($request, self::CONTRACT_EXPIRED_MESSAGE, 'CONTRACT_EXPIRED');
                }
            }

            if ($user->depot && (int) $user->depot->status !== 1) {
                return $this->sessionInvalid($request, 'Your depot has been deactivated.');
            }
        }

        // Enforce 30-minute server-side idle timeout
        if ($request->hasSession()) {
            $now = now()->timestamp;
            $lastActivity = (int) $request->session()->get('last_activity_at_ts', 0);

            if ($lastActivity > 0 && ($now - $lastActivity) > (self::IDLE_TIMEOUT_MINUTES * 60)) {
                return $this->sessionInvalid($request, 'Session expired due to 30 minutes of inactivity.');
            }

            // Refresh idle timer on normal requests, or on checkStatus when client reports active user input
            $isStatusPoll = $request->is('api/checkStatus');
            $isClientActive = $request->query('active') === '1';
            if (!$isStatusPoll || $isClientActive || $lastActivity === 0) {
                $request->session()->put('last_activity_at_ts', $now);
            }
        }

        return $next($request);
    }

    private function sessionInvalid(Request $request, string $message, string $code = 'SESSION_INVALID'): Response
    {
        if (Auth::check()) {
            Auth::logout();
        }
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($request->expectsJson()) {
            return response()->json([
                'message' => $message,
                'code'    => $code,
            ], 401);
        }

        return redirect('/login')->with('error', $message);
    }
}

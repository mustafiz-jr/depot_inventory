<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\DepotSubscription;
use App\Models\User;
use App\Support\DepotPackageCatalog;
use App\Support\ImpersonationContext;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private const CONTRACT_EXPIRED_MESSAGE = 'Your contract is expired. Please pay the subscription fee to the software owner to renew your contract.';

    private function isSuperAdmin($user): bool
    {
        return ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }

    private function checkDepotContract($user): ?array
    {
        if (!$user || $this->isSuperAdmin($user) || !$user->depot_id) {
            return null;
        }

        $sub = DepotSubscription::where('depot_id', $user->depot_id)->first();
        if (!$sub || !$sub->expiry_date) {
            return null;
        }

        $expiry = Carbon::parse($sub->expiry_date)->toDateString();
        $breakdown = DepotPackageCatalog::remainingBreakdown($expiry);

        if ($breakdown['is_expired']) {
            if ($sub->is_active_subscription) {
                $sub->update(['is_active_subscription' => false]);
            }
            if ($user->depot && (int) $user->depot->status === 1) {
                $user->depot->update(['status' => 0]);
            }
        }

        return [
            'package_key' => DepotPackageCatalog::normalizePackageKey($sub->package_key),
            'package_name' => DepotPackageCatalog::packageName($sub->package_key),
            'start_date' => $sub->start_date ? Carbon::parse($sub->start_date)->toDateString() : null,
            'expiry_date' => $expiry,
            ...$breakdown,
        ];
    }
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email'    => 'required|email',
            'password' => 'required|string',
            'remember' => 'sometimes|boolean',
        ]);

        if (!Auth::attempt(
            [
                'email'    => $credentials['email'],
                'password' => $credentials['password'],
                'status'   => 1,
            ],
            $request->boolean('remember')
        )) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials do not match or your account is inactive.'],
            ]);
        }

        $user = Auth::user()->load('role', 'depot');

        $contract = $this->checkDepotContract($user);
        if ($contract && $contract['is_expired']) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            throw ValidationException::withMessages([
                'email' => [self::CONTRACT_EXPIRED_MESSAGE],
            ]);
        }

        if ($user->depot && (int) $user->depot->status !== 1) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            throw ValidationException::withMessages([
                'email' => ['Your depot is currently deactivated. Please contact administrator.'],
            ]);
        }

        if ($user->role && isset($user->role->is_active) && !$user->role->is_active) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            throw ValidationException::withMessages([
                'email' => ['Your role has been deactivated. Please contact administrator.'],
            ]);
        }

        $allowedRoles = ['super-admin', 'admin', 'manager'];
        $userRole = strtolower(trim($user->role->slug ?? $user->role->name ?? ''));
        $isSuper = $this->isSuperAdmin($user);

        if (!$isSuper && !in_array($userRole, $allowedRoles, true)) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            throw ValidationException::withMessages([
                'email' => ['You do not have permission to access this system.'],
            ]);
        }

        $request->session()->regenerate();
        $request->session()->put('last_activity_at_ts', now()->timestamp);

        $safeUsername = ($user->depot && $user->depot->username && preg_match('/^[a-z0-9][a-z0-9_-]*$/', $user->depot->username))
            ? $user->depot->username
            : null;
        $redirectUrl = ($isSuper || !$safeUsername)
            ? '/dashboard'
            : '/' . $safeUsername . '/dashboard';

        return response()->json([
            'status'   => 'success',
            'user'     => $user,
            'redirect' => $redirectUrl,
        ]);
    }

    public function checkStatus(Request $request)
    {
        $user = $request->user();

        if ($user) {
            $user->loadMissing('role', 'depot');
            $isImpersonating = ImpersonationContext::isImpersonatingDepot($request);

            if (!$isImpersonating) {
                $contract = $this->checkDepotContract($user);
                if ($contract && $contract['is_expired']) {
                    Auth::guard('web')->logout();
                    $request->session()->invalidate();
                    $request->session()->regenerateToken();

                    return response()->json([
                        'active'  => false,
                        'message' => self::CONTRACT_EXPIRED_MESSAGE,
                        'code'    => 'CONTRACT_EXPIRED',
                    ], 401);
                }

                if (
                    (int) $user->status !== 1
                    || ($user->depot && (int) $user->depot->status !== 1)
                ) {
                    Auth::guard('web')->logout();
                    $request->session()->invalidate();
                    $request->session()->regenerateToken();

                    return response()->json([
                        'active'  => false,
                        'message' => 'Account or depot deactivated',
                        'code'    => 'SESSION_INVALID',
                    ], 401);
                }
            }
        } else {
            return response()->json([
                'active'  => false,
                'message' => 'Unauthenticated',
                'code'    => 'SESSION_INVALID',
            ], 401);
        }

        return response()->json([
            'active' => true,
            'contract' => $contract ?? null,
            'is_impersonating' => $isImpersonating ?? false,
        ]);
    }

    public function logout(Request $request)
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'status'  => 'success',
            'message' => 'Logged out successfully',
        ]);
    }

    public function checkPass(Request $request)
    {
        $request->validate([
            'password' => 'required|string',
        ]);

        $user = auth()->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated.',
            ], 401);
        }

        if (Hash::check($request->password, $user->password)) {
            return response()->json(['success' => true]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Password mismatched!',
        ]);
    }

    public function loginAsDepot(Request $request, $depotId)
    {
        $admin = Auth::user();

        if (!$admin || !$this->isSuperAdmin($admin)) {
            return response()->json([
                'status'  => 'error',
                'message' => 'Only Super Admin can use this feature.',
            ], 403);
        }

        $depot = Depot::find($depotId);
        if (!$depot) {
            return response()->json(['status' => 'error', 'message' => 'Depot not found.'], 404);
        }

        $targetUser = User::with('role')
            ->where('depot_id', $depotId)
            ->orderByRaw("CASE WHEN role_id = 2 THEN 0 WHEN role_id = 3 THEN 1 ELSE 2 END")
            ->orderByDesc('status')
            ->orderBy('id', 'asc')
            ->first();

        if (!$targetUser) {
            return response()->json([
                'status'  => 'error',
                'message' => 'No user account exists for this depot yet. Please create an Admin user for this depot first.',
            ], 404);
        }

        $originalAdminId = $admin->id;
        $originalAdminName = $admin->name;

        Auth::guard('web')->login($targetUser);

        $request->session()->put('super_admin_return_id', $originalAdminId);
        $request->session()->put('super_admin_return_name', $originalAdminName);
        $request->session()->put('impersonating_depot_id', (int) $depot->id);
        $request->session()->regenerate();
        $request->session()->put('last_activity_at_ts', now()->timestamp);

        $safeUsername = ($depot->username && preg_match('/^[a-z0-9][a-z0-9_-]*$/', $depot->username))
            ? $depot->username
            : null;
        $redirectUrl = $safeUsername ? '/' . $safeUsername . '/dashboard' : '/dashboard';

        return response()->json([
            'status'                    => 'success',
            'message'                   => 'Logged in to depot with full access.',
            'user'                      => $targetUser->load('role', 'depot'),
            'redirect'                  => $redirectUrl,
            'impersonating_admin_name'  => $originalAdminName,
            'depot_status'              => (int) $depot->status,
        ]);
    }

    public function returnToAdmin(Request $request)
    {
        $returnId = $request->session()->get('super_admin_return_id');

        if (!$returnId) {
            return response()->json([
                'status'  => 'error',
                'message' => 'No admin session to return to.',
            ], 400);
        }

        $admin = User::find($returnId);
        if (!$admin || !$this->isSuperAdmin($admin)) {
            $request->session()->forget(['super_admin_return_id', 'super_admin_return_name']);
            return response()->json([
                'status'  => 'error',
                'message' => 'Original admin account not found.',
            ], 404);
        }

        Auth::guard('web')->login($admin);

        $request->session()->regenerate();
        $request->session()->put('last_activity_at_ts', now()->timestamp);
        $request->session()->forget(['super_admin_return_id', 'super_admin_return_name', 'impersonating_depot_id']);

        return response()->json([
            'status'   => 'success',
            'message'  => 'Returned to admin.',
            'user'     => $admin->load('role', 'depot'),
            'redirect' => '/dashboard',
        ]);
    }
}

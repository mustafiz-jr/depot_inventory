<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Central helper for Super Admin one-click depot impersonation.
 *
 * Security invariants:
 *  - Impersonation grants FULL module/edit permissions inside the selected depot ONLY.
 *  - Data scoping (DepotAccessTrait::filterByDepot / validateDepotAccess) remains strictly
 *    locked to the impersonated depot_id so cross-depot data can never leak.
 *  - Global Super Admin actions (depots, roles, global users) remain locked to real Super Admins.
 */
class ImpersonationContext
{
    public static function isImpersonatingDepot(?Request $request = null): bool
    {
        $request = $request ?? request();
        if (!$request || !$request->hasSession()) {
            return false;
        }

        $returnId = $request->session()->get('super_admin_return_id');
        if (!$returnId) {
            return false;
        }

        $currentUser = Auth::user();
        if (!$currentUser) {
            return false;
        }

        $impDepotId = $request->session()->get('impersonating_depot_id');
        if ($impDepotId && (int) $currentUser->depot_id !== (int) $impDepotId) {
            return false;
        }

        $admin = User::with('role:id,name')->find($returnId);
        if (!$admin || (int) $admin->status !== 1) {
            return false;
        }

        $roleName = strtolower(trim((string) optional($admin->role)->name));
        return ((int) $admin->role_id === 1) || ($roleName === 'super-admin');
    }

    public static function hasFullDepotAccess($user = null): bool
    {
        $user = $user ?? Auth::user();
        if (!$user) {
            return false;
        }

        $roleName = strtolower(trim((string) optional($user->role)->name));
        if (((int) $user->role_id === 1) || ($roleName === 'super-admin')) {
            return true;
        }

        return self::isImpersonatingDepot();
    }

    public static function adminName(?Request $request = null): ?string
    {
        $request = $request ?? request();
        if (!$request || !$request->hasSession()) {
            return null;
        }
        return $request->session()->get('super_admin_return_name');
    }
}

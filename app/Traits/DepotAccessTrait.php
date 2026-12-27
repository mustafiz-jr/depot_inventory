<?php

namespace App\Traits;

use Illuminate\Support\Facades\Auth;

trait DepotAccessTrait
{
    /**
     * Check if the authenticated user is a super-admin.
     */
    protected function isSuperAdminUser($user = null): bool
    {
        $user = $user ?? Auth::user();
        if (!$user) {
            return false;
        }
        return ((int) $user->role_id === 1)
            || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }

    /**
     * Check if the authenticated user has access to the given depot.
     */
    protected function validateDepotAccess($depotId): void
    {
        $user = Auth::user();
        if (!$user) {
            abort(401, 'Unauthenticated.');
        }

        if ($this->isSuperAdminUser($user)) {
            return;
        }

        if (empty($user->depot_id) || empty($depotId) || (int) $user->depot_id !== (int) $depotId) {
            abort(403, 'Access denied to this depot.');
        }
    }

    /**
     * Apply depot filter to a query builder.
     */
    protected function filterByDepot($query)
    {
        $user = Auth::user();
        if (!$this->isSuperAdminUser($user)) {
            if (empty($user?->depot_id)) {
                $query->whereRaw('1 = 0');
            } else {
                $query->where('depot_id', (int) $user->depot_id);
            }
        }
        return $query;
    }
}

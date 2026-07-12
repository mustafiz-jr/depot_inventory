<?php

namespace App\Traits;

use Illuminate\Support\Facades\Auth;

trait DepotAccessTrait
{
    /**
     * Check if the authenticated user has access to the given depot.
     */
    protected function validateDepotAccess($depotId)
    {
        $user = Auth::user();
        if ($user->role_id != 1 && $user->depot_id != $depotId) {
            abort(403, 'Access denied to this depot.');
        }
    }

    /**
     * Apply depot filter to a query builder.
     */
    protected function filterByDepot($query)
    {
        $user = Auth::user();
        if ($user->role_id != 1) {
            $query->where('depot_id', $user->depot_id);
        }
        return $query;
    }
}

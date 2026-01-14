<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class GeneralController extends Controller
{

    public function getDepots()
    {
        $depots = \App\Models\Depot::select('id', 'name')->get();
        return response()->json($depots, 200);
    }
}

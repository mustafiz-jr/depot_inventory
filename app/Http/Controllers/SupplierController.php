<?php

namespace App\Http\Controllers;

use App\Models\Supplier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class SupplierController extends Controller
{
    public function index(Request $request)
    {
        $user = auth()->user();

        if ($user->role_id === 1) {
            $suppliers = Supplier::with('depot')->latest()->get();
        } else {
            $suppliers = Supplier::where('depot_id', $user->depot_id)->latest()->get();
        }

        return response()->json($suppliers, 200);
    }

    public function store(Request $request)
    {
        try {
            $validatedData = $request->validate([
                'company_name' => 'required|string|max:255',
                'agent_name'   => 'required|string|max:255',
                'email'        => 'nullable|email|max:255',
                'phone'        => 'nullable|string|max:20',
                'address'      => 'nullable|string',
                'depot_id'     => 'required|exists:depots,id',
            ]);

            $supplier = Supplier::create($validatedData);

            return response()->json([
                'message' => 'Supplier created successfully',
                'data'    => $supplier->load('depot')
            ], 201);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json(['errors' => $e->errors()], 422);
        } catch (\Exception $e) {
            return response()->json(['message' => 'System Error: ' . $e->getMessage()], 500);
        }
    }

    public function update(Request $request, $id)
    {
        try {
            $supplier = Supplier::findOrFail($id);

            $validatedData = $request->validate([
                'company_name' => 'required|string|max:255',
                'agent_name'   => 'required|string|max:255',
                'email'        => 'nullable|email|max:255',
                'phone'        => 'nullable|string|max:20',
                'address'      => 'nullable|string',
                'depot_id'     => 'required|exists:depots,id',
            ]);

            $supplier->update($validatedData);

            return response()->json([
                'message' => 'Supplier updated successfully',
                'data'    => $supplier->load('depot')
            ], 200);
        } catch (\Exception $e) {
            return response()->json(['message' => $e->getMessage()], 500);
        }
    }

    public function show($id)
    {
        try {
            $supplier = Supplier::with('depot')->findOrFail($id);
            return response()->json($supplier, 200);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Supplier not found'], 404);
        }
    }

    public function destroy($id)
    {
        $supplier = Supplier::findOrFail($id);
        $supplier->delete();
        return response()->json(['message' => 'Supplier deleted successfully'], 200);
    }
}

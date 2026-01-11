<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class CustomerController extends Controller
{

    public function index()
    {
        $customers = Customer::with('depot')->latest()->get();

        return response()->json($customers, 200);
    }


    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'depot_id'          => 'required|exists:depots,id',
            'organization_name' => 'required|string|max:255',
            'owner_name'        => 'required|string|max:255',
            'phone'             => 'nullable|string|max:20',
            'email'             => 'nullable|email|max:255',
            'address'           => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $customer = Customer::create($request->all());

        return response()->json([
            'message' => 'Customer created successfully!',
            'data'    => $customer
        ], 201);
    }


    public function show($id)
    {
        $customer = Customer::with('depot')->findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data'   => $customer
        ], 200);
    }

    public function update(Request $request, $id)
    {
        $customer = Customer::findOrFail($id);

        $validator = Validator::make($request->all(), [
            'depot_id'          => 'sometimes|required|exists:depots,id',
            'organization_name' => 'sometimes|required|string|max:255',
            'owner_name'        => 'sometimes|required|string|max:255',
            'phone'             => 'nullable|string|max:20',
            'email'             => 'nullable|email|max:255',
            'address'           => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $customer->update($request->all());

        return response()->json([
            'message' => 'Customer updated successfully!',
            'data'    => $customer
        ], 200);
    }


    public function destroy($id)
    {
        $customer = Customer::findOrFail($id);
        $customer->delete();

        return response()->json([
            'message' => 'Customer deleted successfully!'
        ], 200);
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class RoleController extends Controller
{
    // ==================== LIST ====================
    public function index()
    {
        $roles = Role::latest()->get();
        return response()->json($roles, 200);
    }

    // ==================== STORE ====================
    public function store(Request $request)
    {
        if (auth()->user()->role_id != 1) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255|unique:roles,name',
            'description' => 'nullable|string',
            'is_active' => 'boolean'
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

        $role = Role::create([
            'name' => $request->name,
            'description' => $request->description,
            'is_active' => $request->is_active ?? true,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Role created successfully',
            'data' => $role
        ], 201);
    }

    // ==================== SHOW ====================
    public function show($id)
    {
        $role = Role::find($id);
        if (!$role) {
            return response()->json(['status' => 'error', 'message' => 'Role not found'], 404);
        }
        return response()->json(['status' => 'success', 'data' => $role], 200);
    }

    // ==================== UPDATE ====================
    public function update(Request $request, $id)
    {
        if (auth()->user()->role_id != 1) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $role = Role::find($id);
        if (!$role) {
            return response()->json(['message' => 'Role not found'], 404);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255|unique:roles,name,' . $id,
            'description' => 'nullable|string',
            'is_active' => 'boolean'
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $role->update($request->all());

        return response()->json([
            'status' => 'success',
            'message' => 'Role updated successfully',
            'data' => $role
        ], 200);
    }

    // ==================== DESTROY ====================
    public function destroy($id)
    {
        if (auth()->user()->role_id != 1) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $role = Role::find($id);
        if (!$role) {
            return response()->json(['message' => 'Role not found'], 404);
        }

        if (in_array($id, [1, 2, 3])) {
            return response()->json(['message' => 'System roles cannot be deleted.'], 403);
        }

        $userCount = User::where('role_id', $id)->count();
        if ($userCount > 0) {
            return response()->json([
                'message' => 'This role is assigned to users. Cannot delete.',
                'assigned_users' => $userCount
            ], 409);
        }

        $role->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Role deleted successfully'
        ], 200);
    }
}
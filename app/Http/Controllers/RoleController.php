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
        if ($guard = $this->requireSuperAdminPassword($request)) {
            return $guard;
        }

        $trimmedName = trim((string) $request->input('name', ''));
        $request->merge(['name' => $trimmedName]);

        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255|unique:roles,name',
            'description' => 'nullable|string|max:1000',
            'is_active' => 'boolean'
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

        if (in_array(strtolower($trimmedName), ['super-admin', 'super admin', 'superadmin'], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'This role name is reserved for system administrators.',
            ], 422);
        }

        $role = Role::create([
            'name' => $trimmedName,
            'description' => $request->description,
            'is_active' => $request->boolean('is_active', true),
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
        if (!auth()->user()?->isSuperAdmin()) {
            return response()->json(['status' => 'error', 'message' => 'Unauthorized.'], 403);
        }

        $role = Role::find($id);
        if (!$role) {
            return response()->json(['status' => 'error', 'message' => 'Role not found'], 404);
        }
        return response()->json(['status' => 'success', 'data' => $role], 200);
    }

    // ==================== UPDATE ====================
    public function update(Request $request, $id)
    {
        if ($guard = $this->requireSuperAdminPassword($request)) {
            return $guard;
        }

        $role = Role::find($id);
        if (!$role) {
            return response()->json(['message' => 'Role not found'], 404);
        }

        $trimmedName = trim((string) $request->input('name', ''));
        $request->merge(['name' => $trimmedName]);

        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255|unique:roles,name,' . (int) $id,
            'description' => 'nullable|string|max:1000',
            'is_active' => 'boolean'
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $isSystemRole = in_array((int) $id, [1, 2, 3], true);
        if ($isSystemRole) {
            if (strtolower($trimmedName) !== strtolower(trim($role->name))) {
                return response()->json(['message' => 'System role names cannot be changed.'], 403);
            }
            if ($request->has('is_active') && !$request->boolean('is_active')) {
                return response()->json(['message' => 'System roles cannot be deactivated.'], 403);
            }
        } elseif (in_array(strtolower($trimmedName), ['super-admin', 'super admin', 'superadmin'], true)) {
            return response()->json(['message' => 'This role name is reserved for system administrators.'], 422);
        }

        $role->update($validator->validated());

        return response()->json([
            'status' => 'success',
            'message' => 'Role updated successfully',
            'data' => $role
        ], 200);
    }

    // ==================== DESTROY ====================
    public function destroy(Request $request, $id)
    {
        if ($guard = $this->requireSuperAdminPassword($request)) {
            return $guard;
        }

        $role = Role::find($id);
        if (!$role) {
            return response()->json(['message' => 'Role not found'], 404);
        }

        if (in_array((int) $id, [1, 2, 3], true)) {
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
<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class UserController extends Controller
{

    private function isSuperAdmin($user)
    {
        return ($user->role_id == 1) ||
            (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }


    public function index(Request $request)
    {
        $authUser = auth()->user();
        $query = User::with(['role', 'depot'])->latest();

        if (!$this->isSuperAdmin($authUser)) {
            $query->where('depot_id', $authUser->depot_id);
        }

        $users = $query->get();

        return response()->json([
            'success' => true,
            'data'    => $users,
        ], 200);
    }

    public function store(Request $request)
    {
        $user = auth()->user();

        if (!$this->isSuperAdmin($user)) {
            return response()->json([
                'success' => false,
                'message' => 'You are not authorized to create users.'
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'name'     => 'required|string|max:255',
            'email'    => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:6|confirmed',
            'role_id'  => 'required|exists:roles,id',
            'depot_id' => 'required|exists:depots,id',
            'status'   => 'sometimes|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors'  => $validator->errors()
            ], 422);
        }

        $validated = $validator->validated();

        $newUser = User::create([
            'name'     => $validated['name'],
            'email'    => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role_id'  => $validated['role_id'],
            'depot_id' => $validated['depot_id'],
            'status'   => $validated['status'] ?? 1,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'User created successfully',
            'data'    => $newUser->load(['role', 'depot']),
        ], 201);
    }


    public function show($id)
    {
        $user = auth()->user();
        $targetUser = User::with(['role', 'depot'])->findOrFail($id);

        if (!$this->isSuperAdmin($user) && $targetUser->depot_id != $user->depot_id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot view this user.'
            ], 403);
        }

        return response()->json([
            'success' => true,
            'data'    => $targetUser,
        ], 200);
    }


    public function update(Request $request, $id)
    {
        $user = auth()->user();

        if (!$this->isSuperAdmin($user)) {
            return response()->json([
                'success' => false,
                'message' => 'You are not authorized to update users.'
            ], 403);
        }

        $targetUser = User::findOrFail($id);



        $validator = Validator::make($request->all(), [
            'name'     => 'required|string|max:255',
            'email'    => 'required|string|email|max:255|unique:users,email,' . $id,
            'password' => 'nullable|string|min:6|confirmed',
            'role_id'  => 'required|exists:roles,id',
            'depot_id' => 'required|exists:depots,id',
            'status'   => 'required|in:0,1',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors'  => $validator->errors()
            ], 422);
        }

        $validated = $validator->validated();

        $data = [
            'name'     => $validated['name'],
            'email'    => $validated['email'],
            'role_id'  => $validated['role_id'],
            'depot_id' => $validated['depot_id'],
            'status'   => $validated['status'],
        ];

        if (!empty($validated['password'])) {
            $data['password'] = Hash::make($validated['password']);
        }

        $targetUser->update($data);

        return response()->json([
            'success' => true,
            'message' => 'User updated successfully',
            'data'    => $targetUser->fresh(['role', 'depot']),
        ], 200);
    }


    public function destroy($id)
    {
        $user = auth()->user();

        if (!$this->isSuperAdmin($user)) {
            return response()->json([
                'success' => false,
                'message' => 'You are not authorized to delete users.'
            ], 403);
        }

        $targetUser = User::findOrFail($id);

        if ($user->id == $id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot delete your own account.'
            ], 403);
        }

        $targetUser->delete();

        return response()->json([
            'success' => true,
            'message' => 'User deleted successfully',
        ], 200);
    }
}

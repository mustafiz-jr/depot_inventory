<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function userList()
    {
        $user = auth()->user();

        $query = User::with(['role', 'depot']);

        $isSuperAdmin = ($user->role_id == 1) || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        if (!$isSuperAdmin) {
            $query->where('depot_id', $user->depot_id);
        }

        $users = $query->latest()->get();
        return response()->json($users, 200);
    }

    public function userStore(Request $request)
    {
        $user = auth()->user();

        $isSuperAdmin = ($user->role_id == 1) || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $validator = Validator::make($request->all(), [
            'name'     => 'required|string|max:255',
            'email'    => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:6',
            'role_id'  => 'required|exists:roles,id',
            'depot_id' => 'nullable|exists:depots,id',
            'status'   => 'boolean',
            'deactivation_scheduled_at' => 'nullable|date',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'errors' => $validator->errors()
            ], 422);
        }

        $depotId = $request->depot_id;
        if (!$isSuperAdmin) {
            if ($depotId != $user->depot_id) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'You can only create users for your own depot.'
                ], 403);
            }
        }

        $newUser = User::create([
            'name'     => $request->name,
            'email'    => $request->email,
            'password' => Hash::make($request->password),
            'role_id'  => $request->role_id,
            'depot_id' => $depotId,
            'status'   => $request->status ?? 1,
            'deactivation_scheduled_at' => $request->deactivation_scheduled_at ?? null,
        ]);

        return response()->json([
            'status'  => 'success',
            'message' => 'User account created successfully',
            'data'    => $newUser
        ], 201);
    }

    public function userUpdate(Request $request, $id)
    {
        $user = auth()->user();
        $targetUser = User::find($id);

        if (!$targetUser) {
            return response()->json(['message' => 'User not found'], 404);
        }

        $isSuperAdmin = ($user->role_id == 1) || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        if (!$isSuperAdmin && $targetUser->depot_id != $user->depot_id) {
            return response()->json(['message' => 'You cannot update users from other depots.'], 403);
        }

        if (!$isSuperAdmin) {
            if ($request->has('role_id') || $request->has('depot_id')) {
                return response()->json([
                    'message' => 'You do not have permission to change Role or Depot.'
                ], 403);
            }
        }

        $validator = Validator::make($request->all(), [
            'name'     => 'required|string|max:255',
            'email'    => 'required|string|email|max:255|unique:users,email,' . $id,
            'role_id'  => Rule::requiredIf($isSuperAdmin) . '|exists:roles,id',
            'depot_id' => Rule::requiredIf($isSuperAdmin) . '|nullable|exists:depots,id',
            'status'   => 'required|in:0,1',
            'password' => 'nullable|string|min:6',
            'deactivation_scheduled_at' => 'nullable|date',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'errors' => $validator->errors()
            ], 422);
        }

        $data = [
            'name'     => $request->name,
            'email'    => $request->email,
            'status'   => $request->status,
            'deactivation_scheduled_at' => $request->deactivation_scheduled_at ?? null,
        ];

        if ($isSuperAdmin) {
            $data['role_id'] = $request->role_id;
            $data['depot_id'] = $request->depot_id;
        }

        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        }

        $targetUser->update($data);

        return response()->json([
            'status'  => 'success',
            'message' => 'User credentials updated successfully',
            'data'    => $targetUser
        ], 200);
    }

    public function userShow($id)
    {
        $user = auth()->user();
        $targetUser = User::with(['role', 'depot'])->find($id);

        if (!$targetUser) {
            return response()->json(['message' => 'User not found'], 404);
        }

        $isSuperAdmin = ($user->role_id == 1) || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        if (!$isSuperAdmin && $targetUser->depot_id != $user->depot_id) {
            return response()->json(['message' => 'You cannot view users from other depots.'], 403);
        }

        return response()->json([
            'status' => 'success',
            'data'   => $targetUser
        ], 200);
    }

    public function userDestroy($id)
    {
        $user = auth()->user();
        $targetUser = User::find($id);

        if (!$targetUser) {
            return response()->json(['message' => 'User not found'], 404);
        }

        if ($user->id == $id) {
            return response()->json(['message' => 'You cannot delete your own account.'], 403);
        }

        $isSuperAdmin = ($user->role_id == 1) || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        if (!$isSuperAdmin && $targetUser->depot_id != $user->depot_id) {
            return response()->json(['message' => 'You cannot delete users from other depots.'], 403);
        }

        $targetUser->delete();

        return response()->json([
            'status'  => 'success',
            'message' => 'User removed from system'
        ], 200);
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class UserController extends Controller
{
    public function userList()
    {
        $user = auth()->user();

        $query = User::with(['role', 'depot']);


        if (!($user->role_id == 1 || strtolower(trim($user->role ?? '')) === 'super-admin')) {

            $query->where('depot_id', $user->depot_id);
        }

        $users = $query->latest()->get();
        return response()->json($users, 200);
    }

    public function userStore(Request $request)
    {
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

        $user = User::create([
            'name'     => $request->name,
            'email'    => $request->email,
            'password' => Hash::make($request->password),
            'role_id'  => $request->role_id,
            'depot_id' => $request->depot_id,
            'status'   => $request->status ?? 1,
            'deactivation_scheduled_at' => $request->deactivation_scheduled_at ?? null,
        ]);

        return response()->json([
            'status'  => 'success',
            'message' => 'User account created successfully',
            'data'    => $user
        ], 201);
    }

    public function userUpdate(Request $request, $id)
    {
        $user = User::find($id);

        if (!$user) {
            return response()->json(['message' => 'User not found'], 404);
        }

        $validator = Validator::make($request->all(), [
            'name'     => 'required|string|max:255',
            'email'    => 'required|string|email|max:255|unique:users,email,' . $id,
            'role_id'  => 'required|exists:roles,id',
            'depot_id' => 'nullable|exists:depots,id',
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
            'role_id'  => $request->role_id,
            'depot_id' => $request->depot_id,
            'status'   => $request->status,
            'deactivation_scheduled_at' => $request->deactivation_scheduled_at ?? null,
        ];

        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        }

        $user->update($data);

        return response()->json([
            'status'  => 'success',
            'message' => 'User credentials updated successfully',
            'data'    => $user
        ], 200);
    }



    public function userShow($id)
    {
        $user = User::with(['role', 'depot'])->find($id);

        if (!$user) {
            return response()->json(['message' => 'User not found'], 404);
        }

        return response()->json([
            'status' => 'success',
            'data'   => $user
        ], 200);
    }


    public function userDestroy($id)
    {
        $user = User::find($id);

        if (!$user) {
            return response()->json(['message' => 'User not found'], 404);
        }

        $user->delete();

        return response()->json([
            'status'  => 'success',
            'message' => 'User removed from system'
        ], 200);
    }
}

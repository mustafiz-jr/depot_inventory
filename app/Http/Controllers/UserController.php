<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class UserController extends Controller
{

    private function isSuperAdmin($user)
    {
        if (!$user) return false;
        return ((int) $user->role_id === 1) ||
            (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }


    public function index(Request $request)
    {
        $authUser = auth()->user();
        $query = User::with(['role', 'depot'])->latest();

        if (!$this->isSuperAdmin($authUser)) {
            if (empty($authUser?->depot_id)) {
                $query->whereRaw('1 = 0');
            } else {
                $query->where('depot_id', (int) $authUser->depot_id);
            }
        }

        $users = $query->get();

        return response()->json([
            'success' => true,
            'data'    => $users,
        ], 200);
    }

    public function store(Request $request)
    {
        if ($guard = $this->requireSuperAdminPassword($request)) {
            return $guard;
        }

        $user = auth()->user();

        $isTargetSuperAdmin = (int) $request->input('role_id') === 1;

        $validator = Validator::make($request->all(), [
            'name'     => 'required|string|max:255',
            'email'    => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:6|confirmed',
            'role_id'  => 'required|exists:roles,id',
            'depot_id' => $isTargetSuperAdmin ? 'nullable|exists:depots,id' : 'required|exists:depots,id',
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
            'name'               => $validated['name'],
            'email'              => $validated['email'],
            'password'           => Hash::make($validated['password']),
            'password_encrypted' => Crypt::encryptString($validated['password']),
            'role_id'            => $validated['role_id'],
            'depot_id'           => $validated['depot_id'] ?? null,
            'status'             => $validated['status'] ?? 1,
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

        if (!$this->isSuperAdmin($user) && (empty($user?->depot_id) || empty($targetUser->depot_id) || (int) $targetUser->depot_id !== (int) $user->depot_id)) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot view this user.'
            ], 403);
        }

        $payload = $targetUser->toArray();
        if ($this->isSuperAdmin($user)) {
            $decryptedPassword = null;
            if (!empty($targetUser->password_encrypted)) {
                try {
                    $decryptedPassword = Crypt::decryptString($targetUser->password_encrypted);
                } catch (\Throwable $e) {
                    $decryptedPassword = null;
                }
            }
            $payload['current_password'] = $decryptedPassword;
        }

        return response()->json([
            'success' => true,
            'data'    => $payload,
        ], 200);
    }


    public function update(Request $request, $id)
    {
        if ($guard = $this->requireSuperAdminPassword($request)) {
            return $guard;
        }

        $user = auth()->user();

        $targetUser = User::findOrFail($id);



        $isTargetSuperAdmin = (int) $request->input('role_id', $targetUser->role_id) === 1;

        $validator = Validator::make($request->all(), [
            'name'     => 'required|string|max:255',
            'email'    => 'required|string|email|max:255|unique:users,email,' . $id,
            'password' => 'nullable|string|min:6|confirmed',
            'role_id'  => 'required|exists:roles,id',
            'depot_id' => $isTargetSuperAdmin ? 'nullable|exists:depots,id' : 'required|exists:depots,id',
            'status'   => 'required|in:0,1',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors'  => $validator->errors()
            ], 422);
        }

        $validated = $validator->validated();

        $wasSuperAdmin = (int) $targetUser->role_id === 1 && (int) $targetUser->status === 1;
        $willRemainActiveSuperAdmin = (int) $validated['role_id'] === 1 && (int) $validated['status'] === 1;
        if ($wasSuperAdmin && !$willRemainActiveSuperAdmin) {
            $otherActiveSupers = User::where('role_id', 1)->where('status', 1)->where('id', '!=', $targetUser->id)->count();
            if ($otherActiveSupers === 0) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot deactivate or demote the last active Super Admin account.',
                ], 422);
            }
        }

        $data = [
            'name'     => $validated['name'],
            'email'    => $validated['email'],
            'role_id'  => $validated['role_id'],
            'depot_id' => $validated['depot_id'] ?? null,
            'status'   => $validated['status'],
        ];

        $invalidateSessions = ((int) $validated['status'] === 0);
        if (!empty($validated['password'])) {
            $data['password'] = Hash::make($validated['password']);
            $data['password_encrypted'] = Crypt::encryptString($validated['password']);
            if ((int) $user->id !== (int) $targetUser->id) {
                $invalidateSessions = true;
            }
        }

        $targetUser->update($data);

        if ($invalidateSessions && config('session.driver') === 'database') {
            DB::table(config('session.table', 'sessions'))->where('user_id', $targetUser->id)->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'User updated successfully',
            'data'    => $targetUser->fresh(['role', 'depot']),
        ], 200);
    }


    public function destroy(Request $request, $id)
    {
        if ($guard = $this->requireSuperAdminPassword($request)) {
            return $guard;
        }

        $user = auth()->user();

        $targetUser = User::findOrFail($id);

        if ((int) $user->id === (int) $id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot delete your own account.'
            ], 403);
        }

        if ((int) $targetUser->role_id === 1 && User::where('role_id', 1)->where('status', 1)->where('id', '!=', $targetUser->id)->count() === 0) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete the last active Super Admin account.'
            ], 422);
        }

        $targetUserId = $targetUser->id;
        $targetUser->delete();
        if (config('session.driver') === 'database') {
            DB::table(config('session.table', 'sessions'))->where('user_id', $targetUserId)->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'User deleted successfully',
        ], 200);
    }
}

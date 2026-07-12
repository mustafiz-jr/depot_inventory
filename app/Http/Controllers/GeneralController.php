<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class GeneralController extends Controller
{

    private function isSuperAdmin($user)
    {
        return ($user->role_id == 1) ||
            (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }


    public function depotList()
    {
        $user = auth()->user();

        if (!$this->isSuperAdmin($user)) {
            return response()->json(
                Depot::with('user:id,depot_id,email,status,role_id')
                    ->where('id', $user->depot_id)
                    ->orderBy('id', 'desc')
                    ->get()
            );
        }

        return response()->json(
            Depot::with('user:id,depot_id,email,status,role_id')
                ->orderBy('id', 'desc')
                ->get()
        );
    }

    public function depotStore(Request $request)
    {
        $user = auth()->user();

        if (!$this->isSuperAdmin($user)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthorized. Only Super Admin can create depots.'
            ], 403);
        }

        $generatedUsername = Str::lower(str_replace(' ', '_', $request->name));
        $request->merge(['username' => $generatedUsername]);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'username' => 'required|string|max:255|unique:depots,username',
            'owner_name' => 'required|string|max:255',
            'phone' => 'required|string|max:20',
            'email' => 'required|email|max:255|unique:users,email',
            'password' => 'required|string|min:6|confirmed',
            'address' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($validated, $request) {
            $depot = Depot::create([
                'name' => $validated['name'],
                'username' => $validated['username'],
                'owner_name' => $validated['owner_name'],
                'phone' => $validated['phone'],
                'address' => $request->address ?? null,
                'status' => 1,
            ]);

            User::create([
                'depot_id' => $depot->id,
                'role_id' => 2,
                'name' => $validated['owner_name'],
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'status' => 1,
            ]);

            return response()->json([
                'status' => 'success',
                'message' => 'Depot and admin user created successfully!',
                'data' => [
                    'depot' => $depot,
                    'role' => 'Admin'
                ]
            ], 201);
        });
    }


    public function depotShow($id)
    {
        $user = auth()->user();
        $depot = Depot::with('user')->findOrFail($id);

        if (!$this->isSuperAdmin($user) && $user->depot_id != $depot->id) {
            return response()->json([
                'status' => 'error',
                'message' => 'You do not have permission to view this depot.'
            ], 403);
        }

        return response()->json($depot);
    }

    public function depotUpdate(Request $request, $id)
    {
        $user = auth()->user();

        if (!$this->isSuperAdmin($user)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthorized. Only Super Admin can update depots.'
            ], 403);
        }

        $depot = Depot::findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'username' => [
                'required',
                'string',
                'max:255',
                Rule::unique('depots', 'username')->ignore($depot->id),
            ],
            'owner_name' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:20',
            'address' => 'nullable|string',

        ]);

        $depot->update([
            'name' => $validated['name'],
            'username' => $validated['username'],
            'owner_name' => $validated['owner_name'] ?? $depot->owner_name,
            'phone' => $validated['phone'] ?? $depot->phone,
            'address' => $validated['address'] ?? $depot->address,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Depot updated successfully!',
            'data' => $depot
        ]);
    }


    public function depotToggleStatus($id)
    {
        $user = auth()->user();

        if (!$this->isSuperAdmin($user)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthorized. Only Super Admin can toggle depot status.'
            ], 403);
        }

        $depot = Depot::findOrFail($id);
        $depot->status = !$depot->status;
        $depot->save();


        $depotUser = User::where('depot_id', $id)->first();
        if ($depotUser) {
            $depotUser->status = $depot->status ? 1 : 0;
            $depotUser->save();
        }

        return response()->json([
            'status' => 'success',
            'message' => "Depot " . ($depot->status ? 'activated' : 'deactivated') . " successfully.",
            'is_active' => (bool) $depot->status
        ]);
    }


    public function depotScheduleDeactivation(Request $request, $id)
    {
        $user = auth()->user();
        if (!$this->isSuperAdmin($user)) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $request->validate([
            'deactivation_scheduled_at' => 'nullable|date|after:now',
        ]);

        $depot = Depot::findOrFail($id);
        $depot->deactivation_scheduled_at = $request->deactivation_scheduled_at;
        $depot->save();

        return response()->json([
            'status' => 'success',
            'message' => $request->deactivation_scheduled_at ? 'Deactivation scheduled.' : 'Schedule removed.',
            'scheduled_at' => $depot->deactivation_scheduled_at
        ]);
    }


    public function depotDestroy($id)
    {
        return response()->json([
            'status' => 'error',
            'message' => 'Depot cannot be deleted. Use deactivation instead.'
        ], 403);
    }


    public function depotProfile(Request $request)
    {
        $user = $request->user();

        if (!$user->depot_id) {
            return response()->json([
                'status' => 'error',
                'message' => 'No depot assigned to this user.'
            ], 404);
        }

        $depot = Depot::where('id', $user->depot_id)->firstOrFail();

        return response()->json([
            'status' => 'success',
            'data' => $depot
        ]);
    }


    public function depotUpdateProfile(Request $request)
    {
        $user = $request->user();
        $depot = Depot::where('id', $user->depot_id)->firstOrFail();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'username' => [
                'required',
                'string',
                'max:255',
                Rule::unique('depots', 'username')->ignore($depot->id),
            ],
            'owner_name' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:20',
            'address' => 'nullable|string',
        ]);

        $depot->update($validated);

        $user->name = $validated['name'];
        $user->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Depot profile updated successfully.',
            'data' => $depot
        ]);
    }
}

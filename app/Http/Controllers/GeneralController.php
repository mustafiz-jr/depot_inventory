<?php

namespace App\Http\Controllers;

use App\Models\Depot;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GeneralController extends Controller
{
    private function isSuperAdmin($user)
    {
        return ($user->role_id == 1) || (optional($user->role)->name && strtolower(trim($user->role->name)) === 'super-admin');
    }

    public function depotList()
    {
        return response()->json(Depot::with('user:id,depot_id,email,status')->orderBy('id', 'desc')->get());
    }

    public function depotStore(Request $request)
    {
        $generatedUsername = Str::lower(str_replace(' ', '_', $request->name));
        $request->merge(['username' => $generatedUsername]);

        $validated = $request->validate([
            'name' => 'required|string',
            'username' => 'required|unique:depots,username',
            'owner_name' => 'required',
            'phone' => 'required',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|min:6',
            'role_id' => 'required|exists:roles,id'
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
                'role_id' => $validated['role_id'],
                'name' => $validated['owner_name'],
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'status' => 1,
            ]);

            return response()->json(['message' => 'Depot and User created!'], 201);
        });
    }

    public function depotShow($id)
    {
        return response()->json(Depot::with('user')->findOrFail($id));
    }

    public function depotUpdate(Request $request, $id)
    {
        $depot = Depot::findOrFail($id);
        $user = User::where('depot_id', $id)->first();

        $validated = $request->validate([
            'name' => 'required',
            'username' => 'required|unique:depots,username,' . $id,
            'email' => 'required|email|unique:users,email,' . ($user->id ?? 0),
            'password' => 'nullable|min:6',
        ]);

        DB::transaction(function () use ($request, $depot, $user) {
            $depot->update($request->only(['name', 'username', 'owner_name', 'phone', 'address']));

            if ($user) {
                $userData = [
                    'name' => $request->name,
                    'email' => $request->email,
                ];
                if ($request->filled('password')) {
                    $userData['password'] = Hash::make($request->password);
                }
                $user->update($userData);
            }
        });

        return response()->json(['message' => 'Updated successfully']);
    }

    public function depotToggleStatus($id)
    {
        $user = auth()->user();
        if (!$this->isSuperAdmin($user)) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $depot = Depot::findOrFail($id);
        $depot->status = !$depot->status;
        $depot->save();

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
            'deactivation_scheduled_at' => 'required|date|after:now',
        ]);

        $depot = Depot::findOrFail($id);
        $depot->deactivation_scheduled_at = $request->deactivation_scheduled_at;
        $depot->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Deactivation scheduled.',
            'scheduled_at' => $depot->deactivation_scheduled_at
        ]);
    }

    public function depotDestroy($id)
    {
        return response()->json(['message' => 'Depot cannot be deleted. Use deactivation instead.'], 403);
    }

    public function depotProfile(Request $request)
    {
        $user = $request->user();
        $depot = Depot::where('id', $user->depot_id)->firstOrFail();
        return response()->json($depot);
    }

    public function depotUpdateProfile(Request $request)
    {
        $user = $request->user();
        $depot = Depot::where('id', $user->depot_id)->firstOrFail();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'username' => 'required|string|max:255|unique:depots,username,' . $depot->id,
            'owner_name' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:20',
            'address' => 'nullable|string',
        ]);

        $depot->update($validated);
        $user->name = $validated['name'];
        $user->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Depot information updated successfully.',
            'depot' => $depot
        ]);
    }
}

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
    public function getDepots()
    {
        return response()->json(Depot::with('user:id,depot_id,email,status')->orderBy('id', 'desc')->get());
    }


    public function depot_store(Request $request)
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
            'role_id' => 'required'
        ]);

        return DB::transaction(function () use ($validated, $request) {
            $depot = Depot::create([
                'name' => $validated['name'],
                'username' => $validated['username'],
                'owner_name' => $validated['owner_name'],
                'phone' => $validated['phone'],
                'address' => $request->address ?? null,
            ]);

            User::create([
                'depot_id' => $depot->id,
                'role_id' => $validated['role_id'],
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'status' => 1,
            ]);

            return response()->json(['message' => 'Depot and User created!'], 201);
        });
    }

    public function depot_show($id)
    {
        return response()->json(Depot::with('user')->findOrFail($id));
    }

    public function depot_update(Request $request, $id)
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

    public function depot_destroy($id)
    {
        try {
            $depot = Depot::findOrFail($id);
            $depot->delete();

            return response()->json([
                'status' => 'success',
                'message' => 'Depot and associated admin user deleted successfully.'
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Failed to delete depot: ' . $e->getMessage()
            ], 500);
        }
    }
}

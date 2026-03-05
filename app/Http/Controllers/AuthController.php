<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        if (Auth::attempt(['email' => $credentials['email'], 'password' => $credentials['password'], 'status' => 1], $request->remember)) {

            $request->session()->regenerate();
            $user = Auth::user()->load('role', 'depot');

            $allowedRoles = ['super-admin', 'admin', 'manager'];
            $userRole = $user->role->slug ?? $user->role->name ?? '';

            $redirectUrl = in_array($userRole, $allowedRoles) ? '/dashboard' : '/login';

            return response()->json([
                'status' => 'success',
                'user' => $user,
                'redirect' => $redirectUrl
            ]);
        }

        throw ValidationException::withMessages([
            'email' => ['The provided credentials do not match or your account is inactive.'],
        ]);
    }


    public function checkStatus(Request $request)
    {
        $user = $request->user();


        if (!$user || $user->status != 1) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return response()->json([
                'active' => false,
                'message' => 'Account deactivated'
            ], 401);
        }

        return response()->json(['active' => true]);
    }


    public function logout(Request $request)
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'status' => 'success',
            'message' => 'Logged out successfully'
        ]);
    }
}

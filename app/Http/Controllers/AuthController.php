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

        if (Auth::attempt($credentials, true)) {
            $request->session()->regenerate();

            $user = Auth::user()->load('role', 'depot');
            $allowedRoles = ['Super Admin', 'Admin', 'Manager'];
            $redirectUrl = in_array($user->role, $allowedRoles) ? '/dashboard' : '/login';

            return response()->json([
                'status' => 'success',
                'user' => $user,
                'redirect' => $redirectUrl
            ]);
        }

        throw ValidationException::withMessages([
            'email' => ['Invalid email or password.'],
        ]);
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

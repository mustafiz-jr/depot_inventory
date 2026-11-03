<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email'    => 'required|email',
            'password' => 'required',
        ]);

        if (!Auth::attempt(
            [
                'email'    => $credentials['email'],
                'password' => $credentials['password'],
                'status'   => 1,
            ],
            $request->remember
        )) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials do not match or your account is inactive.'],
            ]);
        }

        $user = Auth::user();

        if ($user->depot && (int) $user->depot->status !== 1) {
            Auth::logout();
            throw ValidationException::withMessages([
                'email' => ['Your depot is currently deactivated. Please contact administrator.'],
            ]);
        }

        $request->session()->regenerate();
        $user = Auth::user()->load('role', 'depot');

        $allowedRoles = ['super-admin', 'admin', 'manager'];
        $userRole = $user->role->slug ?? $user->role->name ?? '';

        if (!in_array($userRole, $allowedRoles)) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            throw ValidationException::withMessages([
                'email' => ['You do not have permission to access this system.'],
            ]);
        }

     
        $request->session()->put('last_activity_at_ts', now()->timestamp);

      
        $redirectUrl = ($userRole === 'super-admin' || !$user->depot || !$user->depot->username)
            ? '/dashboard'
            : '/' . $user->depot->username . '/dashboard';

        return response()->json([
            'status'   => 'success',
            'user'     => $user,
            'redirect' => $redirectUrl,
        ]);
    }

    public function checkStatus(Request $request)
    {
        $user = $request->user();

        if (
            !$user
            || (int) $user->status !== 1
            || ($user->depot && (int) $user->depot->status !== 1)
        ) {

            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return response()->json([
                'active'  => false,
                'message' => 'Account or depot deactivated',
                'code'    => 'SESSION_INVALID',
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
            'status'  => 'success',
            'message' => 'Logged out successfully',
        ]);
    }

    public function checkPass(Request $request)
    {
        $request->validate([
            'password' => 'required|string',
        ]);

        $user = auth()->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated.',
            ], 401);
        }

        if (Hash::check($request->password, $user->password)) {
            return response()->json(['success' => true]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Password mismatched!',
        ]);
    }
}

<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Auth;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
*/

Route::get('/login', function () {
    return view('login');
})->name('login')->middleware('guest');

Route::middleware(['auth', 'check.dashboard'])->group(function () {

    Route::get('/', function () {
        $user = Auth::user();
        $allowedRoles = ['super-admin', 'admin', 'manager'];

        if (in_array($user->role, $allowedRoles)) {
            return view('dashboard');
        }
        return view('home');
    })->name('dashboard');

   
    Route::get('/{username}/{any?}', function ($username = null, $any = null) {
        $user = Auth::user();
        $allowedRoles = ['super-admin', 'admin', 'manager'];

        if (in_array($user->role, $allowedRoles)) {
            return view('dashboard');
        }
        return view('home');
    })->where('any', '.*')->where('username', '^(?!login|api|sanctum).*$');
});

Route::fallback(function () {
    return view('home');
});

<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Auth;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
*/


Route::middleware('guest')->group(function () {
    Route::get('/login', function () {
        return view('login');
    })->name('login');


    Route::fallback(function () {
        return redirect()->route('login');
    });
});


Route::middleware(['auth'])->group(function () {

    Route::get('/{any?}', function () {
        $user = Auth::user();


        $allowedRoles = ['super-admin', 'admin', 'manager'];

        if (in_array($user->role, $allowedRoles)) {
            return view('dashboard');
        }

        return view('home');
    })->where('any', '.*')->name('home');
});

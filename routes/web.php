<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Auth;

Route::get('/login', function () {
    return view('login');
})->name('login')->middleware('guest');

Route::middleware(['auth', 'check.dashboard'])->group(function () {

    Route::get('/', function () {
        return view('home');
    })->name('dashboard');

    Route::get('/{any}', function () {
        return view('home');
    })->where('any', '^(?!login|api|sanctum).*$');
});

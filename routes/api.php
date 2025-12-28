<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\LoanController;
use App\Http\Controllers\ProductController;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });
    //Loan routes
    Route::get('/loan-list', [LoanController::class, 'index']);
    Route::get('/loans/{id}', [LoanController::class, 'show']);
    Route::post('/loan-store', [LoanController::class, 'store']);
    Route::put('/loan-update/{id}', [LoanController::class, 'update']);
    Route::delete('/loan-delete/{id}', [LoanController::class, 'destroy']);
    // Product Routes
    Route::get('/product-list', [ProductController::class, 'index']);
    Route::get('/products/{id}', [ProductController::class, 'show']);
    Route::post('/product-store', [ProductController::class, 'store']);
    Route::post('/product-update/{id}', [ProductController::class, 'update']);
    Route::delete('/product-delete/{id}', [ProductController::class, 'destroy']);
    Route::get('/depots', [LoanController::class, 'getDepots']);
    Route::get('/suppliers-list', [ProductController::class, 'getSuppliers']);





    Route::post('/logout', [AuthController::class, 'logout']);
});

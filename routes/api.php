<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\GeneralController;
use App\Http\Controllers\LoanController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SupplierController;
use App\Http\Controllers\UserController;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });
    Route::get('/depots', [GeneralController::class, 'getDepots']);


    //User routes
    Route::get('/user-list', [UserController::class, 'index']);
    Route::get('/user-show/{id}', [UserController::class, 'show']);
    Route::post('/user-store', [UserController::class, 'store']);
    Route::put('/user-update/{id}', [UserController::class, 'update']);
    Route::delete('/user-delete/{id}', [UserController::class, 'destroy']);


    //Loan routes
    Route::get('/loan-list', [LoanController::class, 'index']);
    Route::get('/loan-show/{id}', [LoanController::class, 'show']);
    Route::post('/loan-store', [LoanController::class, 'store']);
    Route::put('/loan-update/{id}', [LoanController::class, 'update']);
    Route::delete('/loan-delete/{id}', [LoanController::class, 'destroy']);


    // Product Routes
    Route::get('/product-list', [ProductController::class, 'index']);
    Route::get('/products/{id}', [ProductController::class, 'show']);
    Route::post('/product-store', [ProductController::class, 'store']);
    Route::post('/product-update/{id}', [ProductController::class, 'update']);
    Route::delete('/product-delete/{id}', [ProductController::class, 'destroy']);
    Route::get('/suppliers-list', [ProductController::class, 'getSuppliers']);


    // Employee Routes
    Route::get('/employee-list', [EmployeeController::class, 'index']);
    Route::post('/employee-store', [EmployeeController::class, 'store']);
    Route::get('/employee-show/{id}', [EmployeeController::class, 'show']);
    Route::put('/employee-update/{id}', [EmployeeController::class, 'update']);
    Route::delete('/employee-delete/{id}', [EmployeeController::class, 'destroy']);


    // Supplier Routes
    Route::get('/supplier-list', [SupplierController::class, 'index']);
    Route::post('/supplier-store', [SupplierController::class, 'store']);
    Route::get('/supplier-show/{id}', [SupplierController::class, 'show']);
    Route::put('/supplier-update/{id}', [SupplierController::class, 'update']);
    Route::delete('/supplier-delete/{id}', [SupplierController::class, 'destroy']);


    // Customer Routes
    Route::get('/customer-list', [CustomerController::class, 'index']);
    Route::post('/customer-store', [CustomerController::class, 'store']);
    Route::get('/customer-show/{id}', [CustomerController::class, 'show']);
    Route::put('/customer-update/{id}', [CustomerController::class, 'update']);
    Route::delete('/customer-delete/{id}', [CustomerController::class, 'destroy']);
    Route::post('/customer-ledger-collection', [CustomerController::class, 'collection']);
    Route::post('/customer-ledger-adjustment', [CustomerController::class, 'adjustment']);
    Route::get('/customer-ledger', [CustomerController::class, 'ledger']);
    Route::get('/customer-ledger-show', [CustomerController::class, 'ledgerShow']);
    Route::get('ledgerCustomer', [CustomerController::class, 'ledgerCustomer']);
    Route::get('/customer-collection-details/{id}', [CustomerController::class, 'getCollectionDetails']);
    Route::post('/customer-collection-update/{id}', [CustomerController::class, 'updateCollection']);
    Route::post('/customer-adjustment-update/{id}', [CustomerController::class, 'updateAdjustment']);
    Route::delete('/customer-ledger-delete/{id}', [CustomerController::class, 'destroyLedger']);
    // Role Routes
    Route::get('/role-list', [RoleController::class, 'index']);
    Route::post('/role-store', [RoleController::class, 'store']);
    Route::get('/role-show/{id}', [RoleController::class, 'show']);
    Route::put('/role-update/{id}', [RoleController::class, 'update']);
    Route::delete('/role-delete/{id}', [RoleController::class, 'destroy']);




    Route::post('/logout', [AuthController::class, 'logout']);
});

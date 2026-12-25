<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\DailyTransactionController;
use App\Http\Controllers\EmployeeAttendanceController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\GeneralController;
use App\Http\Controllers\LedgerController;
use App\Http\Controllers\ListImportExportController;
use App\Http\Controllers\LoanController;
use App\Http\Controllers\PermissionController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\PurchaseController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SalePurchaseReportController;
use App\Http\Controllers\SalesController;
use App\Http\Controllers\SupplierController;
use App\Http\Controllers\SuperAdminDashboardController;
use App\Http\Controllers\UserController;


Route::post('/login', [AuthController::class, 'login']);
Route::middleware(['auth:sanctum', 'check.dashboard'])->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    // dashboard routes
    Route::get('/dashboard', [DashboardController::class, 'dashboardData']);
    Route::post('/notifications/mark-read', [NotificationController::class, 'markAsRead']);

    Route::get('export/{listType}', [ListImportExportController::class, 'export']);
    Route::post('import/{listType}', [ListImportExportController::class, 'import']);

    //User Routes
    Route::get('/user-list', [UserController::class, 'index']);
    Route::get('/user-show/{id}', [UserController::class, 'show']);
    Route::post('/user-store', [UserController::class, 'store']);
    Route::put('/user-update/{id}', [UserController::class, 'update']);
    Route::delete('/user-delete/{id}', [UserController::class, 'destroy']);


    // Depot Routes
    Route::get('/depot-list', [GeneralController::class, 'depotList']);
    Route::get('/depot-show/{id}', [GeneralController::class, 'depotShow']);
    Route::post('/depot-store', [GeneralController::class, 'depotStore']);
    Route::put('/depot-update/{id}', [GeneralController::class, 'depotUpdate']);
    Route::put('/depot-toggle-status/{id}', [GeneralController::class, 'depotToggleStatus']);
    Route::put('/depot-schedule-deactivation/{id}', [GeneralController::class, 'depotScheduleDeactivation']);
    Route::get('/depot/profile', [GeneralController::class, 'depotProfile']);
    Route::put('/depot/profile/update', [GeneralController::class, 'depotUpdateProfile']);


    // Loan Management Routes
    Route::get('/loan-list', [LoanController::class, 'loanList']);
    Route::post('/loan-store', [LoanController::class, 'loanStore']);
    Route::get('/loan-show/{id}', [LoanController::class, 'loanShow']);
    Route::put('/loan-update/{id}', [LoanController::class, 'loanUpdate']);
    Route::delete('/loan-delete/{id}', [LoanController::class, 'loanDestroy']);
    Route::post('private-loan-interest/{id}', [LoanController::class, 'generatePrivateInvestorLoanInterest']);
    Route::post('all-private-loan-interest', [LoanController::class, 'generateAllPrivateInvestorLoanInterest']);
    Route::get('/loan-ledger-show', [LoanController::class, 'ledgerShow']);
    Route::post('/loan-payment-store', [LoanController::class, 'storePayment']);
    Route::post('/loan-payment-update/{id}', [LoanController::class, 'updatePayment']);
    Route::delete('/loan-ledger-delete/{id}', [LoanController::class, 'destroyLedger']);
    Route::get('/loan-payment-details/{id}', [LoanController::class, 'showPaymentDetails']);
    Route::get('/loan-payment-invoice/{id}', [LoanController::class, 'paymentInvoice']);
    Route::get('/loan-current-balance/{id}', [LoanController::class, 'currentLoanBalance']);


    // Product Routes
    Route::get('/product-list', [ProductController::class, 'index']);
    Route::get('/product-show/{id}', [ProductController::class, 'show']);
    Route::post('/product-store', [ProductController::class, 'store']);
    Route::post('/product-update/{id}', [ProductController::class, 'update']);
    Route::delete('/product-delete/{id}', [ProductController::class, 'destroy']);
    Route::get('/reports/product-price', [ProductController::class, 'getProductPriceReport']);
    Route::get('/reports/product-movement', [ProductController::class, 'getProductMovementReport']);
    Route::get('/reports/product-stock', [ProductController::class, 'productStockReport']);
    Route::get('/reports/bonus-tracking', [ProductController::class, 'getBonusTrackingReport']);
    Route::get('/reports/damage-tracking', [ProductController::class, 'getDamageTrackingReport']);
    Route::get('/reports/product-performance', [ProductController::class, 'getPerformanceReport']);

    // Employee Routes
    Route::get('/employee-list', [EmployeeController::class, 'index']);
    Route::post('/employee-store', [EmployeeController::class, 'store']);
    Route::get('/employee-show/{id}', [EmployeeController::class, 'show']);
    Route::put('/employee-update/{id}', [EmployeeController::class, 'update']);
    Route::delete('/employee-delete/{id}', [EmployeeController::class, 'destroy']);
    Route::post('/single-employee-salary-generate', [EmployeeController::class, 'generateSingleSalary']);
    Route::post('/all-employee-salary-generate', [EmployeeController::class, 'generateAllSalary']);
    Route::get('/employee-list-ledger', [EmployeeController::class, 'employeeListLedger']);
    Route::get('/employee-ledger-show', [EmployeeController::class, 'ledgerShow']);
    Route::post('/employee-salary-pay', [EmployeeController::class, 'paySalary']);
    Route::post('/employee-salary-update/{id}', [EmployeeController::class, 'updateSalary']);
    Route::delete('/employee-ledger-delete/{id}', [EmployeeController::class, 'destroyLedger']);
    Route::get('/employee-salary-details/{id}', [EmployeeController::class, 'showSalaryDetails']);
    Route::get('/employee-current-balance/{id}', [EmployeeController::class, 'getCurrentBalance']);

    // Employee Attendance Routes
    Route::get('/employee-attendance', [EmployeeAttendanceController::class, 'index']);
    Route::post('/employee-attendance-store', [EmployeeAttendanceController::class, 'store']);
    Route::get('/employee-attendance-monthly-report', [EmployeeAttendanceController::class, 'monthlyReport']);

    // Supplier Routes
    Route::get('/supplier-list', [SupplierController::class, 'index']);
    Route::post('/supplier-store', [SupplierController::class, 'store']);
    Route::get('/supplier-show/{id}', [SupplierController::class, 'show']);
    Route::put('/supplier-update/{id}', [SupplierController::class, 'update']);
    Route::delete('/supplier-delete/{id}', [SupplierController::class, 'destroy']);
    Route::post('/supplier-ledger-payment', [SupplierController::class, 'payment']);
    Route::post('/supplier-ledger-adjustment', [SupplierController::class, 'adjustment']);
    Route::get('/supplier-ledger-show', [SupplierController::class, 'ledgerShow']);
    Route::get('ledgerSupplier', [SupplierController::class, 'ledgerSupplier']);
    Route::get('/supplier-balance', [SupplierController::class, 'getBalance']);
    Route::get('/supplier-payment-details/{id}', [SupplierController::class, 'getPaymentDetails']);
    Route::post('/supplier-payment-update/{id}', [SupplierController::class, 'updatePayment']);
    Route::post('/supplier-adjustment-update/{id}', [SupplierController::class, 'updateAdjustment']);
    Route::delete('/supplier-ledger-delete/{id}', [SupplierController::class, 'destroyLedger']);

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
    Route::get('/customer-balance', [CustomerController::class, 'getBalance']);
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

    // Purchase flow
    Route::get('/purchase-list', [PurchaseController::class, 'index']);
    Route::get('/purchase-create', [PurchaseController::class, 'purchaseCreate']);
    Route::post('/purchase-store', [PurchaseController::class, 'store']);
    Route::get('/purchase-edit-data/{id}', [PurchaseController::class, 'editData']);
    Route::put('/purchase-update/{id}', [PurchaseController::class, 'update']);
    Route::get('/purchase-invoice-data/{id}', [PurchaseController::class, 'invoiceData']);
    Route::get('/purchase-invoice-pdf/{invoice_no}', [PurchaseController::class, 'downloadPdf']);
    Route::get('/purchase-invoice-view/{id}', [PurchaseController::class, 'invoice']);

    // Purchase Return flow
    Route::get('/purchase-return-list', [PurchaseController::class, 'returnIndex']);
    Route::get('/purchase-return-create', [PurchaseController::class, 'purchaseReturnCreate']);
    Route::post('/purchase-return-store', [PurchaseController::class, 'returnStore']);
    Route::get('/purchase-return-edit-data/{id}', [PurchaseController::class, 'returnEditData']);
    Route::put('/purchase-return-update/{id}', [PurchaseController::class, 'returnUpdate']);
    Route::get('/purchase-return-invoice-data/{id}', [PurchaseController::class, 'returnInvoiceData']);
    Route::get('/purchase-return-invoice-pdf/{invoice_no}', [PurchaseController::class, 'returnDownloadPdf']);

    // Sale flow
    Route::get('/sale-list', [SalesController::class, 'index']);
    Route::get('/sale-create', [SalesController::class, 'salesCreate']);
    Route::post('/sale-store', [SalesController::class, 'store']);
    Route::get('/sale-edit-data/{id}', [SalesController::class, 'editData']);
    Route::put('/sale-update/{id}', [SalesController::class, 'update']);
    Route::get('/sale-invoice-data/{id}', [SalesController::class, 'invoiceData']);
    Route::get('/sale-invoice-pdf/{invoice_no}', [SalesController::class, 'downloadPdf']);

    // sales return
    Route::get('/sales-return-list', [SalesController::class, 'returnIndex']);
    Route::get('/sales-return-create', [SalesController::class, 'returnCreate']);
    Route::post('/sales-return-store', [SalesController::class, 'returnStore']);
    Route::get('/sales-return-edit-data/{id}', [SalesController::class, 'returnEditData']);
    Route::put('/sales-return-update/{id}', [SalesController::class, 'returnUpdate']);
    Route::get('/sales-return-invoice-data/{id}', [SalesController::class, 'returnInvoiceData']);
    Route::get('/sales-return-invoice-pdf/{invoice_no}', [SalesController::class, 'returnDownloadPdf']);

    // Ledger and Reports
    Route::get('/monthly-yearly-profit-report', [LedgerController::class, 'monthlyYearlyProfitReport']);
    Route::get('/due-report/{type}', [LedgerController::class, 'dueReport']);
    Route::get('/ledger-print', [LedgerController::class, 'print']);
    Route::get('/customer-product-performance-report', [SalePurchaseReportController::class, 'customerProductPerformanceReport']);
    Route::get('/supplier-customer-performance-report', [SalePurchaseReportController::class, 'supplierCustomerPerformanceReport']);
    Route::get('/date-wise-product-sales-report', [SalePurchaseReportController::class, 'dateWiseSalesReport']);
    Route::get('/date-invoice-wise-sales-report', [SalePurchaseReportController::class, 'dateInvoiceWiseSalesReport']);
    Route::get('/customer-profit-report', [SalePurchaseReportController::class, 'customerProfitReport']);

    // daily transactions flow
    Route::get('/daily-transactions', [DailyTransactionController::class, 'index']);
    Route::post('/daily-transaction-income', [DailyTransactionController::class, 'store']);
    Route::post('/daily-transaction-expense', [DailyTransactionController::class, 'store']);
    Route::get('/daily-transaction/{id}', [DailyTransactionController::class, 'show']);
    Route::put('/daily-transaction/{id}', [DailyTransactionController::class, 'update']);
    Route::delete('/daily-transaction/{id}', [DailyTransactionController::class, 'destroy']);
    Route::get('daily-transaction-report', [DailyTransactionController::class, 'report']);

    // Dynamic RBAC Permissions
    Route::get('/permissions', [PermissionController::class, 'index']);
    Route::get('/my-permissions', [PermissionController::class, 'myPermissions']);
    Route::get('/role-permissions/{roleId}', [PermissionController::class, 'getRolePermissions']);
    Route::post('/role-permissions/{roleId}', [PermissionController::class, 'updateRolePermissions']);
    Route::get('/depot-permissions/{depotId}', [PermissionController::class, 'getDepotPermissions']);
    Route::post('/depot-permissions/{depotId}', [PermissionController::class, 'updateDepotPermissions']);

    // Super Admin SaaS Dashboard & Prepaid Renewal
    Route::get('/super-admin/dashboard', [SuperAdminDashboardController::class, 'index']);
    Route::post('/super-admin/depots/{depotId}/renew', [SuperAdminDashboardController::class, 'renew']);

    Route::post('/checkPass', [AuthController::class, 'checkPass']);
    Route::get('/checkStatus', [AuthController::class, 'checkStatus']);
    Route::post('/logout', [AuthController::class, 'logout']);
});

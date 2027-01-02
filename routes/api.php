<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\PartyPerformanceController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ExecutiveAnalyticsController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\DailyTransactionController;
use App\Http\Controllers\EmployeeAnalysisController;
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


Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::middleware(['auth:sanctum', 'check.dashboard'])->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    // dashboard routes (accessible if user has ANY of the 7 dashboard section permissions)
    Route::get('/dashboard', [DashboardController::class, 'dashboardData'])->middleware('permission:dashboard.view|dashboard.live_balances|dashboard.today_dues_summary|dashboard.income_expense_kpis|dashboard.charts|dashboard.insights|notifications.view');
    Route::post('/notifications/mark-read', [NotificationController::class, 'markAsRead'])->middleware('permission:notifications.view');

    Route::get('export/{listType}', [ListImportExportController::class, 'export'])->middleware('permission:data.export');
    Route::post('import/{listType}', [ListImportExportController::class, 'import'])->middleware('permission:data.import');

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
    Route::get('/depot/profile', [GeneralController::class, 'depotProfile'])->middleware('permission:settings.view|settings.depot_profile');
    Route::put('/depot/profile/update', [GeneralController::class, 'depotUpdateProfile'])->middleware('permission:settings.depot_profile');


    // Loan Management Routes
    Route::get('/loan-list', [LoanController::class, 'loanList'])->middleware('permission:loans.view|loans.payment');
    Route::post('/loan-schedule-preview', [LoanController::class, 'previewSchedule'])->middleware('permission:loans.view|loans.create');
    Route::post('/loan-store', [LoanController::class, 'loanStore'])->middleware('permission:loans.create');
    Route::get('/loan-show/{id}', [LoanController::class, 'loanShow'])->middleware('permission:loans.view|loans.edit');
    Route::put('/loan-update/{id}', [LoanController::class, 'loanUpdate'])->middleware('permission:loans.edit');
    Route::delete('/loan-delete/{id}', [LoanController::class, 'loanDestroy'])->middleware('permission:loans.delete');
    Route::post('private-loan-interest/{id}', [LoanController::class, 'generatePrivateInvestorLoanInterest'])->middleware('permission:loans.interest_generate');
    Route::post('all-private-loan-interest', [LoanController::class, 'generateAllPrivateInvestorLoanInterest'])->middleware('permission:loans.interest_generate');
    Route::get('/loan-ledger-show', [LoanController::class, 'ledgerShow'])->middleware('permission:loans.view');
    Route::post('/loan-payment-store', [LoanController::class, 'storePayment'])->middleware('permission:loans.payment');
    Route::post('/loan-payment-update/{id}', [LoanController::class, 'updatePayment'])->middleware('permission:loan_ledger.edit');
    Route::delete('/loan-ledger-delete/{id}', [LoanController::class, 'destroyLedger'])->middleware('permission:loan_ledger.delete');
    Route::get('/loan-payment-details/{id}', [LoanController::class, 'showPaymentDetails'])->middleware('permission:loan_ledger.edit|loans.view');
    Route::post('/loan-accrue/{id}', [LoanController::class, 'accrueMonth'])->middleware('permission:loans.interest_generate');
    Route::post('/loan-charge/{id}', [LoanController::class, 'addCharge'])->middleware('permission:loans.settle_renew');
    Route::post('/loan-top-up/{id}', [LoanController::class, 'topUp'])->middleware('permission:loans.settle_renew');
    Route::post('/loan-renew/{id}', [LoanController::class, 'renew'])->middleware('permission:loans.settle_renew');
    Route::post('/loan-rate-change/{id}', [LoanController::class, 'rateChange'])->middleware('permission:loans.settle_renew');
    Route::post('/loan-settle/{id}', [LoanController::class, 'settle'])->middleware('permission:loans.settle_renew');
    Route::get('/loan-history/{id}', [LoanController::class, 'loanHistory'])->middleware('permission:loans.view|loans.performance');
    Route::get('/loan-schedule-pdf/{id}', [LoanController::class, 'schedulePdf'])->middleware('permission:loans.view|loans.performance');
    Route::get('/loan-closure-certificate-pdf/{id}', [LoanController::class, 'closureCertificatePdf'])->middleware('permission:loans.view|loans.settle_renew');


    // Product Routes
    Route::get('/product-list', [ProductController::class, 'index'])->middleware('permission:products.view|products.report_stock|products.report_price|products.report_movement|products.report_bonus|products.report_damage|products.report_performance|sales.create|sales_return.create|purchase.create|purchase_return.create|reports.date_wise_sales|reports.invoice_wise_sales|reports.customer_product|reports.supplier_customer|reports.pricing|reports.profit_margin');
    Route::get('/product-show/{id}', [ProductController::class, 'show'])->middleware('permission:products.view|products.edit');
    Route::post('/product-store', [ProductController::class, 'store'])->middleware('permission:products.create');
    Route::post('/product-update/{id}', [ProductController::class, 'update'])->middleware('permission:products.edit');
    Route::delete('/product-delete/{id}', [ProductController::class, 'destroy'])->middleware('permission:products.delete');
    Route::get('/reports/product-price', [ProductController::class, 'getProductPriceReport'])->middleware('permission:products.report_price|reports.pricing|reports.profit_margin');
    Route::get('/reports/product-movement', [ProductController::class, 'getProductMovementReport'])->middleware('permission:products.report_movement');
    Route::get('/reports/product-stock', [ProductController::class, 'productStockReport'])->middleware('permission:products.report_stock|reports.pricing|reports.profit_margin');
    Route::get('/reports/bonus-tracking', [ProductController::class, 'getBonusTrackingReport'])->middleware('permission:products.report_bonus');
    Route::get('/reports/damage-tracking', [ProductController::class, 'getDamageTrackingReport'])->middleware('permission:products.report_damage');
    Route::get('/reports/product-performance', [ProductController::class, 'getPerformanceReport'])->middleware('permission:products.report_performance');

    // Employee Routes
    Route::get('/employee-list', [EmployeeController::class, 'index'])->middleware('permission:employees.view|employees.edit|attendance.manage|attendance.report|salary.generate|salary.pay|employee_ledger.view');
    Route::post('/employee-store', [EmployeeController::class, 'store'])->middleware('permission:employees.create');
    Route::get('/employee-show/{id}', [EmployeeController::class, 'show'])->middleware('permission:employees.view|employees.edit');
    Route::put('/employee-update/{id}', [EmployeeController::class, 'update'])->middleware('permission:employees.edit');
    Route::delete('/employee-delete/{id}', [EmployeeController::class, 'destroy'])->middleware('permission:employees.delete');
    Route::post('/single-employee-salary-generate', [EmployeeController::class, 'generateSingleSalary'])->middleware('permission:salary.generate');
    Route::post('/all-employee-salary-generate', [EmployeeController::class, 'generateAllSalary'])->middleware('permission:salary.generate');
    Route::get('/employee-list-ledger', [EmployeeController::class, 'employeeListLedger'])->middleware('permission:employee_ledger.view|salary.pay');
    Route::get('/employee-ledger-show', [EmployeeController::class, 'ledgerShow'])->middleware('permission:employee_ledger.view');
    Route::post('/employee-salary-pay', [EmployeeController::class, 'paySalary'])->middleware('permission:salary.pay');
    Route::post('/employee-salary-update/{id}', [EmployeeController::class, 'updateSalary'])->middleware('permission:employee_ledger.edit');
    Route::delete('/employee-ledger-delete/{id}', [EmployeeController::class, 'destroyLedger'])->middleware('permission:employee_ledger.delete');
    Route::get('/employee-salary-details/{id}', [EmployeeController::class, 'showSalaryDetails'])->middleware('permission:employee_ledger.edit|employee_ledger.view');
    Route::get('/employee-current-balance/{id}', [EmployeeController::class, 'getCurrentBalance'])->middleware('permission:salary.pay|employee_ledger.view|employee_ledger.edit');
    Route::get('/employee-monthly-summary', [EmployeeController::class, 'monthlySummary'])->middleware('permission:salary.pay|salary.generate|employee_ledger.view');
    Route::get('/employee-salary-memo', [EmployeeController::class, 'salaryMemoPdf'])->middleware('permission:salary.pay|salary.generate|employee_ledger.view');
    Route::get('/employee-analysis/{id}', [EmployeeAnalysisController::class, 'analysis'])->middleware('permission:employees.performance');
    Route::get('/employee-commission-leaderboard', [EmployeeAnalysisController::class, 'leaderboard'])->middleware('permission:employees.performance');

    // Employee Attendance Routes
    Route::get('/employee-attendance', [EmployeeAttendanceController::class, 'index'])->middleware('permission:attendance.manage|attendance.report');
    Route::post('/employee-attendance-store', [EmployeeAttendanceController::class, 'store'])->middleware('permission:attendance.manage');
    Route::get('/employee-attendance-monthly-report', [EmployeeAttendanceController::class, 'monthlyReport'])->middleware('permission:attendance.report');

    // Supplier Routes
    Route::get('/supplier-list', [SupplierController::class, 'index'])->middleware('permission:suppliers.view|supplier_payment.create|supplier_adjustment.create|supplier_ledger.view|products.create|products.edit|products.report_performance|purchase.create|purchase.view|purchase_return.create|purchase_return.view|reports.supplier_customer');
    Route::get('/supplier-list-pdf', [SupplierController::class, 'printList'])->middleware('permission:suppliers.view');
    Route::post('/supplier-store', [SupplierController::class, 'store'])->middleware('permission:suppliers.create');
    Route::get('/supplier-show/{id}', [SupplierController::class, 'show'])->middleware('permission:suppliers.view|suppliers.edit');
    Route::put('/supplier-update/{id}', [SupplierController::class, 'update'])->middleware('permission:suppliers.edit');
    Route::delete('/supplier-delete/{id}', [SupplierController::class, 'destroy'])->middleware('permission:suppliers.delete');
    Route::post('/supplier-ledger-payment', [SupplierController::class, 'payment'])->middleware('permission:supplier_payment.create');
    Route::post('/supplier-ledger-adjustment', [SupplierController::class, 'adjustment'])->middleware('permission:supplier_adjustment.create');
    Route::get('/supplier-ledger-show', [SupplierController::class, 'ledgerShow'])->middleware('permission:supplier_ledger.view');
    Route::get('ledgerSupplier', [SupplierController::class, 'ledgerSupplier'])->middleware('permission:supplier_ledger.view');
    Route::get('/supplier-balance', [SupplierController::class, 'getBalance'])->middleware('permission:supplier_payment.create|supplier_adjustment.create|supplier_ledger.view|supplier_ledger.edit|purchase.create|purchase_return.create');
    Route::get('/supplier-payment-details/{id}', [SupplierController::class, 'getPaymentDetails'])->middleware('permission:supplier_ledger.edit|supplier_ledger.view');
    Route::post('/supplier-payment-update/{id}', [SupplierController::class, 'updatePayment'])->middleware('permission:supplier_ledger.edit');
    Route::post('/supplier-adjustment-update/{id}', [SupplierController::class, 'updateAdjustment'])->middleware('permission:supplier_ledger.edit');
    Route::delete('/supplier-ledger-delete/{id}', [SupplierController::class, 'destroyLedger'])->middleware('permission:supplier_ledger.delete');
    Route::get('/supplier-performance/summary', [PartyPerformanceController::class, 'supplierSummary'])->middleware('permission:suppliers.performance');
    Route::get('/supplier-performance/overview', [PartyPerformanceController::class, 'supplierOverview'])->middleware('permission:suppliers.performance');
    Route::get('/supplier-performance/{id}', [PartyPerformanceController::class, 'supplierShow'])->middleware('permission:suppliers.performance');

    // Customer Routes
    Route::get('/customer-list', [CustomerController::class, 'index'])->middleware('permission:customers.view|customer_collection.create|customer_adjustment.create|customer_ledger.view|sales.create|sales.view|sales_return.create|sales_return.view|reports.customer_product|reports.supplier_customer|reports.customer_profit');
    Route::get('/customer-list-pdf', [CustomerController::class, 'printList'])->middleware('permission:customers.view');
    Route::post('/customer-store', [CustomerController::class, 'store'])->middleware('permission:customers.create');
    Route::get('/customer-show/{id}', [CustomerController::class, 'show'])->middleware('permission:customers.view|customers.edit');
    Route::put('/customer-update/{id}', [CustomerController::class, 'update'])->middleware('permission:customers.edit');
    Route::delete('/customer-delete/{id}', [CustomerController::class, 'destroy'])->middleware('permission:customers.delete');
    Route::post('/customer-ledger-collection', [CustomerController::class, 'collection'])->middleware('permission:customer_collection.create');
    Route::post('/customer-ledger-adjustment', [CustomerController::class, 'adjustment'])->middleware('permission:customer_adjustment.create');
    Route::get('/customer-ledger', [CustomerController::class, 'ledger'])->middleware('permission:customer_ledger.view');
    Route::get('/customer-ledger-show', [CustomerController::class, 'ledgerShow'])->middleware('permission:customer_ledger.view');
    Route::get('ledgerCustomer', [CustomerController::class, 'ledgerCustomer'])->middleware('permission:customer_ledger.view');
    Route::get('/customer-balance', [CustomerController::class, 'getBalance'])->middleware('permission:customer_collection.create|customer_adjustment.create|customer_ledger.view|customer_ledger.edit|sales.create|sales_return.create');
    Route::get('/customer-collection-details/{id}', [CustomerController::class, 'getCollectionDetails'])->middleware('permission:customer_ledger.edit|customer_ledger.view');
    Route::post('/customer-collection-update/{id}', [CustomerController::class, 'updateCollection'])->middleware('permission:customer_ledger.edit');
    Route::post('/customer-adjustment-update/{id}', [CustomerController::class, 'updateAdjustment'])->middleware('permission:customer_ledger.edit');
    Route::delete('/customer-ledger-delete/{id}', [CustomerController::class, 'destroyLedger'])->middleware('permission:customer_ledger.delete');
    Route::get('/customer-performance/summary', [PartyPerformanceController::class, 'customerSummary'])->middleware('permission:customers.performance');
    Route::get('/customer-performance/overview', [PartyPerformanceController::class, 'customerOverview'])->middleware('permission:customers.performance');
    Route::get('/customer-performance/{id}', [PartyPerformanceController::class, 'customerShow'])->middleware('permission:customers.performance');

    // Role Routes
    Route::get('/role-list', [RoleController::class, 'index']);
    Route::post('/role-store', [RoleController::class, 'store']);
    Route::get('/role-show/{id}', [RoleController::class, 'show']);
    Route::put('/role-update/{id}', [RoleController::class, 'update']);
    Route::delete('/role-delete/{id}', [RoleController::class, 'destroy']);

    // Purchase flow
    Route::get('/purchase-list', [PurchaseController::class, 'index'])->middleware('permission:purchase.view');
    Route::get('/purchase-create', [PurchaseController::class, 'purchaseCreate'])->middleware('permission:purchase.create');
    Route::post('/purchase-store', [PurchaseController::class, 'store'])->middleware('permission:purchase.create');
    Route::get('/purchase-edit-data/{id}', [PurchaseController::class, 'editData'])->middleware('permission:purchase.edit');
    Route::put('/purchase-update/{id}', [PurchaseController::class, 'update'])->middleware('permission:purchase.edit');
    Route::get('/purchase-invoice-data/{id}', [PurchaseController::class, 'invoiceData'])->middleware('permission:purchase.view|purchase.create|purchase.invoice_pdf');
    Route::get('/purchase-invoice-pdf/{invoice_no}', [PurchaseController::class, 'downloadPdf'])->middleware('permission:purchase.invoice_pdf');

    // Purchase Return flow
    Route::get('/purchase-return-list', [PurchaseController::class, 'returnIndex'])->middleware('permission:purchase_return.view');
    Route::get('/purchase-return-create', [PurchaseController::class, 'purchaseReturnCreate'])->middleware('permission:purchase_return.create');
    Route::post('/purchase-return-store', [PurchaseController::class, 'returnStore'])->middleware('permission:purchase_return.create');
    Route::get('/purchase-return-edit-data/{id}', [PurchaseController::class, 'returnEditData'])->middleware('permission:purchase_return.edit');
    Route::put('/purchase-return-update/{id}', [PurchaseController::class, 'returnUpdate'])->middleware('permission:purchase_return.edit');
    Route::get('/purchase-return-invoice-data/{id}', [PurchaseController::class, 'returnInvoiceData'])->middleware('permission:purchase_return.view|purchase_return.create|purchase_return.invoice_pdf');
    Route::get('/purchase-return-invoice-pdf/{invoice_no}', [PurchaseController::class, 'returnDownloadPdf'])->middleware('permission:purchase_return.invoice_pdf');

    // Sale flow
    Route::get('/sale-list', [SalesController::class, 'index'])->middleware('permission:sales.view');
    Route::get('/sale-create', [SalesController::class, 'salesCreate'])->middleware('permission:sales.create');
    Route::post('/sale-store', [SalesController::class, 'store'])->middleware('permission:sales.create');
    Route::get('/sale-edit-data/{id}', [SalesController::class, 'editData'])->middleware('permission:sales.edit');
    Route::put('/sale-update/{id}', [SalesController::class, 'update'])->middleware('permission:sales.edit');
    Route::get('/sale-invoice-pdf/{invoice_no}', [SalesController::class, 'downloadPdf'])->middleware('permission:sales.invoice_pdf');

    // sales return
    Route::get('/sales-return-list', [SalesController::class, 'returnIndex'])->middleware('permission:sales_return.view');
    Route::get('/sales-return-create', [SalesController::class, 'returnCreate'])->middleware('permission:sales_return.create');
    Route::post('/sales-return-store', [SalesController::class, 'returnStore'])->middleware('permission:sales_return.create');
    Route::get('/sales-return-edit-data/{id}', [SalesController::class, 'returnEditData'])->middleware('permission:sales_return.edit');
    Route::put('/sales-return-update/{id}', [SalesController::class, 'returnUpdate'])->middleware('permission:sales_return.edit');
    Route::get('/sales-return-invoice-data/{id}', [SalesController::class, 'returnInvoiceData'])->middleware('permission:sales_return.view|sales_return.create|sales_return.invoice_pdf');
    Route::get('/sales-return-invoice-pdf/{invoice_no}', [SalesController::class, 'returnDownloadPdf'])->middleware('permission:sales_return.invoice_pdf');

    // Ledger and Reports
    Route::get('/monthly-yearly-profit-report', [LedgerController::class, 'monthlyYearlyProfitReport'])->middleware('permission:reports.monthly_profit');
    Route::get('/due-report/{type}', [LedgerController::class, 'dueReport'])->middleware('permission:reports.due_customer_supplier|reports.due_loan_employee');
    Route::get('/ledger-print', [LedgerController::class, 'print'])->middleware('permission:customer_ledger.view|supplier_ledger.view|employee_ledger.view|loans.view');
    Route::get('/customer-product-performance-report', [SalePurchaseReportController::class, 'customerProductPerformanceReport'])->middleware('permission:reports.customer_product');
    Route::get('/supplier-customer-performance-report', [SalePurchaseReportController::class, 'supplierCustomerPerformanceReport'])->middleware('permission:reports.supplier_customer');
    Route::get('/date-wise-product-sales-report', [SalePurchaseReportController::class, 'dateWiseSalesReport'])->middleware('permission:reports.date_wise_sales');
    Route::get('/date-invoice-wise-sales-report', [SalePurchaseReportController::class, 'dateInvoiceWiseSalesReport'])->middleware('permission:reports.invoice_wise_sales');
    Route::get('/customer-profit-report', [SalePurchaseReportController::class, 'customerProfitReport'])->middleware('permission:reports.customer_profit');
    Route::get('/executive-analytics', [ExecutiveAnalyticsController::class, 'summary'])->middleware('permission:reports.monthly_profit|reports.profit_margin');
    Route::get('/loan-survival', [ExecutiveAnalyticsController::class, 'survival'])->middleware('permission:loans.performance');
    Route::get('/loan-survival-pdf', [ExecutiveAnalyticsController::class, 'survivalPdf'])->middleware('permission:loans.performance');

    // daily transactions flow
    Route::get('/daily-transactions', [DailyTransactionController::class, 'index'])->middleware('permission:daily_transaction.view');
    Route::post('/daily-transaction-income', [DailyTransactionController::class, 'store'])->middleware('permission:daily_transaction.create');
    Route::post('/daily-transaction-expense', [DailyTransactionController::class, 'store'])->middleware('permission:daily_transaction.create');
    Route::get('/daily-transaction/{id}', [DailyTransactionController::class, 'show'])->middleware('permission:daily_transaction.view|daily_transaction.edit');
    Route::put('/daily-transaction/{id}', [DailyTransactionController::class, 'update'])->middleware('permission:daily_transaction.edit');
    Route::delete('/daily-transaction/{id}', [DailyTransactionController::class, 'destroy'])->middleware('permission:daily_transaction.delete');
    Route::get('daily-transaction-report', [DailyTransactionController::class, 'report'])->middleware('permission:daily_transaction.report');
    Route::get('/daily-transaction-opening-balances', [DailyTransactionController::class, 'getOpeningBalances'])->middleware('permission:daily_transaction.view|daily_transaction.opening_bank_balance');
    Route::put('/daily-transaction-opening-balances', [DailyTransactionController::class, 'updateOpeningBalances'])->middleware('permission:daily_transaction.opening_bank_balance');
    Route::post('/daily-transactions/contra-transfer', [DailyTransactionController::class, 'contraTransfer'])->middleware('permission:daily_transaction.create');
    Route::get('/daily-transactions/form-options', [DailyTransactionController::class, 'formOptions'])->middleware('permission:daily_transaction.view|daily_transaction.create');
    Route::post('/daily-transactions/preview-impact', [DailyTransactionController::class, 'previewImpact'])->middleware('permission:daily_transaction.view|daily_transaction.create');
    Route::post('/daily-transactions/linked-voucher', [DailyTransactionController::class, 'storeLinkedVoucher'])->middleware('permission:daily_transaction.create');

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
    Route::get('/super-admin/depots/{depotId}/payments', [SuperAdminDashboardController::class, 'paymentHistory']);
    Route::put('/super-admin/depots/{depotId}/subscription-dates', [SuperAdminDashboardController::class, 'updateDates']);
    Route::get('/super-admin/subscription-payments/{paymentId}/memo-pdf', [SuperAdminDashboardController::class, 'memoPdf']);

    Route::post('/checkPass', [AuthController::class, 'checkPass'])->middleware('throttle:password-check');
    Route::get('/checkStatus', [AuthController::class, 'checkStatus']);
    Route::post('/logout', [AuthController::class, 'logout']);




    // Login as depot (super admin only)
    Route::post('/login-as-depot/{depotId}', [AuthController::class, 'loginAsDepot']);
    Route::post('/return-to-admin', [AuthController::class, 'returnToAdmin']);
});

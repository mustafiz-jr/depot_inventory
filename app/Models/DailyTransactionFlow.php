<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DailyTransactionFlow extends Model
{
    use HasFactory;

    protected $table = 'daily_transaction_flows';

    public const PAYMENT_METHODS = [
        'cash',
        'bank',
        'mobile_bank',
    ];

    public const INCOME_CATEGORIES = [
        'Customer Collection',
        'Loan Taking',
        'Others Collection',
    ];

    public const EXPENSE_CATEGORIES = [
        'Supplier Payment',
        'Employee Salary',
        'Advance Pay to Employee',
        'Transport Fee',
        'Vehicle Service',
        'Office Expense',
        'Hospitality Bill',
        'Food Expenses',
        'House Rent',
        'Electricity Bill',
        'Internet Bill',
        'Others Expense',
    ];

    /**
     * Regular / fixed (and semi-fixed) business expense categories.
     */
    public const FIXED_COST_CATEGORIES = [
        'House Rent',
        'Employee Salary',
        'Internet Bill',
        'Electricity Bill',
    ];

    /**
     * Cash-flow categories excluded from Profit & Loss running costs to avoid
     * double counting with product cost (COGS), balance-sheet items, or transfers.
     */
    public const NON_OPEX_EXPENSE_CATEGORIES = [
        'Supplier Payment',
        'supplier_payment',
        'customer_adjustment',
        'supplier_adjustment',
        'loan_payment',
        'loan_creation',
        'employee_payment',
        'Advance Pay to Employee',
        'Bank Deposit',
        'Bank Withdraw',
    ];

    protected $fillable = [
        'depot_id',
        'date',
        'type',
        'payment_method',
        'transfer_group_id',
        'amount',
        'category',
        'reference_no',
        'note',
    ];

    protected $casts = [
        'date' => 'date:Y-m-d',
        'amount' => 'decimal:2',
    ];

    public function depot()
    {
        return $this->belongsTo(Depot::class);
    }
}

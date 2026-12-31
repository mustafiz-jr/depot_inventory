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
        'Loan Payment',
        'loan_creation',
        'employee_payment',
        'Advance Pay to Employee',
        'Owner Drawings',
        'owner_drawings',
        'Product Sale Advance (Non-Cash)',
        'Bank Deposit',
        'Bank Withdraw',
    ];

    protected $fillable = [
        'depot_id',
        'date',
        'type',
        'flow_kind',
        'payment_method',
        'payment_channel',
        'bank_name',
        'cheque_no',
        'cheque_date',
        'cheque_status',
        'transaction_ref',
        'handled_by_employee_id',
        'handled_by_user_id',
        'transfer_group_id',
        'source_type',
        'source_id',
        'is_linked',
        'affects_cash_balance',
        'amount',
        'category',
        'system_category_key',
        'reference_no',
        'note',
    ];

    protected $casts = [
        'date' => 'date:Y-m-d',
        'cheque_date' => 'date:Y-m-d',
        'amount' => 'decimal:2',
        'is_linked' => 'boolean',
        'affects_cash_balance' => 'boolean',
    ];

    public function depot()
    {
        return $this->belongsTo(Depot::class);
    }

    public function handledByEmployee()
    {
        return $this->belongsTo(Employee::class, 'handled_by_employee_id');
    }

    public function handledByUser()
    {
        return $this->belongsTo(User::class, 'handled_by_user_id');
    }
}

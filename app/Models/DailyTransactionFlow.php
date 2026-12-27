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
        'Bank Withdraw',
        'Loan Taking',
        'Others Collection',
    ];

    public const EXPENSE_CATEGORIES = [
        'Supplier Payment',
        'Bank Deposit',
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

    protected $fillable = [
        'depot_id',
        'date',
        'type',
        'payment_method',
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

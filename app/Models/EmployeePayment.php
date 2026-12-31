<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EmployeePayment extends Model
{
    protected $fillable = [
        'employee_id', 'depot_id', 'month', 'base_salary', 'bonus', 'deduction', 'net_salary',
        'payment_date', 'payment_type', 'payment_channel', 'transaction_ref',
        'daily_transaction_id', 'status', 'note',
    ];


    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function dailyTransaction(): BelongsTo
    {
        return $this->belongsTo(DailyTransactionFlow::class, 'daily_transaction_id');
    }

    public function ledgers(): HasMany
    {
        return $this->hasMany(EmployeeLedger::class, 'salary_id');
    }
}

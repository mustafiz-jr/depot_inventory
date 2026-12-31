<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class EmployeeLedger extends Model
{
    protected $fillable = [
        'employee_id', 'depot_id', 'reference_no', 'salary_id', 'description', 'debit', 'credit', 'date',
    ];


    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function salary(): BelongsTo
    {
        return $this->belongsTo(EmployeePayment::class, 'salary_id');
    }

    public function attendance(): HasOne
    {
        return $this->hasOne(EmployeeAttendance::class, 'ledger_id');
    }
}

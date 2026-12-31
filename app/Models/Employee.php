<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Employee extends Model
{

    protected $fillable = [
        'depot_id', 'name', 'designation', 'phone', 'email', 'address',
        'joining_date', 'salary', 'salary_type', 'commission_rate',
        'mandatory_fridays_per_month', 'salary_mode', 'status',
    ];

    protected $casts = [
        'commission_rate' => 'decimal:2',
        'mandatory_fridays_per_month' => 'integer',
    ];


    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function salaries(): HasMany
    {
        return $this->hasMany(EmployeePayment::class);
    }

    public function ledgers(): HasMany
    {
        return $this->hasMany(EmployeeLedger::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(EmployeeAttendance::class);
    }

    public function salaryHistories(): HasMany
    {
        return $this->hasMany(EmployeeSalaryHistory::class);
    }

    public function salarySnapshots(): HasMany
    {
        return $this->hasMany(EmployeeSalarySnapshot::class);
    }

    public function commissionAdjustments(): HasMany
    {
        return $this->hasMany(EmployeeCommissionAdjustment::class);
    }

    public function assignedSales(): HasMany
    {
        return $this->hasMany(Sale::class, 'sales_by_employee_id');
    }

    public function collections(): HasMany
    {
        return $this->hasMany(CustomerLedger::class, 'collected_by_employee_id');
    }
}

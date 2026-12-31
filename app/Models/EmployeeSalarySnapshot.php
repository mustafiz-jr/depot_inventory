<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeSalarySnapshot extends Model
{
    protected $fillable = [
        'depot_id',
        'employee_id',
        'payment_id',
        'year_month',
        'salary_type',
        'base_salary',
        'daily_rate',
        'commission_rate',
        'mandatory_fridays',
        'attendance_summary_json',
        'gross_sale',
        'sales_return',
        'net_sale',
        'calculated_salary',
        'commission_adjustment',
        'ta_da_amount',
        'total_collection',
        'collection_breakdown_json',
        'collection_efficiency_pct',
        'efficiency_status',
        'is_paid_locked',
        'generated_by',
        'generated_at',
    ];

    protected $casts = [
        'base_salary' => 'decimal:2',
        'daily_rate' => 'decimal:2',
        'commission_rate' => 'decimal:2',
        'mandatory_fridays' => 'integer',
        'attendance_summary_json' => 'array',
        'gross_sale' => 'decimal:2',
        'sales_return' => 'decimal:2',
        'net_sale' => 'decimal:2',
        'calculated_salary' => 'decimal:2',
        'commission_adjustment' => 'decimal:2',
        'ta_da_amount' => 'decimal:2',
        'total_collection' => 'decimal:2',
        'collection_breakdown_json' => 'array',
        'collection_efficiency_pct' => 'decimal:2',
        'is_paid_locked' => 'boolean',
        'generated_at' => 'datetime',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(EmployeePayment::class, 'payment_id');
    }

    public function generatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'generated_by');
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeCommissionAdjustment extends Model
{
    protected $fillable = [
        'depot_id',
        'employee_id',
        'source_month',
        'target_month',
        'sale_id',
        'invoice_no',
        'old_sales_by_employee_id',
        'new_sales_by_employee_id',
        'net_sale_delta',
        'commission_rate_used',
        'adjustment_amount',
        'reason',
        'adjusted_by',
        'is_applied',
        'applied_payment_id',
    ];

    protected $casts = [
        'net_sale_delta' => 'decimal:2',
        'commission_rate_used' => 'decimal:2',
        'adjustment_amount' => 'decimal:2',
        'is_applied' => 'boolean',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    public function oldSalesByEmployee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'old_sales_by_employee_id');
    }

    public function newSalesByEmployee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'new_sales_by_employee_id');
    }

    public function adjustedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'adjusted_by');
    }

    public function appliedPayment(): BelongsTo
    {
        return $this->belongsTo(EmployeePayment::class, 'applied_payment_id');
    }
}

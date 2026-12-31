<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LoanSchedule extends Model
{
    protected $fillable = [
        'depot_id',
        'loan_id',
        'installment_no',
        'due_date',
        'accrual_month',
        'opening_principal',
        'expected_principal',
        'expected_interest',
        'expected_charge',
        'expected_total',
        'paid_principal',
        'paid_interest',
        'paid_charge',
        'paid_total',
        'status',
        'paid_at',
        'note',
    ];

    protected $casts = [
        'due_date' => 'date:Y-m-d',
        'paid_at' => 'date:Y-m-d',
        'opening_principal' => 'decimal:2',
        'expected_principal' => 'decimal:2',
        'expected_interest' => 'decimal:2',
        'expected_charge' => 'decimal:2',
        'expected_total' => 'decimal:2',
        'paid_principal' => 'decimal:2',
        'paid_interest' => 'decimal:2',
        'paid_charge' => 'decimal:2',
        'paid_total' => 'decimal:2',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(LoanPayment::class, 'schedule_id');
    }
}

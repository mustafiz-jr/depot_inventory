<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoanLedger extends Model
{
    protected $fillable = [
        'loan_id', 'depot_id', 'payment_id', 'reference_no', 'entry_type',
        'date', 'debit', 'credit',
        'principal_delta', 'interest_delta', 'charge_delta',
        'accrual_month', 'accrual_unique_key', 'reference_note',
    ];

    protected $casts = [
        'date' => 'date:Y-m-d',
        'debit' => 'decimal:2',
        'credit' => 'decimal:2',
        'principal_delta' => 'decimal:2',
        'interest_delta' => 'decimal:2',
        'charge_delta' => 'decimal:2',
    ];

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(LoanPayment::class);
    }

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }
}

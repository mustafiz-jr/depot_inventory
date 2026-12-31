<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class LoanPayment extends Model
{
    protected $fillable = [
        'loan_id', 'schedule_id', 'depot_id', 'amount', 'principal_paid', 'interest_paid', 'charge_paid',
        'paid_at', 'payment_method', 'payment_channel', 'transaction_ref',
        'daily_transaction_id', 'note',
    ];

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(LoanSchedule::class, 'schedule_id');
    }

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function dailyTransaction(): BelongsTo
    {
        return $this->belongsTo(DailyTransactionFlow::class, 'daily_transaction_id');
    }

    public function ledgerEntry(): HasOne
    {
        return $this->hasOne(LoanLedger::class, 'payment_id');
    }
}

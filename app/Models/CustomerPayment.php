<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomerPayment extends Model
{
    protected $fillable = [
        'depot_id', 'customer_id', 'transaction_type', 'payment_date',
        'payment_method', 'payment_channel', 'transaction_ref',
        'daily_transaction_id', 'amount', 'approved_by', 'note',
    ];


    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function dailyTransaction(): BelongsTo
    {
        return $this->belongsTo(DailyTransactionFlow::class, 'daily_transaction_id');
    }

    public function ledger()
    {
        return $this->hasOne(CustomerLedger::class, 'payment_id')
            ->where('type', 'payment');
    }
}

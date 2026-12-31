<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupplierPayment extends Model
{
    protected $fillable = [
        'depot_id', 'supplier_id', 'transaction_type', 'payment_date',
        'payment_method', 'payment_channel', 'transaction_ref',
        'daily_transaction_id', 'amount', 'approved_by', 'approved_at', 'note',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function dailyTransaction(): BelongsTo
    {
        return $this->belongsTo(DailyTransactionFlow::class, 'daily_transaction_id');
    }

    public function ledger()
    {
        return $this->hasOne(SupplierLedger::class, 'payment_id')
            ->where('type', 'payment');
    }
}

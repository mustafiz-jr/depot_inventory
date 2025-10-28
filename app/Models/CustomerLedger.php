<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomerLedger extends Model
{
    protected $guarded = [];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function reference()
    {
        return match ($this->type) {
            'sale' => Sale::find($this->reference_id),
            'payment' => CustomerPayment::find($this->reference_id),
            'return' => SalesReturn::find($this->reference_id),
        };
    }
}

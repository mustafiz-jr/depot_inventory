<?php

namespace App\Models;

use Faker\Provider\Payment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use App\Models\Depot;
use App\Models\CustomerPayment;

class CustomerLedger extends Model
{
    protected $guarded = [];

    protected $casts = [
        'type' => 'string',
    ];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }
    public function payment()
    {
        return $this->belongsTo(CustomerPayment::class, 'payment_id');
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

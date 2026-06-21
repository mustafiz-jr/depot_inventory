<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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

  
    public function sale()
    {
        return $this->belongsTo(Sale::class, 'reference_no', 'invoice_no');
    }

   
    public function salesReturn()
    {
        return $this->belongsTo(SalesReturn::class, 'reference_no', 'return_invoice_no');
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

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomerLedger extends Model
{
    protected $fillable = [
        'depot_id', 'customer_id', 'type', 'reference_no', 'payment_id',
        'collected_by_employee_id', 'collection_method', 'date', 'debit', 'credit',
    ];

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

    public function collectedByEmployee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'collected_by_employee_id');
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

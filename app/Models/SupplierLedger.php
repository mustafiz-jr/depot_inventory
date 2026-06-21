<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupplierLedger extends Model
{
    protected $guarded = [];

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function payment()
    {
        return $this->belongsTo(SupplierPayment::class, 'payment_id');
    }


    public function purchase()
    {
        return $this->belongsTo(Purchase::class, 'reference_no', 'invoice_no');
    }


    public function purchaseReturn()
    {
        return $this->belongsTo(PurchaseReturn::class, 'reference_no', 'return_invoice_no');
    }

    public function reference()
    {
        switch ($this->type) {
            case 'purchase':
                return $this->belongsTo(Purchase::class, 'reference_no');
            case 'return':
                return $this->belongsTo(PurchaseReturn::class, 'reference_no');
            case 'payment':
                return $this->belongsTo(SupplierPayment::class, 'reference_no');
        }
    }
}

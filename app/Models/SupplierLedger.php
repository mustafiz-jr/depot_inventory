<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupplierLedger extends Model
{
    protected $fillable = [
        'depot_id', 'supplier_id', 'type', 'reference_no', 'payment_id', 'date', 'debit', 'credit',
    ];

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
        return match ($this->type) {
            'purchase' => Purchase::where('invoice_no', $this->reference_no)->first(),
            'return'   => PurchaseReturn::where('return_invoice_no', $this->reference_no)->first(),
            'payment'  => SupplierPayment::where('reference_no', $this->reference_no)->first(),
            default    => null,
        };
    }
}

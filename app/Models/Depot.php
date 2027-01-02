<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Depot extends Model
{
    protected $fillable = [
        'name', 'username', 'owner_name', 'phone', 'address', 'logo', 'status',
        'opening_bank_balance', 'opening_mobile_bank_balance', 'opening_cash_balance',
        'accounting_spine_cutoff_date',
        'deactivation_scheduled_at',
    ];

    protected $appends = ['logo_url'];

    public function getLogoUrlAttribute(): ?string
    {
        if (empty($this->logo)) {
            return null;
        }
        return asset($this->logo);
    }

    protected $casts = [
        'opening_bank_balance' => 'decimal:2',
        'opening_mobile_bank_balance' => 'decimal:2',
        'opening_cash_balance' => 'decimal:2',
        'accounting_spine_cutoff_date' => 'date:Y-m-d',
    ];

    public function scopeActive($query)
    {
        return $query->where('status', 1);
    }

    public function isActive(): bool
    {
        return (bool) $this->status;
    }

    public function subscription()
    {
        return $this->hasOne(DepotSubscription::class);
    }

    public function user()
    {
        return $this->hasOne(User::class);
    }

    public function customers(): HasMany
    {
        return $this->hasMany(Customer::class);
    }

    public function suppliers(): HasMany
    {
        return $this->hasMany(Supplier::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function purchases(): HasMany
    {
        return $this->hasMany(Purchase::class);
    }

    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    public function purchaseReturns(): HasMany
    {
        return $this->hasMany(PurchaseReturn::class);
    }

    public function salesReturns(): HasMany
    {
        return $this->hasMany(SalesReturn::class);
    }

    public function supplierLedgers(): HasMany
    {
        return $this->hasMany(SupplierLedger::class);
    }

    public function customerLedgers(): HasMany
    {
        return $this->hasMany(CustomerLedger::class);
    }

    public function supplierPayments(): HasMany
    {
        return $this->hasMany(SupplierPayment::class);
    }

    public function customerPayments(): HasMany
    {
        return $this->hasMany(CustomerPayment::class);
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class);
    }

    public function mailLogs(): HasMany
    {
        return $this->hasMany(MailLog::class);
    }

    public function employees(): HasMany
    {
        return $this->hasMany(Employee::class);
    }

    public function employeeSalaries(): HasMany
    {
        return $this->hasMany(EmployeePayment::class);
    }

    public function loans(): HasMany
    {
        return $this->hasMany(Loan::class);
    }

    public function loanPayments(): HasMany
    {
        return $this->hasMany(LoanPayment::class);
    }
}

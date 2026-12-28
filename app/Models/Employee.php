<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Employee extends Model
{

    protected $guarded = [];

    protected $casts = [
        'mandatory_fridays_per_month' => 'integer',
    ];


    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function salaries(): HasMany
    {
        return $this->hasMany(EmployeePayment::class);
    }

    public function ledgers(): HasMany
    {
        return $this->hasMany(EmployeeLedger::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(EmployeeAttendance::class);
    }
}

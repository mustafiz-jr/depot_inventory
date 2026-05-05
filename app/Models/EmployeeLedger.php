<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeLedger extends Model
{
    protected $guarded = [];


    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function salary(): BelongsTo
    {
        return $this->belongsTo(EmployeePayment::class, 'salary_id');
    }
}

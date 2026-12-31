<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeAttendance extends Model
{
    protected $fillable = [
        'employee_id', 'depot_id', 'attendance_date', 'status', 'daily_rate', 'earned_amount', 'ledger_id', 'note',
    ];

    protected function casts(): array
    {
        return [
            'attendance_date' => 'date:Y-m-d',
            'daily_rate'      => 'decimal:2',
            'earned_amount'   => 'decimal:2',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function ledger(): BelongsTo
    {
        return $this->belongsTo(EmployeeLedger::class, 'ledger_id');
    }
}

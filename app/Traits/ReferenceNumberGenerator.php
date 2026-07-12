<?php

namespace App\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

trait ReferenceNumberGenerator
{
    protected function generateUniqueReference(int $depotId, Model $model, string $column, string $typeChar): string
    {
        $depotPart = str_pad($depotId, 2, '0', STR_PAD_LEFT);
        $datePart = Carbon::now()->format('ym');
        $prefix = $depotPart . strtoupper($typeChar) . $datePart;

        return DB::transaction(function () use ($model, $column, $prefix) {
            $lastRecord = $model->where($column, 'like', $prefix . '%')
                ->lockForUpdate()
                ->orderBy($column, 'desc')
                ->first();
            $lastSerial = $lastRecord ? (int)substr($lastRecord->$column, -6) : 0;
            $newSerial = str_pad($lastSerial + 1, 6, '0', STR_PAD_LEFT);

            return $prefix . $newSerial;
        });
    }
}

<?php

namespace App\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

trait ReferenceNumberGenerator
{
    /**
     *
     */
    protected function generatePattern1(int $depotId, int $entityId, Model $model, string $column = 'reference_no'): string
    {
        $paddedDepot = str_pad($depotId, 2, '0', STR_PAD_LEFT);
        $paddedEntity = str_pad($entityId, 2, '0', STR_PAD_LEFT);

        $maxSerial = $model->where($column, 'like', $paddedDepot . $paddedEntity . '%')
            ->lockForUpdate()
            ->selectRaw('MAX(CAST(SUBSTRING(' . $column . ', 5, 8) AS UNSIGNED)) as max_serial')
            ->value('max_serial') ?? 0;

        $newSerial = str_pad($maxSerial + 1, 8, '0', STR_PAD_LEFT);

        return $paddedDepot . $paddedEntity . $newSerial;
    }

    /**
     *
     */
    protected function generatePattern3(Model $model, string $column = 'invoice_no'): string
    {
        $datePart = Carbon::now()->format('ym');

        $maxSerial = $model->where($column, 'like', $datePart . '%')
            ->lockForUpdate()
            ->selectRaw('MAX(CAST(SUBSTRING(' . $column . ', 5, 8) AS UNSIGNED)) as max_serial')
            ->value('max_serial') ?? 0;

        $newSerial = str_pad($maxSerial + 1, 8, '0', STR_PAD_LEFT);
        return $datePart . $newSerial;
    }

    /**
     *
     */
    protected function generatePattern5(Model $model, string $column = 'return_invoice_no'): string
    {
        $datePart = Carbon::now()->format('ym');

        $maxSerial = $model->where($column, 'like', '%' . $datePart)
            ->lockForUpdate()
            ->selectRaw('MAX(CAST(SUBSTRING(' . $column . ', 1, 8) AS UNSIGNED)) as max_serial')
            ->value('max_serial') ?? 0;

        $newSerial = str_pad($maxSerial + 1, 8, '0', STR_PAD_LEFT);

        return $newSerial . $datePart;
    }
}

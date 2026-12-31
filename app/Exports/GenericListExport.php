<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;
use PhpOffice\PhpSpreadsheet\Cell\Cell;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Cell\DefaultValueBinder;

class GenericListExport extends DefaultValueBinder implements FromCollection, WithHeadings, WithMapping, WithCustomValueBinder
{
    protected $data;
    protected array $excludeColumns = [
        'id',
        'depot_id',
        'password',
        'password_encrypted',
        'remember_token',
        'email_verified_at',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'two_factor_confirmed_at',
    ];

    public function __construct($data, array $extraExcludeColumns = [])
    {
        $this->data = $data;
        if (!empty($extraExcludeColumns)) {
            $this->excludeColumns = array_values(array_unique(array_merge($this->excludeColumns, $extraExcludeColumns)));
        }
    }

    public function collection()
    {
        return $this->data;
    }

    public function headings(): array
    {
        $firstItem = $this->data->first();
        if (!$firstItem) {
            return ['No Data'];
        }
        $keys = array_keys($firstItem instanceof \Illuminate\Database\Eloquent\Model ? $firstItem->toArray() : (array) $firstItem);
        return array_values(array_filter($keys, fn ($key) => !in_array($key, $this->excludeColumns, true)));
    }

    public function map($row): array
    {
        $data = $row instanceof \Illuminate\Database\Eloquent\Model ? $row->toArray() : (array) $row;
        foreach ($this->excludeColumns as $col) {
            unset($data[$col]);
        }

        return array_map(fn ($value) => $this->sanitizeCellValue($value), $data);
    }

    public function bindValue(Cell $cell, $value)
    {
        // Prevent Excel/CSV formula injection by forcing all strings to TYPE_STRING
        if (is_string($value)) {
            $cell->setValueExplicit($value, DataType::TYPE_STRING);
            return true;
        }

        return parent::bindValue($cell, $value);
    }

    private function sanitizeCellValue($value)
    {
        if (is_string($value) && $value !== '') {
            $first = $value[0];
            if (in_array($first, ['=', '+', '-', '@', "\t", "\r"], true)) {
                return "'" . $value;
            }
        }
        return $value;
    }
}

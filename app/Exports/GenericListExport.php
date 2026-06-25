<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;

class GenericListExport implements FromCollection, WithHeadings, WithMapping
{
    protected $data;
    protected $excludeColumns = ['id', 'depot_id', 'password', 'remember_token', 'email_verified_at'];

    public function __construct($data)
    {
        $this->data = $data;
    }

    public function collection()
    {
        return $this->data;
    }

    public function headings(): array
    {
        $firstItem = $this->data->first();
        if (!$firstItem) return ['No Data'];
        $keys = array_keys($firstItem instanceof \Illuminate\Database\Eloquent\Model ? $firstItem->toArray() : (array) $firstItem);
        return array_filter($keys, fn($key) => !in_array($key, $this->excludeColumns));
    }

    public function map($row): array
    {
        $data = $row instanceof \Illuminate\Database\Eloquent\Model ? $row->toArray() : (array) $row;
        foreach ($this->excludeColumns as $col) {
            unset($data[$col]);
        }
        return $data;
    }
}

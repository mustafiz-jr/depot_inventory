<?php

namespace App\Imports;

use Illuminate\Support\Facades\DB;
use Maatwebsite\Excel\Concerns\ToModel;
use Maatwebsite\Excel\Concerns\WithChunkReading;
use Maatwebsite\Excel\Concerns\WithHeadingRow;

class GenericListImport implements ToModel, WithHeadingRow, WithChunkReading
{
    private const MAX_ROWS = 5000;

    private const ALLOWED_COLUMNS = [
        'customers' => ['organization_name', 'owner_name', 'phone', 'email', 'address'],
        'suppliers' => ['company_name', 'agent_name', 'phone', 'email', 'address'],
        'products'  => [
            'supplier_id', 'code', 'name', 'big_unit_name', 'small_unit_name',
            'pcs_per_carton', 'buy_price_big_unit', 'buy_price_small_unit',
            'sale_price_big_unit', 'sale_price_small_unit', 'stock_in_pcs', 'low_stock_level',
        ],
        'employees' => ['name', 'designation', 'phone', 'email', 'address', 'salary', 'joining_date', 'status'],
        'loans'     => ['lender_name', 'lender_type', 'principal_amount', 'annual_interest_rate', 'start_date', 'end_date', 'status', 'note'],
    ];

    protected string $modelClass;
    protected $user;
    protected string $listType;
    protected ?int $depotId;
    protected int $rowCount = 0;
    protected array $validSupplierIds = [];

    public function __construct(string $modelClass, $user, string $listType, ?int $depotId = null)
    {
        $this->modelClass = $modelClass;
        $this->user = $user;
        $this->listType = $listType;
        $this->depotId = $depotId ?: ($user?->depot_id ? (int) $user->depot_id : null);

        if ($this->listType === 'products' && $this->depotId) {
            $this->validSupplierIds = array_flip(
                DB::table('suppliers')
                    ->where('depot_id', $this->depotId)
                    ->pluck('id')
                    ->all()
            );
        }
    }

    public function chunkSize(): int
    {
        return 200;
    }

    public function model(array $row)
    {
        $this->rowCount++;
        if ($this->rowCount > self::MAX_ROWS) {
            throw new \RuntimeException('Import aborted: maximum allowed rows (' . self::MAX_ROWS . ') exceeded.');
        }

        $allowed = self::ALLOWED_COLUMNS[$this->listType] ?? null;
        if ($allowed === null) {
            throw new \RuntimeException('Import is not permitted for this list type.');
        }

        if (!$this->depotId) {
            throw new \RuntimeException('A valid depot ID is required for importing records.');
        }

        $cleanRow = [];
        foreach ($allowed as $col) {
            if (array_key_exists($col, $row)) {
                $val = $row[$col];
                // Strip leading single-quote neutralization added on export if numeric? Keep strings intact safely.
                $cleanRow[$col] = is_string($val) ? trim($val) : $val;
            }
        }

        if (empty(array_filter($cleanRow, fn ($v) => $v !== null && $v !== ''))) {
            return null;
        }

        // Prevent cross-depot foreign key injection on product imports
        if ($this->listType === 'products') {
            if (isset($cleanRow['supplier_id']) && $cleanRow['supplier_id'] !== null && $cleanRow['supplier_id'] !== '') {
                $sid = (int) $cleanRow['supplier_id'];
                if (!isset($this->validSupplierIds[$sid])) {
                    $cleanRow['supplier_id'] = null;
                } else {
                    $cleanRow['supplier_id'] = $sid;
                }
            }
            foreach (['pcs_per_carton', 'buy_price_big_unit', 'buy_price_small_unit', 'sale_price_big_unit', 'sale_price_small_unit', 'stock_in_pcs', 'low_stock_level'] as $numCol) {
                if (isset($cleanRow[$numCol]) && $cleanRow[$numCol] !== '') {
                    $cleanRow[$numCol] = max(0, (float) $cleanRow[$numCol]);
                }
            }
        }

        if ($this->listType === 'employees' && isset($cleanRow['salary']) && $cleanRow['salary'] !== '') {
            $cleanRow['salary'] = max(0, (float) $cleanRow['salary']);
        }

        if ($this->listType === 'loans') {
            if (isset($cleanRow['principal_amount']) && $cleanRow['principal_amount'] !== '') {
                $cleanRow['principal_amount'] = max(0, (float) $cleanRow['principal_amount']);
            }
            if (isset($cleanRow['annual_interest_rate']) && $cleanRow['annual_interest_rate'] !== '') {
                $cleanRow['annual_interest_rate'] = min(99.999, max(0, (float) $cleanRow['annual_interest_rate']));
            }
        }

        $cleanRow['depot_id'] = $this->depotId;

        return new $this->modelClass($cleanRow);
    }
}

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private array $indexMap = [
        'sales' => [
            'sales_depot_date_idx'          => ['depot_id', 'date'],
            'sales_depot_cust_date_idx'     => ['depot_id', 'customer_id', 'date'],
        ],
        'sales_returns' => [
            'sret_depot_date_idx'           => ['depot_id', 'date'],
            'sret_depot_cust_date_idx'      => ['depot_id', 'customer_id', 'date'],
        ],
        'purchases' => [
            'pur_depot_date_idx'            => ['depot_id', 'date'],
            'pur_depot_supp_date_idx'       => ['depot_id', 'supplier_id', 'date'],
        ],
        'purchase_returns' => [
            'pret_depot_date_idx'           => ['depot_id', 'date'],
            'pret_depot_supp_date_idx'      => ['depot_id', 'supplier_id', 'date'],
        ],
        'sales_items' => [
            'sitems_sale_prod_idx'          => ['sale_id', 'product_id'],
        ],
        'purchase_items' => [
            'pitems_pur_prod_idx'           => ['purchase_id', 'product_id'],
        ],
        'products' => [
            'prod_depot_supp_idx'           => ['depot_id', 'supplier_id'],
            'prod_depot_stock_idx'          => ['depot_id', 'stock_in_pcs'],
        ],
        'customer_ledgers' => [
            'cl_depot_cust_date_idx'        => ['depot_id', 'customer_id', 'date'],
            'cl_depot_date_idx'             => ['depot_id', 'date'],
        ],
        'supplier_ledgers' => [
            'sl_depot_supp_date_idx'        => ['depot_id', 'supplier_id', 'date'],
            'sl_depot_date_idx'             => ['depot_id', 'date'],
        ],
        'employee_ledgers' => [
            'el_depot_emp_date_idx'         => ['depot_id', 'employee_id', 'date'],
            'el_depot_date_idx'             => ['depot_id', 'date'],
        ],
        'loan_ledgers' => [
            'll_depot_loan_date_idx'        => ['depot_id', 'loan_id', 'date'],
            'll_depot_date_idx'             => ['depot_id', 'date'],
        ],
        'employee_attendances' => [
            'eatt_depot_date_idx'           => ['depot_id', 'attendance_date'],
        ],
        'employee_payments' => [
            'epay_depot_emp_month_idx'      => ['depot_id', 'employee_id', 'month'],
            'epay_depot_paydate_idx'        => ['depot_id', 'payment_date'],
        ],
        'loan_payments' => [
            'lpay_depot_paidat_idx'         => ['depot_id', 'paid_at'],
            'lpay_depot_loan_paidat_idx'    => ['depot_id', 'loan_id', 'paid_at'],
        ],
        'customer_payments' => [
            'cpay_depot_paydate_idx'        => ['depot_id', 'payment_date'],
        ],
        'supplier_payments' => [
            'spay_depot_paydate_idx'        => ['depot_id', 'payment_date'],
        ],
        'notifications' => [
            'notif_user_depot_read_idx'     => ['user_id', 'depot_id', 'is_read'],
        ],
    ];

    private function hasIndex(string $table, string $indexName): bool
    {
        $rows = DB::select(
            "SHOW INDEX FROM `{$table}` WHERE Key_name = ?",
            [$indexName]
        );
        return !empty($rows);
    }

    public function up(): void
    {
        foreach ($this->indexMap as $table => $indexes) {
            if (!Schema::hasTable($table)) {
                continue;
            }
            Schema::table($table, function (Blueprint $blueprint) use ($table, $indexes) {
                foreach ($indexes as $indexName => $columns) {
                    if (!$this->hasIndex($table, $indexName)) {
                        $blueprint->index($columns, $indexName);
                    }
                }
            });
        }
    }

    public function down(): void
    {
        foreach ($this->indexMap as $table => $indexes) {
            if (!Schema::hasTable($table)) {
                continue;
            }
            Schema::table($table, function (Blueprint $blueprint) use ($table, $indexes) {
                foreach ($indexes as $indexName => $columns) {
                    if ($this->hasIndex($table, $indexName)) {
                        $blueprint->dropIndex($indexName);
                    }
                }
            });
        }
    }
};

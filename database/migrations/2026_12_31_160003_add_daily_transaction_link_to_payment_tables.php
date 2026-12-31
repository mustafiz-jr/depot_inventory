<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private array $tableIndexMap = [
        'customer_payments' => 'cp_depot_dtf_idx',
        'supplier_payments' => 'sp_depot_dtf_idx',
        'employee_payments' => 'ep_depot_dtf_idx',
        'loan_payments'     => 'lp_depot_dtf_idx',
    ];

    public function up(): void
    {
        foreach ($this->tableIndexMap as $tableName => $indexName) {
            if (!Schema::hasTable($tableName)) {
                continue;
            }

            Schema::table($tableName, function (Blueprint $table) use ($tableName, $indexName) {
                if (!Schema::hasColumn($tableName, 'daily_transaction_id')) {
                    $table->foreignId('daily_transaction_id')
                        ->nullable()
                        ->constrained('daily_transaction_flows')
                        ->nullOnDelete();
                }
                if (!Schema::hasColumn($tableName, 'payment_channel')) {
                    $table->string('payment_channel', 30)->nullable();
                }
                if (!Schema::hasColumn($tableName, 'transaction_ref')) {
                    $table->string('transaction_ref', 120)->nullable();
                }

                if (Schema::hasColumn($tableName, 'depot_id')) {
                    $table->index(['depot_id', 'daily_transaction_id'], $indexName);
                } else {
                    $table->index(['daily_transaction_id'], $indexName);
                }
            });
        }
    }

    public function down(): void
    {
        foreach ($this->tableIndexMap as $tableName => $indexName) {
            if (!Schema::hasTable($tableName)) {
                continue;
            }

            Schema::table($tableName, function (Blueprint $table) use ($tableName, $indexName) {
                $table->dropIndex($indexName);

                if (Schema::hasColumn($tableName, 'daily_transaction_id')) {
                    $table->dropConstrainedForeignId('daily_transaction_id');
                }

                $dropCols = array_filter([
                    'transaction_ref',
                    'payment_channel',
                ], fn ($col) => Schema::hasColumn($tableName, $col));

                if (!empty($dropCols)) {
                    $table->dropColumn($dropCols);
                }
            });
        }
    }
};

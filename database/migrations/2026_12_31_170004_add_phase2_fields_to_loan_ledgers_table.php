<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('loan_ledgers')) {
            return;
        }

        Schema::table('loan_ledgers', function (Blueprint $table) {
            if (!Schema::hasColumn('loan_ledgers', 'entry_type')) {
                $table->string('entry_type', 30)->nullable()->after('reference_no');
            }
            if (!Schema::hasColumn('loan_ledgers', 'principal_delta')) {
                $table->decimal('principal_delta', 15, 2)->default(0.00)->after('credit');
            }
            if (!Schema::hasColumn('loan_ledgers', 'interest_delta')) {
                $table->decimal('interest_delta', 15, 2)->default(0.00)->after('principal_delta');
            }
            if (!Schema::hasColumn('loan_ledgers', 'charge_delta')) {
                $table->decimal('charge_delta', 15, 2)->default(0.00)->after('interest_delta');
            }
            if (!Schema::hasColumn('loan_ledgers', 'accrual_month')) {
                $table->string('accrual_month', 7)->nullable()->after('charge_delta');
            }
            if (!Schema::hasColumn('loan_ledgers', 'accrual_unique_key')) {
                $table->string('accrual_unique_key', 64)->nullable()->after('accrual_month');
            }
            if (!Schema::hasColumn('loan_ledgers', 'reference_note')) {
                $table->text('reference_note')->nullable()->after('accrual_unique_key');
            }
        });

        Schema::table('loan_ledgers', function (Blueprint $table) {
            $table->unique(['accrual_unique_key'], 'll_accrual_unique_key');
            $table->index(['loan_id', 'entry_type', 'accrual_month'], 'll_loan_type_month_idx');
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('loan_ledgers')) {
            return;
        }

        Schema::table('loan_ledgers', function (Blueprint $table) {
            $table->dropUnique('ll_accrual_unique_key');
            $table->dropIndex('ll_loan_type_month_idx');

            $dropCols = array_filter([
                'reference_note',
                'accrual_unique_key',
                'accrual_month',
                'charge_delta',
                'interest_delta',
                'principal_delta',
                'entry_type',
            ], fn ($col) => Schema::hasColumn('loan_ledgers', $col));

            if (!empty($dropCols)) {
                $table->dropColumn($dropCols);
            }
        });
    }
};

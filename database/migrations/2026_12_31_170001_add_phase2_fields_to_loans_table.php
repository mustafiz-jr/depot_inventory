<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('loans')) {
            return;
        }

        $hadAccrualMode = Schema::hasColumn('loans', 'accrual_mode');

        Schema::table('loans', function (Blueprint $table) {
            if (!Schema::hasColumn('loans', 'loan_code')) {
                $table->string('loan_code', 40)->nullable()->after('depot_id');
            }
            if (!Schema::hasColumn('loans', 'parent_loan_id')) {
                $table->foreignId('parent_loan_id')
                    ->nullable()
                    ->after('loan_code')
                    ->constrained('loans')
                    ->nullOnDelete();
            }
            if (!Schema::hasColumn('loans', 'rate_period')) {
                $table->string('rate_period', 20)->nullable()->default('annual')->after('annual_interest_rate');
            }
            if (!Schema::hasColumn('loans', 'due_day')) {
                $table->unsignedTinyInteger('due_day')->nullable()->after('loan_duration_unit');
            }
            if (!Schema::hasColumn('loans', 'accrual_mode')) {
                $table->string('accrual_mode', 25)->nullable()->default('principal_only')->after('due_day');
            }
            if (!Schema::hasColumn('loans', 'accrual_trigger')) {
                $table->string('accrual_trigger', 25)->nullable()->default('manual_review')->after('accrual_mode');
            }
            if (!Schema::hasColumn('loans', 'interest_calc_mode')) {
                $table->string('interest_calc_mode', 25)->nullable()->default('full_month')->after('accrual_trigger');
            }
            if (!Schema::hasColumn('loans', 'settlement_rebate')) {
                $table->decimal('settlement_rebate', 15, 2)->default(0.00)->after('status');
            }
            if (!Schema::hasColumn('loans', 'settlement_fee')) {
                $table->decimal('settlement_fee', 15, 2)->default(0.00)->after('settlement_rebate');
            }
            if (!Schema::hasColumn('loans', 'closed_at')) {
                $table->date('closed_at')->nullable()->after('settlement_fee');
            }
            if (!Schema::hasColumn('loans', 'closure_type')) {
                $table->string('closure_type', 30)->nullable()->after('closed_at');
            }
            if (!Schema::hasColumn('loans', 'renewal_note')) {
                $table->text('renewal_note')->nullable()->after('closure_type');
            }
        });

        // CRITICAL: Mark ALL existing pre-migration loans as 'legacy_total' so they never double-count.
        // Brand-new loans inserted after this migration default to 'principal_only'.
        if (!$hadAccrualMode) {
            DB::table('loans')->update(['accrual_mode' => 'legacy_total']);
        } else {
            DB::table('loans')
                ->whereNull('accrual_mode')
                ->orWhere('accrual_mode', '')
                ->update(['accrual_mode' => 'legacy_total']);
        }

        // Note: Step 7A confirmed both bank & private_investor rates are interpreted as ANNUAL rates
        // in Loan::calculateInterest(), so existing rate_period remains 'annual'.

        Schema::table('loans', function (Blueprint $table) {
            $table->unique(['depot_id', 'loan_code'], 'loans_depot_code_unique');
            $table->index(['depot_id', 'status', 'accrual_mode'], 'loans_depot_status_accrual_idx');
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('loans')) {
            return;
        }

        Schema::table('loans', function (Blueprint $table) {
            $table->dropUnique('loans_depot_code_unique');
            $table->dropIndex('loans_depot_status_accrual_idx');

            if (Schema::hasColumn('loans', 'parent_loan_id')) {
                $table->dropConstrainedForeignId('parent_loan_id');
            }

            $dropCols = array_filter([
                'renewal_note',
                'closure_type',
                'closed_at',
                'settlement_fee',
                'settlement_rebate',
                'interest_calc_mode',
                'accrual_trigger',
                'accrual_mode',
                'due_day',
                'rate_period',
                'loan_code',
            ], fn ($col) => Schema::hasColumn('loans', $col));

            if (!empty($dropCols)) {
                $table->dropColumn($dropCols);
            }
        });
    }
};

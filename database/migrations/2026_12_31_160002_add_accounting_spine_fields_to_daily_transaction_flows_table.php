<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('daily_transaction_flows')) {
            return;
        }

        Schema::table('daily_transaction_flows', function (Blueprint $table) {
            if (!Schema::hasColumn('daily_transaction_flows', 'flow_kind')) {
                $table->string('flow_kind', 40)->nullable()->default('standard')->after('type');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'system_category_key')) {
                $table->string('system_category_key', 40)->nullable()->after('category');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'source_type')) {
                $table->string('source_type', 60)->nullable()->after('transfer_group_id');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'source_id')) {
                $table->unsignedBigInteger('source_id')->nullable()->after('source_type');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'is_linked')) {
                $table->boolean('is_linked')->default(false)->after('source_id');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'affects_cash_balance')) {
                $table->boolean('affects_cash_balance')->default(true)->after('is_linked');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'payment_channel')) {
                $table->string('payment_channel', 30)->nullable()->after('payment_method');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'bank_name')) {
                $table->string('bank_name', 120)->nullable()->after('payment_channel');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'cheque_no')) {
                $table->string('cheque_no', 80)->nullable()->after('bank_name');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'cheque_date')) {
                $table->date('cheque_date')->nullable()->after('cheque_no');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'cheque_status')) {
                $table->string('cheque_status', 20)->nullable()->after('cheque_date');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'transaction_ref')) {
                $table->string('transaction_ref', 120)->nullable()->after('cheque_status');
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'handled_by_employee_id')) {
                $table->foreignId('handled_by_employee_id')
                    ->nullable()
                    ->after('transaction_ref')
                    ->constrained('employees')
                    ->nullOnDelete();
            }
            if (!Schema::hasColumn('daily_transaction_flows', 'handled_by_user_id')) {
                $table->foreignId('handled_by_user_id')
                    ->nullable()
                    ->after('handled_by_employee_id')
                    ->constrained('users')
                    ->nullOnDelete();
            }
        });

        Schema::table('daily_transaction_flows', function (Blueprint $table) {
            $table->index(['depot_id', 'source_type', 'source_id'], 'dtf_depot_source_idx');
            $table->index(['depot_id', 'flow_kind', 'date'], 'dtf_depot_flow_date_idx');
            $table->index(['depot_id', 'payment_method', 'date'], 'dtf_depot_method_date_idx');
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('daily_transaction_flows')) {
            return;
        }

        Schema::table('daily_transaction_flows', function (Blueprint $table) {
            $table->dropIndex('dtf_depot_source_idx');
            $table->dropIndex('dtf_depot_flow_date_idx');
            $table->dropIndex('dtf_depot_method_date_idx');

            if (Schema::hasColumn('daily_transaction_flows', 'handled_by_user_id')) {
                $table->dropConstrainedForeignId('handled_by_user_id');
            }
            if (Schema::hasColumn('daily_transaction_flows', 'handled_by_employee_id')) {
                $table->dropConstrainedForeignId('handled_by_employee_id');
            }

            $dropCols = array_filter([
                'transaction_ref',
                'cheque_status',
                'cheque_date',
                'cheque_no',
                'bank_name',
                'payment_channel',
                'affects_cash_balance',
                'is_linked',
                'source_id',
                'source_type',
                'system_category_key',
                'flow_kind',
            ], fn ($col) => Schema::hasColumn('daily_transaction_flows', $col));

            if (!empty($dropCols)) {
                $table->dropColumn($dropCols);
            }
        });
    }
};

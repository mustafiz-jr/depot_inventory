<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('depots') && !Schema::hasColumn('depots', 'opening_cash_balance')) {
            Schema::table('depots', function (Blueprint $table) {
                $table->decimal('opening_cash_balance', 15, 2)
                    ->default(0.00)
                    ->after('opening_mobile_bank_balance');
            });
        }

        if (Schema::hasTable('daily_transaction_flows') && !Schema::hasColumn('daily_transaction_flows', 'transfer_group_id')) {
            Schema::table('daily_transaction_flows', function (Blueprint $table) {
                $table->string('transfer_group_id', 64)
                    ->nullable()
                    ->index()
                    ->after('payment_method');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('daily_transaction_flows') && Schema::hasColumn('daily_transaction_flows', 'transfer_group_id')) {
            Schema::table('daily_transaction_flows', function (Blueprint $table) {
                $table->dropIndex(['transfer_group_id']);
                $table->dropColumn('transfer_group_id');
            });
        }

        if (Schema::hasTable('depots') && Schema::hasColumn('depots', 'opening_cash_balance')) {
            Schema::table('depots', function (Blueprint $table) {
                $table->dropColumn('opening_cash_balance');
            });
        }
    }
};

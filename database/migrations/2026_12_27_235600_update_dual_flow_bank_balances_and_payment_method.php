<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Safely rename 'online' -> 'mobile_bank' in daily_transaction_flows.payment_method (zero data loss)
        if (Schema::hasTable('daily_transaction_flows') && Schema::hasColumn('daily_transaction_flows', 'payment_method')) {
            // Step A: Expand ENUM so both 'online' and 'mobile_bank' are valid during data migration
            DB::statement("ALTER TABLE `daily_transaction_flows` MODIFY `payment_method` ENUM('cash', 'bank', 'online', 'mobile_bank') NOT NULL DEFAULT 'cash'");

            // Step B: Migrate any existing 'online' records to 'mobile_bank'
            DB::table('daily_transaction_flows')
                ->where('payment_method', 'online')
                ->update(['payment_method' => 'mobile_bank']);

            // Step C: Finalize ENUM to the canonical 3 values: cash, bank, mobile_bank
            DB::statement("ALTER TABLE `daily_transaction_flows` MODIFY `payment_method` ENUM('cash', 'bank', 'mobile_bank') NOT NULL DEFAULT 'cash'");
        }

        // 2. Add opening_bank_balance and opening_mobile_bank_balance to depots table
        if (Schema::hasTable('depots')) {
            Schema::table('depots', function (Blueprint $table) {
                if (!Schema::hasColumn('depots', 'opening_bank_balance')) {
                    $table->decimal('opening_bank_balance', 15, 2)
                        ->default(0.00)
                        ->after('status');
                }
                if (!Schema::hasColumn('depots', 'opening_mobile_bank_balance')) {
                    $table->decimal('opening_mobile_bank_balance', 15, 2)
                        ->default(0.00)
                        ->after('opening_bank_balance');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('daily_transaction_flows') && Schema::hasColumn('daily_transaction_flows', 'payment_method')) {
            DB::statement("ALTER TABLE `daily_transaction_flows` MODIFY `payment_method` ENUM('cash', 'bank', 'online', 'mobile_bank') NOT NULL DEFAULT 'cash'");

            DB::table('daily_transaction_flows')
                ->where('payment_method', 'mobile_bank')
                ->update(['payment_method' => 'online']);

            DB::statement("ALTER TABLE `daily_transaction_flows` MODIFY `payment_method` ENUM('cash', 'bank', 'online') NOT NULL DEFAULT 'cash'");
        }

        if (Schema::hasTable('depots')) {
            Schema::table('depots', function (Blueprint $table) {
                if (Schema::hasColumn('depots', 'opening_mobile_bank_balance')) {
                    $table->dropColumn('opening_mobile_bank_balance');
                }
                if (Schema::hasColumn('depots', 'opening_bank_balance')) {
                    $table->dropColumn('opening_bank_balance');
                }
            });
        }
    }
};

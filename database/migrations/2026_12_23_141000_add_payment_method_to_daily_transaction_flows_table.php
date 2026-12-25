<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('daily_transaction_flows', function (Blueprint $table) {
            if (!Schema::hasColumn('daily_transaction_flows', 'payment_method')) {
                $table->enum('payment_method', ['cash', 'bank', 'online'])
                    ->default('cash')
                    ->after('type');

                $table->index(['depot_id', 'date', 'payment_method'], 'dtf_depot_date_method_idx');
            }
        });
    }

    public function down(): void
    {
        Schema::table('daily_transaction_flows', function (Blueprint $table) {
            if (Schema::hasColumn('daily_transaction_flows', 'payment_method')) {
                $table->dropIndex('dtf_depot_date_method_idx');
                $table->dropColumn('payment_method');
            }
        });
    }
};

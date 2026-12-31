<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('sales_items') && !Schema::hasColumn('sales_items', 'cost_price_small_unit')) {
            Schema::table('sales_items', function (Blueprint $table) {
                $table->decimal('cost_price_small_unit', 15, 4)
                    ->nullable()
                    ->after('net_unit_price');
            });
        }

        if (Schema::hasTable('sales_return_items') && !Schema::hasColumn('sales_return_items', 'cost_price_small_unit')) {
            Schema::table('sales_return_items', function (Blueprint $table) {
                $table->decimal('cost_price_small_unit', 15, 4)
                    ->nullable()
                    ->after('unit_price');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('sales_items') && Schema::hasColumn('sales_items', 'cost_price_small_unit')) {
            Schema::table('sales_items', function (Blueprint $table) {
                $table->dropColumn('cost_price_small_unit');
            });
        }

        if (Schema::hasTable('sales_return_items') && Schema::hasColumn('sales_return_items', 'cost_price_small_unit')) {
            Schema::table('sales_return_items', function (Blueprint $table) {
                $table->dropColumn('cost_price_small_unit');
            });
        }
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('depots') && !Schema::hasColumn('depots', 'accounting_spine_cutoff_date')) {
            Schema::table('depots', function (Blueprint $table) {
                $afterCol = Schema::hasColumn('depots', 'opening_cash_balance')
                    ? 'opening_cash_balance'
                    : 'status';

                $table->date('accounting_spine_cutoff_date')
                    ->nullable()
                    ->after($afterCol);
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('depots') && Schema::hasColumn('depots', 'accounting_spine_cutoff_date')) {
            Schema::table('depots', function (Blueprint $table) {
                $table->dropColumn('accounting_spine_cutoff_date');
            });
        }
    }
};

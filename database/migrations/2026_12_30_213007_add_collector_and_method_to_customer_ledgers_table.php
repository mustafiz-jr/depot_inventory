<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customer_ledgers', function (Blueprint $table) {
            if (!Schema::hasColumn('customer_ledgers', 'collected_by_employee_id')) {
                $table->foreignId('collected_by_employee_id')
                    ->nullable()
                    ->after('payment_id')
                    ->constrained('employees')
                    ->nullOnDelete();
            }
            if (!Schema::hasColumn('customer_ledgers', 'collection_method')) {
                $table->string('collection_method', 30)
                    ->nullable()
                    ->after('collected_by_employee_id');
            }

            $table->index(['depot_id', 'collected_by_employee_id', 'date'], 'cl_depot_collector_date_idx');
        });
    }

    public function down(): void
    {
        Schema::table('customer_ledgers', function (Blueprint $table) {
            $table->dropIndex('cl_depot_collector_date_idx');
            if (Schema::hasColumn('customer_ledgers', 'collection_method')) {
                $table->dropColumn('collection_method');
            }
            if (Schema::hasColumn('customer_ledgers', 'collected_by_employee_id')) {
                $table->dropConstrainedForeignId('collected_by_employee_id');
            }
        });
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sales', function (Blueprint $table) {
            if (!Schema::hasColumn('sales', 'sales_by_employee_id')) {
                $table->foreignId('sales_by_employee_id')
                    ->nullable()
                    ->after('employee_id')
                    ->constrained('employees')
                    ->nullOnDelete();

                $table->index(['depot_id', 'sales_by_employee_id', 'date'], 'sales_depot_salesby_date_idx');
            }
        });
    }

    public function down(): void
    {
        Schema::table('sales', function (Blueprint $table) {
            if (Schema::hasColumn('sales', 'sales_by_employee_id')) {
                $table->dropIndex('sales_depot_salesby_date_idx');
                $table->dropConstrainedForeignId('sales_by_employee_id');
            }
        });
    }
};

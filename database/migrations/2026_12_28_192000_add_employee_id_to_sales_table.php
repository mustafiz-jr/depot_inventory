<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('sales')) {
            // Make customer_id nullable while preserving existing rows and FK integrity
            DB::statement('ALTER TABLE `sales` MODIFY `customer_id` BIGINT UNSIGNED NULL');

            if (!Schema::hasColumn('sales', 'employee_id')) {
                Schema::table('sales', function (Blueprint $table) {
                    $table->foreignId('employee_id')
                        ->nullable()
                        ->after('customer_id')
                        ->constrained('employees')
                        ->nullOnDelete();
                });
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('sales') && Schema::hasColumn('sales', 'employee_id')) {
            Schema::table('sales', function (Blueprint $table) {
                $table->dropConstrainedForeignId('employee_id');
            });
        }
    }
};

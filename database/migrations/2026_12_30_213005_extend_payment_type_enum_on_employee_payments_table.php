<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('employee_payments') && Schema::hasColumn('employee_payments', 'payment_type')) {
            DB::statement(
                "ALTER TABLE `employee_payments` MODIFY COLUMN `payment_type` " .
                "ENUM('salary pay','advance','bonus','ta da','salary generated','ta da generated','commission generated','commission adjustment') NOT NULL"
            );
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('employee_payments') && Schema::hasColumn('employee_payments', 'payment_type')) {
            DB::statement(
                "ALTER TABLE `employee_payments` MODIFY COLUMN `payment_type` " .
                "ENUM('salary pay','advance','bonus','ta da','salary generated','ta da generated') NOT NULL"
            );
        }
    }
};

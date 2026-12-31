<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('employee_commission_adjustments')) {
            Schema::create('employee_commission_adjustments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
                $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
                $table->string('source_month', 7);
                $table->string('target_month', 7)->nullable();
                $table->foreignId('sale_id')->constrained('sales')->cascadeOnDelete();
                $table->string('invoice_no', 50);
                $table->foreignId('old_sales_by_employee_id')->nullable()->constrained('employees')->nullOnDelete();
                $table->foreignId('new_sales_by_employee_id')->nullable()->constrained('employees')->nullOnDelete();
                $table->decimal('net_sale_delta', 14, 2);
                $table->decimal('commission_rate_used', 5, 2);
                $table->decimal('adjustment_amount', 14, 2);
                $table->text('reason');
                $table->foreignId('adjusted_by')->nullable()->constrained('users')->nullOnDelete();
                $table->boolean('is_applied')->default(false);
                $table->foreignId('applied_payment_id')->nullable()->constrained('employee_payments')->nullOnDelete();
                $table->timestamps();

                $table->index(['depot_id', 'employee_id', 'is_applied', 'target_month'], 'eca_depot_emp_applied_tm_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_commission_adjustments');
    }
};

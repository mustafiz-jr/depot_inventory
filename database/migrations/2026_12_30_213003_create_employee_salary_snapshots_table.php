<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('employee_salary_snapshots')) {
            Schema::create('employee_salary_snapshots', function (Blueprint $table) {
                $table->id();
                $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
                $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
                $table->foreignId('payment_id')->nullable()->constrained('employee_payments')->nullOnDelete();
                $table->string('year_month', 7);
                $table->string('salary_type', 20)->default('fixed');
                $table->decimal('base_salary', 12, 2)->default(0.00);
                $table->decimal('daily_rate', 12, 2)->default(0.00);
                $table->decimal('commission_rate', 5, 2)->default(0.00);
                $table->unsignedTinyInteger('mandatory_fridays')->default(0);
                $table->json('attendance_summary_json')->nullable();
                $table->decimal('gross_sale', 14, 2)->default(0.00);
                $table->decimal('sales_return', 14, 2)->default(0.00);
                $table->decimal('net_sale', 14, 2)->default(0.00);
                $table->decimal('calculated_salary', 14, 2)->default(0.00);
                $table->decimal('commission_adjustment', 14, 2)->default(0.00);
                $table->decimal('ta_da_amount', 14, 2)->default(0.00);
                $table->decimal('total_collection', 14, 2)->default(0.00);
                $table->json('collection_breakdown_json')->nullable();
                $table->decimal('collection_efficiency_pct', 8, 2)->nullable();
                $table->string('efficiency_status', 20)->default('na');
                $table->boolean('is_paid_locked')->default(false);
                $table->foreignId('generated_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('generated_at')->nullable();
                $table->timestamps();

                $table->unique(['depot_id', 'employee_id', 'year_month'], 'ess_depot_emp_ym_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_salary_snapshots');
    }
};

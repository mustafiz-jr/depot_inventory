<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('loan_schedules')) {
            Schema::create('loan_schedules', function (Blueprint $table) {
                $table->id();
                $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
                $table->foreignId('loan_id')->constrained('loans')->cascadeOnDelete();
                $table->unsignedInteger('installment_no');
                $table->date('due_date');
                $table->string('accrual_month', 7);
                $table->decimal('opening_principal', 15, 2)->default(0.00);
                $table->decimal('expected_principal', 15, 2)->default(0.00);
                $table->decimal('expected_interest', 15, 2)->default(0.00);
                $table->decimal('expected_charge', 15, 2)->default(0.00);
                $table->decimal('expected_total', 15, 2)->default(0.00);
                $table->decimal('paid_principal', 15, 2)->default(0.00);
                $table->decimal('paid_interest', 15, 2)->default(0.00);
                $table->decimal('paid_charge', 15, 2)->default(0.00);
                $table->decimal('paid_total', 15, 2)->default(0.00);
                $table->string('status', 25)->default('pending');
                $table->date('paid_at')->nullable();
                $table->text('note')->nullable();
                $table->timestamps();

                $table->unique(['loan_id', 'installment_no'], 'ls_loan_inst_unique');
                $table->index(['depot_id', 'status', 'due_date'], 'ls_depot_status_due_idx');
                $table->index(['loan_id', 'accrual_month'], 'ls_loan_month_idx');
            });
        }

        if (!Schema::hasTable('loan_rate_histories')) {
            Schema::create('loan_rate_histories', function (Blueprint $table) {
                $table->id();
                $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
                $table->foreignId('loan_id')->constrained('loans')->cascadeOnDelete();
                $table->decimal('old_rate', 6, 3);
                $table->decimal('new_rate', 6, 3);
                $table->string('old_rate_period', 20)->nullable();
                $table->string('new_rate_period', 20)->nullable();
                $table->string('effective_from_month', 7);
                $table->text('reason')->nullable();
                $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();

                $table->index(['depot_id', 'loan_id', 'effective_from_month'], 'lrh_depot_loan_month_idx');
            });
        }

        if (!Schema::hasTable('loan_modifications')) {
            Schema::create('loan_modifications', function (Blueprint $table) {
                $table->id();
                $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
                $table->foreignId('loan_id')->constrained('loans')->cascadeOnDelete();
                $table->string('modification_type', 30);
                $table->foreignId('related_loan_id')->nullable()->constrained('loans')->nullOnDelete();
                $table->decimal('amount_delta', 15, 2)->default(0.00);
                $table->decimal('charge_amount', 15, 2)->default(0.00);
                $table->decimal('rebate_amount', 15, 2)->default(0.00);
                $table->json('old_snapshot_json')->nullable();
                $table->json('new_snapshot_json')->nullable();
                $table->date('effective_date');
                $table->text('reason')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();

                $table->index(['depot_id', 'loan_id', 'modification_type'], 'lm_depot_loan_type_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('loan_modifications');
        Schema::dropIfExists('loan_rate_histories');
        Schema::dropIfExists('loan_schedules');
    }
};

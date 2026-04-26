<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('loans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
            $table->string('loan_reference_no')->unique();
            $table->string('lender_name');
            $table->string('lender_email')->nullable();
            $table->decimal('principal_amount', 15, 2);
            $table->decimal('annual_interest_rate', 5, 2);
            $table->enum('interest_type', ['flat', 'reducing'])->default('flat');
            $table->decimal('total_amount_payable', 15, 2);
            $table->decimal('total_paid_amount', 15, 2)->default(0);
            $table->decimal('current_balance_due', 15, 2);
            $table->integer('loan_duration_value')->nullable();
            $table->enum('loan_duration_unit', ['days', 'months', 'years'])->nullable();
            $table->enum('repayment_schedule', ['daily', 'weekly', 'monthly', 'one_time']);
            $table->decimal('installment_value', 15, 2)->nullable();
            $table->date('disbursement_date');
            $table->date('repayment_start_date')->nullable();
            $table->date('maturity_date')->nullable();
            $table->text('internal_note')->nullable();

            $table->enum('loan_status', ['running', 'completed', 'defaulted', 'pending'])->default('pending');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('loans');
    }
};

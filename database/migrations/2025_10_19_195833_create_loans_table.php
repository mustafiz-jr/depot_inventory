<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('loans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();


            $table->string('loan_no')->unique();
            $table->string('lender_name');


            $table->decimal('loan_amount', 15, 2);
            $table->decimal('interest_rate', 5, 2)->default(0);
            $table->decimal('total_payable', 15, 2)->default(0);
            $table->decimal('paid_amount', 15, 2)->default(0);
            $table->decimal('due_amount', 15, 2)->default(0);


            $table->integer('duration_value');
            $table->enum('duration_unit', ['days', 'months', 'years'])->default('months');
            $table->enum('repayment_cycle', ['daily', 'weekly', 'monthly', 'one_time'])->default('monthly');
            $table->decimal('installment_amount', 15, 2)->nullable();


            $table->date('loan_date');
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();


            $table->enum('status', ['running', 'completed', 'cancelled', 'pending'])->default('running');
            $table->text('note')->nullable();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loans');
    }
};

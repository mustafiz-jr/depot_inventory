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
            $table->string('lender_name');
            $table->string('lender_email')->nullable();
            $table->decimal('loan_amount', 10, 2);
            $table->decimal('monthly_interest_percent', 5, 2);
            $table->decimal('yearly_interest_percent', 5, 2);
            $table->decimal('total_interest_amount', 10, 2)->nullable();
            $table->unsignedInteger('loan_period_months')->nullable();
            $table->date('payment_date');
            $table->text('note')->nullable();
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

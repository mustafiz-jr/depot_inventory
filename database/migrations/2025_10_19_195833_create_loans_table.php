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
            $table->enum('lender_type', ['bank', 'private_investor']);
            $table->enum('interest_type', ['flat', 'reducing'])->default('flat');
            $table->integer('loan_duration_value')->nullable();
            $table->enum('loan_duration_unit', ['days', 'months', 'years'])->nullable();
            $table->date('disbursement_date')->nullable();
            $table->enum('status', ['active', 'inactive', 'completed'])->default('active');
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

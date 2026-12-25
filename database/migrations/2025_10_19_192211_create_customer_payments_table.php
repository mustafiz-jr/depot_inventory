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
        Schema::create('customer_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('depot_id')->nullable()->constrained('depots')->nullOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
            $table->enum('transaction_type', ['payment', 'adjustment', 'sale', 'sales return'])->default('payment');
            $table->date('payment_date');
            $table->enum('payment_method', ['cash', 'bank', 'cheque', 'card', 'discount', 'gift', 'other'])->default('cash');
            $table->decimal('amount', 12, 2)->default(0.00);
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->longText('note')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('customer_payments');
    }
};

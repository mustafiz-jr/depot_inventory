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
        Schema::create('supplier_payments', function (Blueprint $table) {
            $table->id();

            $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
            $table->foreignId('supplier_id')->constrained('suppliers')->cascadeOnDelete();

            $table->enum('transaction_type', ['payment', 'adjustment', 'purchase', 'purchase return'])->default('payment');

            $table->date('payment_date');
            $table->enum('payment_method', ['cash', 'bank', 'cheque', 'card', 'discount', 'gift', 'other'])->default('cash');
            $table->decimal('amount', 12, 2)->default(0.00);

            $table->string('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();

            $table->longText('note')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('supplier_payments');
    }
};

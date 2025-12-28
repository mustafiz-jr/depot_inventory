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
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('depot_id')->constrained()->onDelete('cascade');
            $table->foreignId('supplier_id')->constrained()->onDelete('cascade');
            $table->string('name');
            $table->string('code')->unique();
            $table->decimal('big_unit_quantity', 10, 2)->default(0);
            $table->decimal('small_unit_quantity', 10, 2)->default(0);
            $table->decimal('big_unit_stock', 10, 2)->default(0);
            $table->decimal('small_unit_stock', 10, 2)->default(0);
            $table->decimal('buy_price_big_unit', 10, 2)->default(0);
            $table->decimal('buy_price_small_unit', 10, 2)->default(0);
            $table->decimal('sale_price_small_unit', 10, 2)->default(0);
            $table->decimal('sale_price_big_unit', 10, 2)->default(0);
            $table->string('big_unit_name')->nullable();
            $table->string('small_unit_name');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};

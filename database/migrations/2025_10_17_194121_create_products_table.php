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

            $table->decimal('pcs_per_carton', 10, 2)->default(1);
            $table->decimal('stock_in_pcs', 10, 2)->default(0);
            $table->decimal('low_stock_level', 10, 2)->default(0);

            $table->decimal('buy_price_big_unit', 15, 2)->default(0);
            $table->decimal('sale_price_big_unit', 15, 2)->default(0);

            $table->decimal('buy_price_small_unit', 15, 2)->default(0);
            $table->decimal('sale_price_small_unit', 15, 2)->default(0);

            $table->string('big_unit_name')->default('Carton');
            $table->string('small_unit_name')->default('Pcs');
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

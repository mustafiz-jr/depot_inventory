<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('daily_transaction_flows', function (Blueprint $table) {
            $table->id();
            $table->foreignId('depot_id')->constrained('depots')->onDelete('cascade');
            $table->date('date');
            $table->enum('type', ['income', 'expense']);
            $table->decimal('amount', 15, 2);
            $table->string('category')->nullable(false);
            $table->string('reference_no')->nullable();
            $table->text('note')->nullable();
            $table->timestamps();

            $table->unique(['depot_id', 'category', 'reference_no'], 'unique_flow_ref');
            $table->index(['depot_id', 'date', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_transaction_flows');
    }
};

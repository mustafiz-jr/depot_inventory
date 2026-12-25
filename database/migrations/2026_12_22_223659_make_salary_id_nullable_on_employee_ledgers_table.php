<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employee_ledgers', function (Blueprint $table) {
            $table->dropForeign(['salary_id']);
            $table->unsignedBigInteger('salary_id')->nullable()->change();
            $table->foreign('salary_id')
                ->references('id')
                ->on('employee_payments')
                ->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('employee_ledgers', function (Blueprint $table) {
            $table->dropForeign(['salary_id']);
            $table->unsignedBigInteger('salary_id')->nullable(false)->change();
            $table->foreign('salary_id')
                ->references('id')
                ->on('employee_payments')
                ->cascadeOnDelete();
        });
    }
};

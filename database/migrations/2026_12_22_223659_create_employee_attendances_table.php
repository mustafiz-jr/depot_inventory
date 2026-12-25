<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employee_attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->restrictOnDelete();
            $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
            $table->date('attendance_date');
            $table->enum('status', ['full_day', 'half_day', 'absent', 'leave']);
            $table->decimal('daily_rate', 10, 2)->default(0);
            $table->decimal('earned_amount', 10, 2)->default(0);
            $table->foreignId('ledger_id')->nullable()->constrained('employee_ledgers')->nullOnDelete();
            $table->string('note')->nullable();
            $table->timestamps();

            $table->unique(['employee_id', 'attendance_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_attendances');
    }
};

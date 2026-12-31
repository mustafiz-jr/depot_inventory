<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('employee_salary_histories')) {
            Schema::create('employee_salary_histories', function (Blueprint $table) {
                $table->id();
                $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
                $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
                $table->enum('salary_type', ['fixed', 'commission'])->default('fixed');
                $table->decimal('base_salary', 12, 2)->default(0.00);
                $table->decimal('commission_rate', 5, 2)->default(0.00);
                $table->unsignedTinyInteger('mandatory_fridays_per_month')->default(0);
                $table->string('effective_from_month', 7);
                $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->text('reason')->nullable();
                $table->timestamps();

                $table->index(['depot_id', 'employee_id', 'effective_from_month'], 'esh_depot_emp_month_idx');
            });
        }

        // Safe idempotent backfill for existing employees
        $now = now();
        $fallbackMonth = Carbon::now(config('app.timezone', 'Asia/Dhaka'))->format('Y-m');

        DB::table('employees')->orderBy('id')->chunk(200, function ($employees) use ($now, $fallbackMonth) {
            foreach ($employees as $emp) {
                $exists = DB::table('employee_salary_histories')
                    ->where('employee_id', $emp->id)
                    ->exists();

                if ($exists) {
                    continue;
                }

                $effectiveMonth = $fallbackMonth;
                if (!empty($emp->joining_date)) {
                    try {
                        $effectiveMonth = Carbon::parse($emp->joining_date)->format('Y-m');
                    } catch (\Throwable $e) {
                        $effectiveMonth = $fallbackMonth;
                    }
                }

                DB::table('employee_salary_histories')->insert([
                    'depot_id' => $emp->depot_id,
                    'employee_id' => $emp->id,
                    'salary_type' => $emp->salary_type ?? 'fixed',
                    'base_salary' => $emp->salary ?? 0.00,
                    'commission_rate' => $emp->commission_rate ?? 0.00,
                    'mandatory_fridays_per_month' => $emp->mandatory_fridays_per_month ?? 0,
                    'effective_from_month' => $effectiveMonth,
                    'changed_by' => null,
                    'reason' => 'Initial backfill from existing employee record',
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_salary_histories');
    }
};

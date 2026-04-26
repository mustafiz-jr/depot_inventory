    <?php

    use Illuminate\Database\Migrations\Migration;
    use Illuminate\Database\Schema\Blueprint;
    use Illuminate\Support\Facades\Schema;

    return new class extends Migration
    {
        /**
         * Run the migrations.
         */
        // 2025_10_19_200222_create_loan_payments_table.php
        public function up(): void
        {
            Schema::create('loan_payments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('loan_id')->constrained('loans')->cascadeOnDelete();
                $table->foreignId('depot_id')->constrained('depots')->cascadeOnDelete();
                $table->string('payment_reference_no')->nullable()->unique();
                $table->decimal('amount', 15, 2);
                $table->decimal('principal_paid', 15, 2);
                $table->decimal('interest_paid', 15, 2);
                $table->date('paid_at');
                $table->string('payment_method');
                $table->text('note')->nullable();
                $table->timestamps();
            });
        }

        /**
         * Reverse the migrations.
         */
        public function down(): void
        {
            Schema::dropIfExists('loan_payments');
        }
    };

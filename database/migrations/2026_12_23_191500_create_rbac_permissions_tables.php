<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('permissions')) {
            Schema::create('permissions', function (Blueprint $table) {
                $table->id();
                $table->string('name')->unique();
                $table->string('module')->index();
                $table->string('label');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('role_permissions')) {
            Schema::create('role_permissions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('role_id')->constrained('roles')->onDelete('cascade');
                $table->foreignId('permission_id')->constrained('permissions')->onDelete('cascade');
                $table->timestamps();

                $table->unique(['role_id', 'permission_id'], 'role_permission_unique');
            });
        }

        if (!Schema::hasTable('depot_permissions')) {
            Schema::create('depot_permissions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('depot_id')->constrained('depots')->onDelete('cascade');
                $table->foreignId('permission_id')->constrained('permissions')->onDelete('cascade');
                $table->boolean('is_enabled')->default(true);
                $table->timestamps();

                $table->unique(['depot_id', 'permission_id'], 'depot_permission_unique');
            });
        }

        if (!Schema::hasTable('depot_subscriptions')) {
            Schema::create('depot_subscriptions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('depot_id')->unique()->constrained('depots')->onDelete('cascade');
                $table->enum('package_key', ['basic', 'medium', 'full', 'custom'])->default('full');
                $table->decimal('yearly_price', 10, 2)->default(15000.00);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('depot_subscriptions');
        Schema::dropIfExists('depot_permissions');
        Schema::dropIfExists('role_permissions');
        Schema::dropIfExists('permissions');
    }
};

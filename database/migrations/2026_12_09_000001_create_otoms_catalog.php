<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('username', 64)->nullable();
            $table->string('phone', 32)->nullable();
            $table->enum('role', ['customer', 'admin'])->default('customer');
            $table->boolean('is_active')->default(true);
        });

        DB::table('users')->select('id')->chunkById(100, function ($users): void {
            foreach ($users as $user) {
                DB::table('users')->where('id', $user->id)->update(['username' => 'user-'.$user->id]);
            }
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->string('username', 64)->nullable(false)->change();
            $table->unique('username');
        });

        Schema::create('categories', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 100)->unique();
        });

        Schema::create('menus', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('category_id')->constrained()->restrictOnDelete();
            $table->string('name', 120);
            $table->string('image_path', 500)->nullable();
            $table->boolean('is_active')->default(true);
        });

        Schema::create('menu_variants', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('menu_id')->constrained()->restrictOnDelete();
            $table->string('size', 50);
            $table->unsignedBigInteger('price');
            $table->unsignedInteger('stock_qty')->default(0);
            $table->boolean('is_sold_out')->default(false);
            $table->unique(['menu_id', 'size']);
        });

        Schema::create('toppings', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 100)->unique();
            $table->unsignedBigInteger('price');
            $table->string('image_path', 500)->nullable();
            $table->boolean('is_active')->default(true);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('toppings');
        Schema::dropIfExists('menu_variants');
        Schema::dropIfExists('menus');
        Schema::dropIfExists('categories');

        Schema::table('users', function (Blueprint $table): void {
            $table->dropUnique(['username']);
            $table->dropColumn(['username', 'phone', 'role', 'is_active']);
        });
    }
};

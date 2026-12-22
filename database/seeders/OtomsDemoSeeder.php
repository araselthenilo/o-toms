<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class OtomsDemoSeeder extends Seeder
{
    public function run(bool $useShowcase = false): void
    {
        if (! app()->environment('local', 'testing')) {
            $this->command?->warn('O-TOMS demo accounts are available only in local and testing environments.');

            return;
        }

        DB::transaction(function () use ($useShowcase): void {
            foreach (['customer', 'admin'] as $role) {
                $user = User::query()->firstOrNew(['email' => $role.'@otoms.test'], [
                    'name' => ucfirst($role).' Demo',
                    'username' => $role.'_demo',
                    'password' => Hash::make('otoms-demo-password'),
                ]);

                if (! $user->exists) {
                    $user->forceFill(['role' => $role, 'email_verified_at' => now()])->save();
                }
            }

            DB::table('toppings')->insertOrIgnore([
                ['name' => 'Cheese', 'price' => 3000],
                ['name' => 'Peanuts', 'price' => 2000],
            ]);

            if (! $useShowcase) {
                $category = DB::table('categories')->where('name', 'Sweet Toast')->value('id')
                    ?? DB::table('categories')->insertGetId(['name' => 'Sweet Toast']);
                $menu = DB::table('menus')->where('category_id', $category)->where('name', 'Chocolate Toast')->value('id')
                    ?? DB::table('menus')->insertGetId(['category_id' => $category, 'name' => 'Chocolate Toast']);

                DB::table('menu_variants')->insertOrIgnore([
                    ['menu_id' => $menu, 'size' => 'Regular', 'price' => 12000, 'stock_qty' => 8],
                    ['menu_id' => $menu, 'size' => 'Large', 'price' => 15000, 'stock_qty' => 5],
                ]);

                return;
            }

            foreach (config('otoms.showcase') as $name => $details) {
                $category = DB::table('categories')->where('name', $details['category'])->value('id')
                    ?? DB::table('categories')->insertGetId(['name' => $details['category']]);
                $menu = DB::table('menus')->where('category_id', $category)->where('name', $name)->value('id')
                    ?? DB::table('menus')->insertGetId([
                        'category_id' => $category,
                        'name' => $name,
                        'image_path' => $details['image'],
                    ]);

                DB::table('menu_variants')->insertOrIgnore([
                    'menu_id' => $menu,
                    'size' => 'Original',
                    'price' => $details['price'],
                    'stock_qty' => 16,
                ]);
            }
        });
    }
}

<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Menu;
use App\Models\MenuVariant;
use App\Models\Topping;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class OtomsCatalogSeeder extends Seeder
{
    public function run(): void
    {
        $catalog = [
            'Menu Gaya Baru (With Pastry)' => [
                ['name' => 'Choco Crunchy Pastry', 'image' => 'storage/menus/choco-crunchy-pastry.webp', 'M' => 23000, 'L' => 40000],
                ['name' => 'Tiramisu Crunchy Pastry', 'image' => 'storage/menus/tiramisu-crunchy-pastry.webp', 'M' => 23000, 'L' => 40000],
                ['name' => 'Green Tea Crunchy Pastry', 'image' => 'storage/menus/green-tea-crunchy-pastry.webp', 'M' => 23000, 'L' => 40000],
                ['name' => 'Tiramisu Pastry', 'image' => 'storage/menus/tiramisu-pastry.webp', 'M' => 20000, 'L' => 35000],
                ['name' => 'Strawberry Pastry', 'image' => 'storage/menus/strawberry-pastry.webp', 'M' => 20000, 'L' => 35000],
                ['name' => 'Vanila Pastry', 'image' => 'storage/menus/vanila-pastry.webp', 'M' => 20000, 'L' => 35000],
                ['name' => 'Taro Pastry', 'image' => 'storage/menus/taro-pastry.webp', 'M' => 20000, 'L' => 35000],
                ['name' => 'Cheese Pastry', 'image' => 'storage/menus/cheese-pastry.webp', 'M' => 20000, 'L' => 35000],
            ],
            'Menu Favorite' => [
                ['name' => 'Choco Crunchy', 'image' => 'storage/menus/choco-crunchy.webp', 'M' => 18000, 'L' => 30000],
                ['name' => 'Tiramisu Crunchy', 'image' => 'storage/menus/tiramisu-crunchy.webp', 'M' => 18000, 'L' => 30000],
                ['name' => 'Green Tea Crunchy', 'image' => 'storage/menus/green-tea-crunchy.webp', 'M' => 18000, 'L' => 30000],
                ['name' => 'Tiramisu', 'image' => 'storage/menus/tiramisu.webp', 'M' => 15000, 'L' => 25000],
                ['name' => 'Strawberry', 'image' => 'storage/menus/strawberry.webp', 'M' => 15000, 'L' => 25000],
                ['name' => 'Vanila', 'image' => 'storage/menus/vanila.webp', 'M' => 15000, 'L' => 25000],
                ['name' => 'Taro', 'image' => 'storage/menus/taro.webp', 'M' => 15000, 'L' => 25000],
                ['name' => 'Cheese', 'image' => 'storage/menus/cheese.webp', 'M' => 15000, 'L' => 25000],
            ],
            'Menu Classic' => [
                ['name' => 'Coklat Meses', 'image' => 'storage/menus/coklat-meses.webp', 'M' => 8000, 'L' => 15000],
                ['name' => 'Selai Blueberry', 'image' => 'storage/menus/selai-blueberry.webp', 'M' => 8000, 'L' => 15000],
                ['name' => 'Selai Strawberry', 'image' => 'storage/menus/selai-strawberry.webp', 'M' => 8000, 'L' => 15000],
            ],
        ];

        $toppings = [
            ['name' => 'Puff Pastry', 'price' => 4000, 'image' => 'storage/toppings/puff-pastry.webp'],
            ['name' => 'Almond', 'price' => 3000, 'image' => 'storage/toppings/almond.webp'],
            ['name' => 'Red Velvet Crumb', 'price' => 3000, 'image' => 'storage/toppings/red-velvet-crumb.webp'],
            ['name' => 'Oreo Crumb', 'price' => 3000, 'image' => 'storage/toppings/oreo-crumb.webp'],
            ['name' => 'Keju', 'price' => 3000, 'image' => 'storage/toppings/keju.webp'],
            ['name' => 'Kacang', 'price' => 3000, 'image' => 'storage/toppings/kacang.webp'],
        ];

        DB::transaction(function () use ($catalog, $toppings): void {
            $activeCategoryIds = [];
            $activeMenuIds = [];
            $activeVariantIds = [];

            foreach ($catalog as $categoryName => $menus) {
                $category = Category::withTrashed()->updateOrCreate(
                    ['name' => $categoryName],
                    ['deleted_at' => null],
                );
                if ($category->trashed()) {
                    $category->restore();
                }
                $activeCategoryIds[] = $category->id;

                foreach ($menus as $menuData) {
                    $menu = Menu::withTrashed()->updateOrCreate(
                        ['category_id' => $category->id, 'name' => $menuData['name']],
                        [
                            'image_path' => $menuData['image'],
                            'is_active' => true,
                            'deleted_at' => null,
                        ],
                    );
                    if ($menu->trashed()) {
                        $menu->restore();
                    }
                    $activeMenuIds[] = $menu->id;

                    foreach (['M', 'L'] as $size) {
                        $variant = MenuVariant::withTrashed()->updateOrCreate(
                            ['menu_id' => $menu->id, 'size' => $size],
                            [
                                'price' => $menuData[$size],
                                'stock_qty' => 20,
                                'is_sold_out' => false,
                                'deleted_at' => null,
                            ],
                        );
                        if ($variant->trashed()) {
                            $variant->restore();
                        }
                        $activeVariantIds[] = $variant->id;
                    }
                }
            }

            $activeToppingIds = [];
            foreach ($toppings as $toppingData) {
                $topping = Topping::withTrashed()->updateOrCreate(
                    ['name' => $toppingData['name']],
                    [
                        'price' => $toppingData['price'],
                        'image_path' => $toppingData['image'],
                        'is_active' => true,
                        'deleted_at' => null,
                    ],
                );
                if ($topping->trashed()) {
                    $topping->restore();
                }
                $activeToppingIds[] = $topping->id;
            }

            // Soft-delete old dummy records (never truncate or forceDelete).
            MenuVariant::query()->whereNotIn('id', $activeVariantIds)->each(fn (MenuVariant $v) => $v->delete());
            Menu::query()->whereNotIn('id', $activeMenuIds)->each(fn (Menu $m) => $m->delete());
            Category::query()->whereNotIn('id', $activeCategoryIds)->each(fn (Category $c) => $c->delete());
            Topping::query()->whereNotIn('id', $activeToppingIds)->each(fn (Topping $t) => $t->delete());
        });
    }
}

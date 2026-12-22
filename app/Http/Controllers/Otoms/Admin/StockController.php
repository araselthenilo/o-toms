<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Menu;
use App\Models\MenuVariant;
use App\Models\Topping;
use Inertia\Inertia;
use Inertia\Response;

class StockController extends Controller
{
    public function index(): Response
    {
        $categories = Category::query()
            ->withCount('menus')
            ->orderBy('name')
            ->get()
            ->map(fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'menusCount' => $category->menus_count,
            ]);

        $menus = Menu::query()
            ->with(['category', 'variants' => fn ($q) => $q->orderBy('price')->orderBy('id')])
            ->orderBy('id')
            ->get()
            ->map(fn (Menu $menu): array => [
                'id' => $menu->id,
                'categoryId' => $menu->category_id,
                'categoryName' => $menu->category?->name ?? 'Tanpa kategori',
                'name' => $menu->name,
                'imagePath' => $menu->image_path,
                'imageUrl' => $menu->image_path ? asset($menu->image_path) : null,
                'isActive' => $menu->is_active,
                'variants' => $menu->variants->map(fn (MenuVariant $variant): array => [
                    'id' => $variant->id,
                    'menuId' => $variant->menu_id,
                    'size' => $variant->size,
                    'price' => $variant->price,
                    'stockQty' => $variant->stock_qty,
                    'isSoldOut' => $variant->is_sold_out,
                ])->values(),
            ]);

        $toppings = Topping::query()
            ->orderBy('name')
            ->get()
            ->map(fn (Topping $topping): array => [
                'id' => $topping->id,
                'name' => $topping->name,
                'price' => $topping->price,
                'imagePath' => $topping->image_path,
                'imageUrl' => $topping->image_path ? asset($topping->image_path) : null,
                'isActive' => $topping->is_active,
            ]);

        $allVariants = MenuVariant::query()->with('menu')->get();
        $outOfStock = $allVariants->filter(
            fn (MenuVariant $variant): bool => $variant->is_sold_out || $variant->stock_qty === 0
        );
        $lowStock = $allVariants->filter(
            fn (MenuVariant $variant): bool => ! $variant->is_sold_out && $variant->stock_qty > 0 && $variant->stock_qty <= 5
        );
        $firstOut = $outOfStock->first();

        return Inertia::render('admin/stock', [
            'categories' => $categories,
            'menus' => $menus,
            'toppings' => $toppings,
            'summary' => [
                'totalItems' => $allVariants->count() + $toppings->count(),
                'menuCount' => $menus->count(),
                'toppingCount' => $toppings->count(),
                'lowStockCount' => $lowStock->count(),
                'outOfStockCount' => $outOfStock->count(),
                'outOfStockLabel' => $firstOut
                    ? ($firstOut->menu?->name ?? 'Varian').' ('.$firstOut->size.')'
                    : 'Semua varian tersedia',
            ],
            'lastUpdated' => now()->toIso8601String(),
        ]);
    }
}

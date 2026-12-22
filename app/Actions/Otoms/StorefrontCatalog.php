<?php

namespace App\Actions\Otoms;

use App\Models\Menu;
use App\Models\MenuVariant;
use App\Models\Topping;
use App\Models\User;

class StorefrontCatalog
{
    /** @return array<string, mixed> */
    public function props(?User $user): array
    {
        $showcase = config('otoms.showcase');
        $menus = Menu::query()->where('is_active', true)->whereHas('category')->with(['category', 'variants'])->orderBy('id')->get();

        return [
            'menus' => $menus->map(function (Menu $menu) use ($showcase): array {
                $details = $showcase[$menu->name] ?? [];
                $referenceImage = $details['image'] ?? match ([$menu->category->name, $menu->name]) {
                    ['Sweet Toast', 'Chocolate Toast'] => $showcase['Choco Crunch Toast']['image'],
                    default => null,
                };
                $image = $menu->image_path ?: $referenceImage;

                return [
                    'id' => $menu->id,
                    'name' => $menu->name,
                    'category' => $menu->category->name,
                    'description' => $details['description'] ?? null,
                    'badge' => $details['badge'] ?? $menu->category->name,
                    'image' => $image ? asset($image) : null,
                    'fallbackImage' => $referenceImage && $referenceImage !== $image ? asset($referenceImage) : null,
                    'variants' => $menu->variants->sortBy('price')->values()->map(fn (MenuVariant $variant): array => [
                        'id' => $variant->id,
                        'size' => $variant->size,
                        'price' => $variant->price,
                        'available' => $variant->is_sold_out ? 0 : min(99, $variant->stock_qty),
                    ]),
                ];
            }),
            'toppings' => Topping::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'price']),
            'canOrder' => $user?->role === 'customer' && $user->is_active,
            'requiresLogin' => $user === null,
        ];
    }
}

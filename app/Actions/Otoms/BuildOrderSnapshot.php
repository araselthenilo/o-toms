<?php

namespace App\Actions\Otoms;

use App\Models\MenuVariant;
use App\Models\Topping;
use Illuminate\Validation\ValidationException;

class BuildOrderSnapshot
{
    /**
     * Build server-authoritative order item snapshots and total price strictly from live DB rows.
     *
     * @param  list<array{variant_id: int, quantity: int, toppings: list<array{id: int, quantity_per_portion: int}>}>  $lines
     * @return array{
     *     items: list<array{
     *         variant_id: int,
     *         menu_name_at_order: string,
     *         size_at_order: string,
     *         quantity: int,
     *         unit_price: int,
     *         subtotal_price: int,
     *         toppings: array<int, array{topping_name_at_order: string, quantity_per_portion: int, unit_price_at_order: int}>
     *     }>,
     *     total_price: int,
     *     variant_quantities: array<int, int>
     * }
     */
    public function handle(array $lines, string $errorKey = 'cart'): array
    {
        if ($lines === []) {
            throw ValidationException::withMessages([$errorKey => 'Select at least one menu item.']);
        }

        $variantIds = array_values(array_unique(array_map(fn (array $line): int => (int) $line['variant_id'], $lines)));
        $variants = MenuVariant::query()
            ->whereIn('id', $variantIds)
            ->with('menu')
            ->get()
            ->keyBy('id');

        $toppingIds = [];
        foreach ($lines as $line) {
            foreach ($line['toppings'] as $topping) {
                $toppingIds[] = (int) $topping['id'];
            }
        }
        $toppingIds = array_values(array_unique($toppingIds));
        $toppings = $toppingIds === []
            ? collect()
            : Topping::query()->whereIn('id', $toppingIds)->get()->keyBy('id');

        /** @var array<int, int> $variantQuantities */
        $variantQuantities = [];
        foreach ($lines as $line) {
            $vid = (int) $line['variant_id'];
            $qty = (int) $line['quantity'];
            $variantQuantities[$vid] = ($variantQuantities[$vid] ?? 0) + $qty;
        }

        foreach ($variantQuantities as $vid => $totalQty) {
            $variant = $variants->get($vid);
            if (! $variant || ! $variant->menu || ! $variant->menu->is_active || $variant->is_sold_out || $variant->stock_qty < $totalQty) {
                throw ValidationException::withMessages([$errorKey => 'There are too few portions available for one of the sizes selected.']);
            }
        }

        $items = [];
        $totalPrice = 0;

        foreach ($lines as $line) {
            /** @var MenuVariant $variant */
            $variant = $variants->get((int) $line['variant_id']);
            $qty = (int) $line['quantity'];
            $toppingTotal = 0;
            $toppingAttachments = [];

            foreach ($line['toppings'] as $toppingInput) {
                $toppingId = (int) $toppingInput['id'];
                $qtyPerPortion = max(1, (int) $toppingInput['quantity_per_portion']);
                $topping = $toppings->get($toppingId);

                if (! $topping || ! $topping->is_active) {
                    throw ValidationException::withMessages([$errorKey => 'One of the selected toppings is no longer available.']);
                }

                $toppingTotal += $topping->price * $qtyPerPortion;
                $toppingAttachments[$topping->id] = [
                    'topping_name_at_order' => $topping->name,
                    'quantity_per_portion' => $qtyPerPortion,
                    'unit_price_at_order' => $topping->price,
                ];
            }

            $subtotal = $qty * ($variant->price + $toppingTotal);
            $totalPrice += $subtotal;

            $items[] = [
                'variant_id' => $variant->id,
                'menu_name_at_order' => $variant->menu->name,
                'size_at_order' => $variant->size,
                'quantity' => $qty,
                'unit_price' => $variant->price,
                'subtotal_price' => $subtotal,
                'toppings' => $toppingAttachments,
            ];
        }

        return [
            'items' => $items,
            'total_price' => $totalPrice,
            'variant_quantities' => $variantQuantities,
        ];
    }
}

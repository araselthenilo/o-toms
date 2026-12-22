<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Otoms\Admin\AdjustVariantStockRequest;
use App\Http\Requests\Otoms\Admin\StoreMenuVariantRequest;
use App\Http\Requests\Otoms\Admin\UpdateMenuVariantRequest;
use App\Models\Menu;
use App\Models\MenuVariant;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class MenuVariantController extends Controller
{
    public function store(StoreMenuVariantRequest $request, Menu $menu): RedirectResponse
    {
        $stockQty = $request->integer('stock_qty');
        $variant = $menu->variants()->create([
            'size' => $request->string('size')->trim()->value(),
            'price' => $request->integer('price'),
            'stock_qty' => $stockQty,
            'is_sold_out' => $request->has('is_sold_out') ? $request->boolean('is_sold_out') : $stockQty === 0,
        ]);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'menu_variant',
            'entity_id' => $variant->id,
            'menu_id' => $menu->id,
            'action' => 'created',
            'changes' => $variant->only(['size', 'price', 'stock_qty', 'is_sold_out']),
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Varian ditambahkan.');
    }

    public function update(UpdateMenuVariantRequest $request, MenuVariant $variant): RedirectResponse
    {
        $before = $variant->only(['size', 'price', 'stock_qty', 'is_sold_out']);
        $stockQty = $request->integer('stock_qty');

        $variant->update([
            'size' => $request->string('size')->trim()->value(),
            'price' => $request->integer('price'),
            'stock_qty' => $stockQty,
            'is_sold_out' => $request->has('is_sold_out') ? $request->boolean('is_sold_out') : $stockQty === 0,
        ]);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'menu_variant',
            'entity_id' => $variant->id,
            'menu_id' => $variant->menu_id,
            'action' => 'updated',
            'before' => $before,
            'after' => $variant->only(['size', 'price', 'stock_qty', 'is_sold_out']),
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Varian diperbarui.');
    }

    public function adjustStock(AdjustVariantStockRequest $request, MenuVariant $variant): RedirectResponse
    {
        $before = $variant->only(['stock_qty', 'is_sold_out']);
        $stockQty = $request->integer('stock_qty');

        $variant->update([
            'stock_qty' => $stockQty,
            'is_sold_out' => $request->has('is_sold_out') ? $request->boolean('is_sold_out') : $stockQty === 0,
        ]);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'menu_variant',
            'entity_id' => $variant->id,
            'menu_id' => $variant->menu_id,
            'action' => 'stock_adjusted',
            'before' => $before,
            'after' => $variant->only(['stock_qty', 'is_sold_out']),
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Stok varian diperbarui.');
    }

    public function destroy(Request $request, MenuVariant $variant): RedirectResponse
    {
        $variant->delete();

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'menu_variant',
            'entity_id' => $variant->id,
            'menu_id' => $variant->menu_id,
            'action' => 'soft_deleted',
            'before' => ['size' => $variant->size, 'price' => $variant->price],
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Varian diarsipkan.');
    }
}

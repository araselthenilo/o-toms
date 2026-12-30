<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Otoms\Admin\MoveMenuCategoryRequest;
use App\Http\Requests\Otoms\Admin\StoreMenuRequest;
use App\Http\Requests\Otoms\Admin\ToggleAvailabilityRequest;
use App\Http\Requests\Otoms\Admin\UpdateMenuRequest;
use App\Models\Menu;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class MenuController extends Controller
{
    public function store(StoreMenuRequest $request): RedirectResponse
    {
        $imagePath = $request->hasFile('image')
            ? 'storage/'.$request->file('image')->store('menus', 'public')
            : null;

        $menu = DB::transaction(function () use ($request, $imagePath): Menu {
            $menu = Menu::query()->create([
                'category_id' => $request->integer('category_id'),
                'name' => $request->string('name')->trim()->value(),
                'image_path' => $imagePath,
                'is_active' => $request->has('is_active') ? $request->boolean('is_active') : true,
            ]);

            $initialSize = $request->string('initial_size')->trim()->value();
            if ($initialSize !== '') {
                $menu->variants()->create([
                    'size' => $initialSize,
                    'price' => $request->integer('initial_price'),
                    'stock_qty' => $request->integer('initial_stock_qty'),
                    'is_sold_out' => $request->integer('initial_stock_qty') === 0,
                ]);
            }

            return $menu;
        });

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'menu',
            'entity_id' => $menu->id,
            'action' => 'created',
            'changes' => [
                'category_id' => $menu->category_id,
                'name' => $menu->name,
                'image_path' => $menu->image_path,
                'is_active' => $menu->is_active,
            ],
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Menu berhasil ditambahkan.');
    }

    public function update(UpdateMenuRequest $request, Menu $menu): RedirectResponse
    {
        $before = $menu->only(['category_id', 'name', 'image_path', 'is_active']);
        $payload = [
            'category_id' => $request->integer('category_id'),
            'name' => $request->string('name')->trim()->value(),
            'is_active' => $request->has('is_active') ? $request->boolean('is_active') : $menu->is_active,
        ];

        if ($request->hasFile('image')) {
            $payload['image_path'] = 'storage/'.$request->file('image')->store('menus', 'public');
        }

        $menu->update($payload);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'menu',
            'entity_id' => $menu->id,
            'action' => 'updated',
            'before' => $before,
            'after' => $menu->only(['category_id', 'name', 'image_path', 'is_active']),
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Menu diperbarui.');
    }

    public function updateCategory(MoveMenuCategoryRequest $request, Menu $menu): RedirectResponse
    {
        $toCategoryId = $request->integer('category_id');

        $fromCategoryId = DB::transaction(function () use ($menu, $toCategoryId): int {
            $locked = Menu::query()->lockForUpdate()->findOrFail($menu->id);
            $previousCategoryId = (int) $locked->category_id;

            if ($previousCategoryId !== $toCategoryId) {
                $locked->update(['category_id' => $toCategoryId]);
            }

            return $previousCategoryId;
        });

        if ($fromCategoryId !== $toCategoryId) {
            Log::info('catalog.audit', [
                'actor_id' => $request->user()->id,
                'actor_name' => $request->user()->name,
                'entity' => 'menu',
                'entity_id' => $menu->id,
                'action' => 'category_moved',
                'from_category_id' => $fromCategoryId,
                'to_category_id' => $toCategoryId,
            ]);
        }

        return to_route('otoms.admin.stock')->with('status', 'Kategori menu diperbarui.');
    }

    public function toggle(ToggleAvailabilityRequest $request, Menu $menu): RedirectResponse
    {
        $before = $menu->is_active;
        $menu->update(['is_active' => $request->boolean('is_active')]);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'menu',
            'entity_id' => $menu->id,
            'action' => 'availability_toggled',
            'before' => ['is_active' => $before],
            'after' => ['is_active' => $menu->is_active],
        ]);

        return to_route('otoms.admin.stock')->with('status', $menu->is_active ? 'Menu diaktifkan.' : 'Menu dinonaktifkan.');
    }

    public function destroy(Request $request, Menu $menu): RedirectResponse
    {
        $menu->delete();

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'menu',
            'entity_id' => $menu->id,
            'action' => 'soft_deleted',
            'before' => ['name' => $menu->name],
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Menu diarsipkan.');
    }
}

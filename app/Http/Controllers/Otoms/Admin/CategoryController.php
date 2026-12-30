<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Otoms\Admin\AssignCategoryMenusRequest;
use App\Http\Requests\Otoms\Admin\StoreCategoryRequest;
use App\Http\Requests\Otoms\Admin\UpdateCategoryRequest;
use App\Models\Category;
use App\Models\Menu;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class CategoryController extends Controller
{
    public function store(StoreCategoryRequest $request): RedirectResponse
    {
        $category = Category::query()->create([
            'name' => $request->string('name')->trim()->value(),
        ]);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'category',
            'entity_id' => $category->id,
            'action' => 'created',
            'changes' => ['name' => $category->name],
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Kategori ditambahkan.');
    }

    public function update(UpdateCategoryRequest $request, Category $category): RedirectResponse
    {
        $before = ['name' => $category->name];
        $category->update([
            'name' => $request->string('name')->trim()->value(),
        ]);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'category',
            'entity_id' => $category->id,
            'action' => 'updated',
            'before' => $before,
            'after' => ['name' => $category->name],
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Kategori diperbarui.');
    }

    public function assignMenus(AssignCategoryMenusRequest $request, Category $category): RedirectResponse
    {
        $menuIds = array_values(array_unique(array_map('intval', $request->validated('menu_ids'))));

        $moves = DB::transaction(function () use ($menuIds, $category): array {
            $menus = Menu::query()
                ->whereIn('id', $menuIds)
                ->lockForUpdate()
                ->get(['id', 'category_id']);

            $changes = [];
            $idsToUpdate = [];

            foreach ($menus as $menu) {
                if ((int) $menu->category_id === (int) $category->id) {
                    continue;
                }

                $changes[] = [
                    'menu_id' => $menu->id,
                    'from_category_id' => $menu->category_id,
                    'to_category_id' => $category->id,
                ];
                $idsToUpdate[] = $menu->id;
            }

            if ($idsToUpdate !== []) {
                Menu::query()
                    ->whereIn('id', $idsToUpdate)
                    ->update(['category_id' => $category->id]);
            }

            return $changes;
        });

        if ($moves !== []) {
            Log::info('catalog.audit', [
                'actor_id' => $request->user()->id,
                'actor_name' => $request->user()->name,
                'entity' => 'category',
                'entity_id' => $category->id,
                'action' => 'menus_assigned',
                'to_category_id' => $category->id,
                'moved_count' => count($moves),
                'moves' => $moves,
            ]);
        }

        $message = $moves !== []
            ? count($moves).' menu dipindahkan ke '.$category->name.'.'
            : 'Semua menu terpilih sudah berada di kategori ini.';

        return to_route('otoms.admin.stock')->with('status', $message);
    }

    public function destroy(Request $request, Category $category): RedirectResponse
    {
        if ($category->menus()->exists()) {
            throw ValidationException::withMessages([
                'category' => 'Pindahkan atau arsipkan semua menu di kategori ini terlebih dahulu sebelum menghapus kategori.',
            ]);
        }

        $category->delete();

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'category',
            'entity_id' => $category->id,
            'action' => 'soft_deleted',
            'before' => ['name' => $category->name],
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Kategori diarsipkan.');
    }
}

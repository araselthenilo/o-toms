<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Otoms\Admin\StoreCategoryRequest;
use App\Http\Requests\Otoms\Admin\UpdateCategoryRequest;
use App\Models\Category;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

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

    public function destroy(Request $request, Category $category): RedirectResponse
    {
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

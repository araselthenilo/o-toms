<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Otoms\Admin\StoreToppingRequest;
use App\Http\Requests\Otoms\Admin\ToggleAvailabilityRequest;
use App\Http\Requests\Otoms\Admin\UpdateToppingRequest;
use App\Models\Topping;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class ToppingController extends Controller
{
    public function store(StoreToppingRequest $request): RedirectResponse
    {
        $imagePath = $request->hasFile('image')
            ? 'storage/'.$request->file('image')->store('toppings', 'public')
            : null;

        $topping = Topping::query()->create([
            'name' => $request->string('name')->trim()->value(),
            'price' => $request->integer('price'),
            'image_path' => $imagePath,
            'is_active' => $request->has('is_active') ? $request->boolean('is_active') : true,
        ]);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'topping',
            'entity_id' => $topping->id,
            'action' => 'created',
            'changes' => $topping->only(['name', 'price', 'image_path', 'is_active']),
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Topping ditambahkan.');
    }

    public function update(UpdateToppingRequest $request, Topping $topping): RedirectResponse
    {
        $before = $topping->only(['name', 'price', 'image_path', 'is_active']);
        $payload = [
            'name' => $request->string('name')->trim()->value(),
            'price' => $request->integer('price'),
            'is_active' => $request->has('is_active') ? $request->boolean('is_active') : $topping->is_active,
        ];

        if ($request->hasFile('image')) {
            $payload['image_path'] = 'storage/'.$request->file('image')->store('toppings', 'public');
        }

        $topping->update($payload);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'topping',
            'entity_id' => $topping->id,
            'action' => 'updated',
            'before' => $before,
            'after' => $topping->only(['name', 'price', 'image_path', 'is_active']),
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Topping diperbarui.');
    }

    public function toggle(ToggleAvailabilityRequest $request, Topping $topping): RedirectResponse
    {
        $before = $topping->is_active;
        $topping->update(['is_active' => $request->boolean('is_active')]);

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'topping',
            'entity_id' => $topping->id,
            'action' => 'availability_toggled',
            'before' => ['is_active' => $before],
            'after' => ['is_active' => $topping->is_active],
        ]);

        return to_route('otoms.admin.stock')->with('status', $topping->is_active ? 'Topping diaktifkan.' : 'Topping dinonaktifkan.');
    }

    public function destroy(Request $request, Topping $topping): RedirectResponse
    {
        $topping->delete();

        Log::info('catalog.audit', [
            'actor_id' => $request->user()->id,
            'actor_name' => $request->user()->name,
            'entity' => 'topping',
            'entity_id' => $topping->id,
            'action' => 'soft_deleted',
            'before' => ['name' => $topping->name, 'price' => $topping->price],
        ]);

        return to_route('otoms.admin.stock')->with('status', 'Topping diarsipkan.');
    }
}

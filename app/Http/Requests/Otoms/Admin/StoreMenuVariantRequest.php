<?php

namespace App\Http\Requests\Otoms\Admin;

use App\Models\Menu;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMenuVariantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var Menu|int|string|null $menu */
        $menu = $this->route('menu');
        $menuId = $menu instanceof Menu ? $menu->getKey() : $menu;

        return [
            'size' => [
                'required',
                'string',
                'max:50',
                Rule::unique('menu_variants', 'size')
                    ->where('menu_id', $menuId)
                    ->whereNull('deleted_at'),
            ],
            'price' => ['required', 'integer', 'min:0'],
            'stock_qty' => ['required', 'integer', 'min:0'],
            'is_sold_out' => ['sometimes', 'boolean'],
        ];
    }
}

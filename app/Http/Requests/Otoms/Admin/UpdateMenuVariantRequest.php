<?php

namespace App\Http\Requests\Otoms\Admin;

use App\Models\MenuVariant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateMenuVariantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var MenuVariant|null $variant */
        $variant = $this->route('variant');
        $menuId = $variant instanceof MenuVariant ? $variant->menu_id : null;
        $variantId = $variant instanceof MenuVariant ? $variant->getKey() : $variant;

        return [
            'size' => [
                'required',
                'string',
                'max:50',
                Rule::unique('menu_variants', 'size')
                    ->where('menu_id', $menuId)
                    ->ignore($variantId)
                    ->whereNull('deleted_at'),
            ],
            'price' => ['required', 'integer', 'min:0'],
            'stock_qty' => ['required', 'integer', 'min:0'],
            'is_sold_out' => ['sometimes', 'boolean'],
        ];
    }
}

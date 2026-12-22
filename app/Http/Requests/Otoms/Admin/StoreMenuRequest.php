<?php

namespace App\Http\Requests\Otoms\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMenuRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'category_id' => [
                'required',
                'integer',
                Rule::exists('categories', 'id')->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:120'],
            'image' => ['nullable', 'image', 'max:2048'],
            'is_active' => ['sometimes', 'boolean'],
            'initial_size' => ['nullable', 'string', 'max:50'],
            'initial_price' => ['required_with:initial_size', 'nullable', 'integer', 'min:0'],
            'initial_stock_qty' => ['required_with:initial_size', 'nullable', 'integer', 'min:0'],
        ];
    }
}

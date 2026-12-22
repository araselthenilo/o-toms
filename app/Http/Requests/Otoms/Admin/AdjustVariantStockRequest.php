<?php

namespace App\Http\Requests\Otoms\Admin;

use Illuminate\Foundation\Http\FormRequest;

class AdjustVariantStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'stock_qty' => ['required', 'integer', 'min:0'],
            'is_sold_out' => ['sometimes', 'boolean'],
        ];
    }
}

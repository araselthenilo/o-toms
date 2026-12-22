<?php

namespace App\Http\Requests\Otoms\Admin;

use App\Models\Topping;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateToppingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var Topping|int|string|null $topping */
        $topping = $this->route('topping');
        $id = $topping instanceof Topping ? $topping->getKey() : $topping;

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('toppings', 'name')
                    ->ignore($id)
                    ->whereNull('deleted_at'),
            ],
            'price' => ['required', 'integer', 'min:0'],
            'image' => ['nullable', 'image', 'max:2048'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}

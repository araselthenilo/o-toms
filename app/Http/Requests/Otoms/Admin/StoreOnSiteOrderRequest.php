<?php

namespace App\Http\Requests\Otoms\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreOnSiteOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'idempotency_key' => ['required', 'uuid'],
            'fulfillment_type' => ['required', 'in:dine_in,pickup'],
            'payment_method' => ['required', 'in:cash,qris'],
            'mark_as_paid' => ['sometimes', 'boolean'],
            'customer_name' => ['nullable', 'string', 'max:100'],
            'delivery_phone' => ['nullable', 'string', 'max:32'],
            'custom_note' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.variant_id' => ['required', 'integer', 'min:1'],
            'items.*.quantity' => ['required', 'integer', 'between:1,99'],
            'items.*.topping_ids' => ['sometimes', 'array', 'max:20'],
            'items.*.topping_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
        ];
    }
}

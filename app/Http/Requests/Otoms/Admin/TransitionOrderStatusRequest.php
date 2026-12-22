<?php

namespace App\Http\Requests\Otoms\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TransitionOrderStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'to_status' => [
                'required',
                'string',
                Rule::in(['preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled']),
            ],
            'note' => [
                'required_if:to_status,cancelled',
                'nullable',
                'string',
                'max:255',
            ],
        ];
    }
}

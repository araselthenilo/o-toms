<?php

namespace App\Http\Requests\Otoms\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AssignCategoryMenusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'menu_ids' => ['required', 'array', 'min:1'],
            'menu_ids.*' => [
                'integer',
                'distinct',
                Rule::exists('menus', 'id')->whereNull('deleted_at'),
            ],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'menu_ids.required' => 'Pilih minimal satu menu untuk dipindahkan.',
            'menu_ids.min' => 'Pilih minimal satu menu untuk dipindahkan.',
            'menu_ids.*.exists' => 'Salah satu menu yang dipilih tidak ditemukan atau sudah diarsipkan.',
        ];
    }
}

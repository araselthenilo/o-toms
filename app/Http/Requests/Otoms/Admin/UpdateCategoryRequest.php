<?php

namespace App\Http\Requests\Otoms\Admin;

use App\Models\Category;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var Category|int|string|null $category */
        $category = $this->route('category');
        $id = $category instanceof Category ? $category->getKey() : $category;

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('categories', 'name')
                    ->ignore($id)
                    ->whereNull('deleted_at'),
            ],
        ];
    }
}

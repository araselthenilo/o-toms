<?php

namespace App\Http\Requests\Otoms\Admin;

use App\Enums\OrderStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FinanceFilterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_active && $this->user()->role === 'admin';
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'period' => ['nullable', 'string', Rule::in(['daily', 'monthly', 'custom'])],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'sales_channel' => ['nullable', 'string', Rule::in(['all', 'online', 'on_site'])],
            'payment_method' => ['nullable', 'string', Rule::in(['all', 'cash', 'qris'])],
            'order_status' => [
                'nullable',
                'string',
                Rule::in(['all', ...array_map(fn (OrderStatus $s): string => $s->value, OrderStatus::cases())]),
            ],
            'search' => ['nullable', 'string', 'max:100'],
        ];
    }

    /**
     * Gracefully normalize query parameters so malformed URLs fall back cleanly instead of 500ing.
     *
     * @return array{
     *     period: 'daily'|'monthly'|'custom',
     *     date_from: ?string,
     *     date_to: ?string,
     *     sales_channel: 'all'|'online'|'on_site',
     *     payment_method: 'all'|'cash'|'qris',
     *     order_status: string,
     *     search: string
     * }
     */
    public function filters(): array
    {
        $period = $this->query('period');
        if (! is_string($period) || ! in_array($period, ['daily', 'monthly', 'custom'], true)) {
            $period = 'daily';
        }

        $dateFrom = $this->query('date_from');
        $dateFrom = is_string($dateFrom) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateFrom) === 1
            ? $dateFrom
            : null;

        $dateTo = $this->query('date_to');
        $dateTo = is_string($dateTo) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateTo) === 1
            ? $dateTo
            : null;

        $channel = $this->query('sales_channel');
        if (! is_string($channel) || ! in_array($channel, ['all', 'online', 'on_site'], true)) {
            $channel = 'all';
        }

        $payment = $this->query('payment_method');
        if (! is_string($payment) || ! in_array($payment, ['all', 'cash', 'qris'], true)) {
            $payment = 'all';
        }

        $validStatuses = ['all', ...array_map(fn (OrderStatus $s): string => $s->value, OrderStatus::cases())];
        $status = $this->query('order_status');
        if (! is_string($status) || ! in_array($status, $validStatuses, true)) {
            $status = 'all';
        }

        $search = $this->query('search');
        $search = is_string($search) ? mb_substr(trim($search), 0, 100) : '';

        return [
            'period' => $period,
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'sales_channel' => $channel,
            'payment_method' => $payment,
            'order_status' => $status,
            'search' => $search,
        ];
    }
}

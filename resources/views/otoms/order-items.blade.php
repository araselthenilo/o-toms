<ul class="ola-qris-items" aria-label="Item pesanan">
    @foreach ($order->items as $item)
        <li>
            <span>{{ $item->quantity }} × {{ $item->menu_name_at_order }} · {{ $item->size_at_order }}
                @if ($item->toppings->isNotEmpty())
                    <small>{{ $item->toppings->pluck('pivot.topping_name_at_order')->join(', ') }}</small>
                @endif
            </span>
            <strong>Rp{{ number_format($item->subtotal_price, 0, ',', '.') }}</strong>
        </li>
    @endforeach
    @if ($order->delivery_fee)
        <li><span>Biaya antar</span><strong>Rp{{ number_format($order->delivery_fee, 0, ',', '.') }}</strong></li>
    @endif
</ul>

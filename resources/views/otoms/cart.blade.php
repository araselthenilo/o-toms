@extends('otoms.layout')
@section('title', 'Your cart')

@section('content')
    @php
        $selectedIds = old('line_ids', $lines->where('is_selected')->pluck('id')->all());
        $selectedIds = array_map('strval', array_filter((array) $selectedIds, 'is_scalar'));
    @endphp
    @if ($lines->isEmpty())
        <p>Your cart is empty. <a href="{{ route('otoms.shop') }}">Browse the menu</a>.</p>
    @else
        <div class="cart-columns">
            <section class="stack" aria-label="Cart items">
                @foreach ($lines as $line)
                    <article class="card">
                        <label class="choice">
                            <input form="checkout" type="checkbox" name="line_ids[]" value="{{ $line->id }}"
                                @checked(in_array((string) $line->id, $selectedIds, true))>
                            Include {{ $line->variant->menu->name }}, {{ $line->variant->size }} in checkout
                        </label>
                        <p class="muted">{{ $line->toppings->pluck('name')->join(', ') ?: 'No toppings' }}</p>
                        <form method="POST" action="{{ route('otoms.cart.change', $line->id) }}" class="row">
                            @csrf
                            @method('PATCH')
                            <input type="hidden" name="is_selected" value="{{ (int) $line->is_selected }}">
                            <label>Quantity <input type="number" name="quantity" value="{{ $line->quantity }}" min="1" max="99" required></label>
                            <button class="secondary">Update</button>
                        </form>
                        <form method="POST" action="{{ route('otoms.cart.change', $line->id) }}">
                            @csrf
                            @method('PATCH')
                            <button class="quiet" name="quantity" value="0">Remove</button>
                        </form>
                    </article>
                @endforeach
            </section>
            <form class="card stack" id="checkout" method="POST" action="{{ route('otoms.checkout') }}">
                @csrf
                <input type="hidden" name="request_id" value="{{ $requestId }}">
                <h2>Checkout</h2>
                <label>Fulfillment
                    <select name="fulfillment_type">
                        <option value="pickup">Pickup</option>
                        <option value="delivery" @selected(old('fulfillment_type') === 'delivery')>Delivery</option>
                    </select>
                </label>
                <div class="stack" data-delivery>
                    <label>Delivery address <textarea name="delivery_address" maxlength="1000">{{ old('delivery_address') }}</textarea></label>
                    <label>Delivery phone <input type="tel" name="delivery_phone" maxlength="32" value="{{ old('delivery_phone') }}"></label>
                </div>
                <label>Order note <textarea name="custom_note" maxlength="500">{{ old('custom_note') }}</textarea></label>
                <button>Go to QRIS payment</button>
            </form>
        </div>
        <script>
            const fulfillment = document.querySelector('select[name="fulfillment_type"]');
            const delivery = document.querySelector('[data-delivery]');
            function updateDeliveryFields() {
                const isDelivery = fulfillment.value === 'delivery';
                delivery.hidden = !isDelivery;
                delivery.querySelectorAll('input, textarea').forEach(field => {
                    field.required = isDelivery;
                    field.disabled = !isDelivery;
                });
            }
            fulfillment.addEventListener('change', updateDeliveryFields);
            updateDeliveryFields();
        </script>
    @endif
@endsection


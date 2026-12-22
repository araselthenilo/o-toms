@extends('otoms.layout')
@section('title', 'Menu')

@section('content')
    <div class="grid">
        @forelse ($menus as $menu)
            <article class="card">
                @if ($menu->image_path)
                    <img class="menu-photo" src="{{ asset($menu->image_path) }}" alt="">
                @endif
                <p class="muted">{{ $menu->category->name }}</p>
                <h2>{{ $menu->name }}</h2>
                @if ($menu->variants->contains(fn ($variant) => ! $variant->is_sold_out && $variant->stock_qty > 0))
                    <form method="POST" action="{{ route('otoms.cart.add') }}" class="stack">
                        @csrf
                        <label>Size
                            <select name="variant_id" required>
                                @foreach ($menu->variants as $variant)
                                    <option value="{{ $variant->id }}" @disabled($variant->is_sold_out || $variant->stock_qty < 1)>
                                        {{ $variant->size }} · Rp{{ number_format($variant->price, 0, ',', '.') }}
                                        @if ($variant->is_sold_out || $variant->stock_qty < 1) · Sold out @endif
                                    </option>
                                @endforeach
                            </select>
                        </label>
                        @if ($toppings->isNotEmpty())
                            <fieldset>
                                <legend>Toppings</legend>
                                @foreach ($toppings as $topping)
                                    <label class="choice">
                                        <input type="checkbox" name="topping_ids[]" value="{{ $topping->id }}">
                                        {{ $topping->name }} · Rp{{ number_format($topping->price, 0, ',', '.') }}
                                    </label>
                                @endforeach
                            </fieldset>
                        @endif
                        <label>Quantity <input type="number" name="quantity" value="1" min="1" max="99" required></label>
                        <button>Add to cart</button>
                    </form>
                @else
                    <p>Sold out</p>
                @endif
            </article>
        @empty
            <p>There are no menu items available.</p>
        @endforelse
    </div>
@endsection


@extends('otoms.layout')
@section('title', 'QRIS verification')

@section('content')
    <div class="stack">
        @forelse ($orders as $order)
            <article class="card">
                <div class="summary">
                    <div>
                        <h2>{{ $order->order_number }}</h2>
                        <p class="muted">{{ $order->customer->name }} · {{ ucfirst($order->fulfillment_type) }}</p>
                    </div>
                    <strong>Rp{{ number_format($order->total_price, 0, ',', '.') }}</strong>
                </div>
                @if ($order->order_status === \App\Enums\OrderStatus::PaymentReview)
                    <p class="notice">Payment recorded. This order needs stock review.</p>
                @else
                    <form method="POST" action="{{ route('otoms.admin.payments.confirm', $order->order_number) }}" class="row">
                        @csrf
                        <label>Amount received (Rp)
                            <input type="number" name="received_amount" min="0" step="1" required>
                        </label>
                        <button>Verify payment</button>
                    </form>
                @endif
            </article>
        @empty
            <p>There are no QRIS payments awaiting verification or review.</p>
        @endforelse
        @if ($orders->hasPages())
            <nav class="row" aria-label="Payment pages">
                @if ($orders->previousPageUrl()) <a href="{{ $orders->previousPageUrl() }}">Previous</a> @endif
                <span>Page {{ $orders->currentPage() }} of {{ $orders->lastPage() }}</span>
                @if ($orders->nextPageUrl()) <a href="{{ $orders->nextPageUrl() }}">Next</a> @endif
            </nav>
        @endif
    </div>
@endsection


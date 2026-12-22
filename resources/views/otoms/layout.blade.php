<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title') · Ola Toast</title>
    <link rel="stylesheet" href="{{ asset('otoms.css') }}">
</head>
<body>
    <header class="top">
        <nav aria-label="Main navigation">
            <a class="brand" href="{{ auth()->user()->role === 'admin' ? route('otoms.admin.payments') : route('otoms.shop') }}">Ola Toast</a>
            @if (auth()->user()->role === 'customer')
                <a href="{{ route('otoms.shop') }}">Menu</a>
                <a href="{{ route('otoms.cart') }}">Cart</a>
            @else
                <a href="{{ route('otoms.admin.payments') }}">Payments</a>
            @endif
            <form method="POST" action="{{ route('logout') }}">
                @csrf
                <button class="quiet" type="submit">Sign out</button>
            </form>
        </nav>
    </header>
    <main>
        <h1>@yield('title')</h1>
        @if (session('status'))
            <p class="notice" role="status">{{ session('status') }}</p>
        @endif
        @if ($errors->any())
            <ul class="error" role="alert">
                @foreach ($errors->all() as $message)
                    <li>{{ $message }}</li>
                @endforeach
            </ul>
        @endif
        @yield('content')
    </main>
</body>
</html>


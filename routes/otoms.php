<?php

use App\Http\Controllers\Otoms\Admin\CategoryController;
use App\Http\Controllers\Otoms\Admin\DashboardController;
use App\Http\Controllers\Otoms\Admin\FinanceController;
use App\Http\Controllers\Otoms\Admin\MenuController;
use App\Http\Controllers\Otoms\Admin\MenuVariantController;
use App\Http\Controllers\Otoms\Admin\OrderController;
use App\Http\Controllers\Otoms\Admin\StockController;
use App\Http\Controllers\Otoms\Admin\ToppingController;
use App\Http\Controllers\Otoms\NotificationController;
use App\Http\Controllers\Otoms\PaymentController;
use App\Http\Controllers\Otoms\ShopController;
use App\Http\Controllers\Otoms\StorefrontController;
use App\Http\Middleware\EnsureAccountIsActive;
use App\Http\Middleware\RequireOtomsRole;
use Illuminate\Support\Facades\Route;

Route::get('/shop', [ShopController::class, 'index'])->name('otoms.shop');

Route::name('otoms.')->middleware(['auth', EnsureAccountIsActive::class, RequireOtomsRole::class.':customer'])->group(function (): void {
    Route::get('/cart', [ShopController::class, 'cart'])->name('cart');
    Route::post('/cart/items', [ShopController::class, 'add'])->name('cart.add');
    Route::patch('/cart/items/{line}', [ShopController::class, 'change'])->whereNumber('line')->name('cart.change');
    Route::post('/checkout', [ShopController::class, 'checkout'])->name('checkout');
    Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/notifications/read', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'read'])->whereNumber('notification')->name('notifications.read');
    Route::get('/my-orders', [StorefrontController::class, 'orders'])->name('orders.index');
    Route::get('/orders/{order:order_number}', [ShopController::class, 'show'])->name('orders.show');
});

Route::name('otoms.admin.')->prefix('admin')->middleware(['auth', EnsureAccountIsActive::class, RequireOtomsRole::class.':admin'])->group(function (): void {
    Route::get('/', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/finance', [FinanceController::class, 'index'])->name('finance');
    Route::get('/finance/export', [FinanceController::class, 'export'])->name('finance.export');
    Route::get('/finance/print', [FinanceController::class, 'print'])->name('finance.print');

    Route::get('/orders', [OrderController::class, 'index'])->name('orders');
    Route::post('/orders', [OrderController::class, 'store'])->name('orders.store');
    Route::get('/orders/{order:order_number}/receipt', [OrderController::class, 'receipt'])->name('orders.receipt');
    Route::patch('/orders/{order:order_number}/status', [OrderController::class, 'transitionStatus'])->name('orders.status');
    Route::post('/orders/{order:order_number}/verify-payment', [OrderController::class, 'verifyPayment'])->name('orders.verify-payment');
    Route::post('/orders/{order:order_number}/reject-payment', [OrderController::class, 'rejectPayment'])->name('orders.reject-payment');

    Route::get('/payments', [PaymentController::class, 'index'])->name('payments');
    Route::post('/payments/{order:order_number}/confirm', [PaymentController::class, 'confirm'])->name('payments.confirm');

    Route::get('/stock', [StockController::class, 'index'])->name('stock');

    Route::post('/categories', [CategoryController::class, 'store'])->name('categories.store');
    Route::patch('/categories/{category}', [CategoryController::class, 'update'])->whereNumber('category')->name('categories.update');
    Route::patch('/categories/{category}/menus', [CategoryController::class, 'assignMenus'])->whereNumber('category')->name('categories.menus');
    Route::delete('/categories/{category}', [CategoryController::class, 'destroy'])->whereNumber('category')->name('categories.destroy');

    Route::post('/menus', [MenuController::class, 'store'])->name('menus.store');
    Route::post('/menus/{menu}', [MenuController::class, 'update'])->whereNumber('menu')->name('menus.update');
    Route::patch('/menus/{menu}/category', [MenuController::class, 'updateCategory'])->whereNumber('menu')->name('menus.category');
    Route::patch('/menus/{menu}/availability', [MenuController::class, 'toggle'])->whereNumber('menu')->name('menus.toggle');
    Route::delete('/menus/{menu}', [MenuController::class, 'destroy'])->whereNumber('menu')->name('menus.destroy');

    Route::post('/menus/{menu}/variants', [MenuVariantController::class, 'store'])->whereNumber('menu')->name('variants.store');
    Route::patch('/variants/{variant}', [MenuVariantController::class, 'update'])->whereNumber('variant')->name('variants.update');
    Route::patch('/variants/{variant}/stock', [MenuVariantController::class, 'adjustStock'])->whereNumber('variant')->name('variants.stock');
    Route::delete('/variants/{variant}', [MenuVariantController::class, 'destroy'])->whereNumber('variant')->name('variants.destroy');

    Route::post('/toppings', [ToppingController::class, 'store'])->name('toppings.store');
    Route::post('/toppings/{topping}', [ToppingController::class, 'update'])->whereNumber('topping')->name('toppings.update');
    Route::patch('/toppings/{topping}/availability', [ToppingController::class, 'toggle'])->whereNumber('topping')->name('toppings.toggle');
    Route::delete('/toppings/{topping}', [ToppingController::class, 'destroy'])->whereNumber('topping')->name('toppings.destroy');
});

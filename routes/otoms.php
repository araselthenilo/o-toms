<?php

use App\Http\Controllers\Otoms\PaymentController;
use App\Http\Controllers\Otoms\NotificationController;
use App\Http\Controllers\Otoms\ShopController;
use App\Http\Controllers\Otoms\StorefrontController;
use App\Http\Middleware\RequireOtomsRole;
use Illuminate\Support\Facades\Route;

Route::get('/shop', [ShopController::class, 'index'])->name('otoms.shop');

Route::name('otoms.')->middleware(['auth', RequireOtomsRole::class.':customer'])->group(function (): void {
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

Route::name('otoms.admin.')->prefix('admin')->middleware(['auth', RequireOtomsRole::class.':admin'])->group(function (): void {
    Route::get('/payments', [PaymentController::class, 'index'])->name('payments');
    Route::post('/payments/{order:order_number}/confirm', [PaymentController::class, 'confirm'])->name('payments.confirm');
});

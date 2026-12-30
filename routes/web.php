<?php

use App\Http\Controllers\Otoms\GoogleCustomerController;
use App\Http\Controllers\Otoms\StorefrontController;
use App\Http\Middleware\EnsureAccountIsActive;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', [StorefrontController::class, 'home'])->name('home');
Route::get('/layanan', [StorefrontController::class, 'services'])->name('services');
Route::get('/tentang-kami', [StorefrontController::class, 'about'])->name('about');

Route::get('/dashboard', function (Request $request) {
    return $request->user()?->role === 'admin'
        ? to_route('otoms.admin.dashboard')
        : to_route('otoms.shop');
})->middleware(['auth', EnsureAccountIsActive::class])->name('dashboard');

Route::prefix('customer/google')->name('customer.google.')->middleware(['guest:web', 'throttle:20,1'])->group(function () {
    Route::get('/', [GoogleCustomerController::class, 'start'])->name('start');
    Route::get('/callback', [GoogleCustomerController::class, 'callback'])->name('callback');
});

Route::redirect('/staff/login', '/login')->name('staff.login');

require __DIR__.'/settings.php';
require __DIR__.'/otoms.php';

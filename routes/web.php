<?php

use App\Http\Controllers\Otoms\GoogleCustomerController;
use App\Http\Controllers\Otoms\StorefrontController;
use App\Http\Middleware\RequireActiveCustomerLogin;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Laravel\Fortify\Features;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;

Route::get('/', [StorefrontController::class, 'home'])->name('home');
Route::get('/layanan', [StorefrontController::class, 'services'])->name('services');
Route::get('/tentang-kami', [StorefrontController::class, 'about'])->name('about');

Route::get('/dashboard', function (Request $request) {
    return $request->user()?->role === 'admin'
        ? to_route('otoms.admin.dashboard')
        : to_route('otoms.shop');
})->middleware('auth')->name('dashboard');

Route::post('/customer/login', [AuthenticatedSessionController::class, 'store'])
    ->middleware(['guest:web', 'throttle:login', RequireActiveCustomerLogin::class])
    ->name('customer.login.store');

Route::prefix('customer/google')->name('customer.google.')->middleware(['guest:web', 'throttle:20,1'])->group(function () {
    Route::get('/', [GoogleCustomerController::class, 'start'])->name('start');
    Route::get('/callback', [GoogleCustomerController::class, 'callback'])->name('callback');
});

Route::get('/staff/login', fn (Request $request) => Inertia::render('auth/login', [
    'canResetPassword' => Features::enabled(Features::resetPasswords()),
    'status' => $request->session()->get('status'),
]))->middleware('guest:web')->name('staff.login');

require __DIR__.'/settings.php';
require __DIR__.'/otoms.php';

<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\CustomerNotification;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\User;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        $user = $request->user();
        $customer = $user->role === 'customer';

        return Inertia::render($customer ? 'storefront/profile' : 'settings/profile', [
            'mustVerifyEmail' => $user instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
            ...($customer ? [
                'memberSince' => $user->created_at?->locale('id')->translatedFormat('F Y'),
                'photoUrl' => $user->avatar_path ? route('profile.photo', ['v' => basename($user->avatar_path)], absolute: false) : null,
            ] : []),
        ]);
    }

    public function photo(Request $request): StreamedResponse
    {
        $path = $request->user()->avatar_path;
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, headers: [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $photo = $request->file('photo');
        $path = $photo?->store('profile-photos', 'local');
        abort_if($photo && ! $path, 500);

        try {
            $previous = DB::transaction(function () use ($request, $data, $path): ?string {
                $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
                $previous = $user->avatar_path;
                $user->fill(['name' => $data['name'], 'email' => $data['email']]);

                if (array_key_exists('phone', $data)) {
                    $user->phone = $data['phone'];
                }
                if ($path) {
                    $user->avatar_path = $path;
                }
                if ($user->isDirty('email')) {
                    $user->email_verified_at = null;
                }

                $user->save();

                if ($user->role === 'customer' && $user->is_active && $user->wasChanged(['name', 'email', 'phone', 'avatar_path'])) {
                    CustomerNotification::query()->create([
                        'customer_user_id' => $user->id,
                        'category' => 'account',
                        'created_at' => now(),
                    ]);
                }

                return $previous;
            }, attempts: 3);
        } catch (Throwable $exception) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }

            throw $exception;
        }

        if ($path && $previous) {
            Storage::disk('local')->delete($previous);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $request->user()->role === 'customer'
            ? 'Profil berhasil diperbarui.'
            : __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /**
     * Delete the user's profile.
     */
    public function destroy(ProfileDeleteRequest $request): RedirectResponse
    {
        $user = $request->user();

        $hasOrderHistory = Order::query()
            ->where('customer_user_id', $user->id)
            ->orWhere('created_by_admin_id', $user->id)
            ->orWhere('payment_verified_by_user_id', $user->id)
            ->exists()
            || OrderStatusHistory::query()->where('changed_by_user_id', $user->id)->exists();

        if ($hasOrderHistory) {
            throw ValidationException::withMessages([
                'account' => __('This account is linked to order history. Contact Ola Toast to close it.'),
            ]);
        }

        Auth::logout();

        $user->delete();
        if ($user->avatar_path) {
            Storage::disk('local')->delete($user->avatar_path);
        }

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}

<?php

namespace App\Http\Controllers\Otoms;

use App\Http\Controllers\Controller;
use App\Models\User;
use GuzzleHttp\Exception\GuzzleException;
use GuzzleHttp\Exception\RequestException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Two\User as GoogleUser;
use Symfony\Component\HttpFoundation\RedirectResponse;

class GoogleCustomerController extends Controller
{
    public function start(): RedirectResponse
    {
        abort_unless(config('services.google.enabled'), 404);

        return Socialite::driver('google')->redirect();
    }

    public function callback(Request $request): RedirectResponse
    {
        abort_unless(config('services.google.enabled'), 404);

        if ($request->query('error') === 'access_denied') {
            return to_route('login')->with('status', 'Akses Google dibatalkan. Pilih Lanjutkan dengan Google untuk mencoba lagi.');
        }

        try {
            $profile = Socialite::driver('google')->user();
        } catch (InvalidStateException) {
            return to_route('login')->with('status', 'Sesi Google tidak cocok. Buka halaman Masuk dan mulai lagi di tab yang sama. Gunakan alamat yang sama dari awal hingga selesai.');
        } catch (RequestException $exception) {
            $oauthError = json_decode((string) $exception->getResponse()?->getBody(), true);
            $message = match ($oauthError['error'] ?? null) {
                'invalid_client', 'unauthorized_client' => 'Google menolak kredensial OAuth. Periksa GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET dari klien Web yang sama, lalu jalankan php artisan config:clear.',
                'invalid_grant' => 'Google menolak kode masuk. Mulai lagi dari halaman Masuk dan selesaikan pilihan akun sekali tanpa memuat ulang halaman callback.',
                'redirect_uri_mismatch' => 'URL callback berbeda. Samakan GOOGLE_REDIRECT_URI dengan Authorized redirect URIs pada klien Google.',
                default => 'Google menolak permintaan masuk. Coba lagi dari halaman Masuk.',
            };

            return to_route('login')->with('status', $message);
        } catch (GuzzleException) {
            return to_route('login')->with('status', 'Server O-TOMS tidak dapat terhubung ke Google. Periksa koneksi server, lalu coba lagi.');
        }

        $googleId = $profile->getId();
        $email = Str::lower((string) $profile->getEmail());

        if (! $profile instanceof GoogleUser
            || ! is_string($googleId) || $googleId === '' || strlen($googleId) > 255
            || ! filter_var($email, FILTER_VALIDATE_EMAIL)
            || ! str_ends_with($email, '@gmail.com')
            || ($profile->getRaw()['email_verified'] ?? false) !== true) {
            return to_route('login')->with('status', 'Gunakan akun Gmail yang sudah terverifikasi.');
        }

        try {
            $user = $this->findOrRegister($googleId, $email, $profile);
        } catch (UniqueConstraintViolationException) {
            $user = User::query()->where('google_id', $googleId)->first();
            if (! $user) {
                return to_route('login')->with('status', 'Email ini sudah terdaftar. Masuk dengan email dan kata sandi.');
            }
        }

        if (! $user || $user->role !== 'customer' || ! $user->is_active) {
            return to_route('login')->with('status', 'Akun pelanggan tidak dapat masuk dengan Google.');
        }

        if (Features::enabled(Features::twoFactorAuthentication()) && $user->hasEnabledTwoFactorAuthentication()) {
            $request->session()->put(['login.id' => $user->id, 'login.remember' => false]);

            return to_route('two-factor.login');
        }

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return redirect()->intended(Fortify::redirects('login'));
    }

    private function findOrRegister(string $googleId, string $email, GoogleUser $profile): ?User
    {
        $existing = User::query()->where('google_id', $googleId)->first();

        if ($existing || ! Features::enabled(Features::registration())) {
            return $existing;
        }

        // Identity is keyed to Google's verified subject. An existing email never links an account.
        $user = new User([
            'name' => Str::limit($profile->getName() ?: Str::before($email, '@'), 255, ''),
            'username' => 'google_'.Str::lower(Str::random(24)),
            'email' => $email,
            'password' => Str::random(64),
        ]);
        $user->forceFill(['google_id' => $googleId, 'email_verified_at' => now()])->save();

        return $user->refresh();
    }
}

<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\RememberStorefrontPage;
use App\Actions\Fortify\ResetUserPassword;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\LoginResponse;
use Laravel\Fortify\Contracts\TwoFactorLoginResponse;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;
use Laravel\Passkeys\Contracts\PasskeyLoginResponse;
use Laravel\Passkeys\Passkeys;
use Symfony\Component\HttpFoundation\Response;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(RememberStorefrontPage $return): void
    {
        $this->configureActions();
        $this->configureViews($return);
        $this->configureRateLimiting();
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);

        Fortify::authenticateUsing(function (Request $request): ?User {
            $email = $request->input(Fortify::username());
            $password = $request->input('password');

            if (! is_string($email) || ! is_string($password) || $email === '') {
                return null;
            }

            $user = User::query()
                ->where('email', Str::lower($email))
                ->first();

            if (! $user || ! $user->is_active || ! Hash::check($password, $user->password)) {
                return null;
            }

            return $user;
        });

        Passkeys::authorizeLoginUsing(
            fn (Request $request, $user): bool => (bool) $user->is_active,
        );

        $homeFor = fn (?User $user): string => $this->homePathFor($user);

        $this->app->instance(LoginResponse::class, new class($homeFor) implements LoginResponse
        {
            public function __construct(private \Closure $homeFor) {}

            public function toResponse($request): Response
            {
                return $request->wantsJson()
                    ? response()->json(['two_factor' => false])
                    : redirect()->intended(($this->homeFor)($request->user()));
            }
        });

        $this->app->instance(TwoFactorLoginResponse::class, new class($homeFor) implements TwoFactorLoginResponse
        {
            public function __construct(private \Closure $homeFor) {}

            public function toResponse($request): Response
            {
                return $request->wantsJson()
                    ? response()->noContent()
                    : redirect()->intended(($this->homeFor)($request->user()));
            }
        });

        $this->app->instance(PasskeyLoginResponse::class, new class($homeFor) implements PasskeyLoginResponse
        {
            public function __construct(private \Closure $homeFor) {}

            public function toResponse($request): Response
            {
                $target = redirect()->intended(($this->homeFor)($request->user()));

                return $request->wantsJson()
                    ? response()->json(['redirect' => $target->getTargetUrl()])
                    : $target;
            }
        });
    }

    private function homePathFor(?User $user): string
    {
        return $user?->role === 'admin'
            ? route('otoms.admin.dashboard', absolute: false)
            : route('otoms.shop', absolute: false);
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(RememberStorefrontPage $return): void
    {
        Fortify::loginView(function (Request $request) use ($return) {
            $return->handle($request);

            return Inertia::render('storefront/login', [
                'canRegister' => Features::enabled(Features::registration()),
                'googleEnabled' => config('services.google.enabled'),
                'canResetPassword' => Features::enabled(Features::resetPasswords()),
                'status' => $request->session()->get('status'),
            ]);
        });

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::verifyEmailView(fn (Request $request) => Inertia::render('auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(function (Request $request) use ($return) {
            $return->handle($request);

            return Inertia::render('storefront/register', [
                'googleEnabled' => config('services.google.enabled'),
                'passwordRules' => Password::defaults()->toPasswordRulesString(),
            ]);
        });

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge'));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower($request->input(Fortify::username())).'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });

        RateLimiter::for('passkeys', function (Request $request) {
            return Limit::perMinute(10)->by(
                ($request->input('credential.id') ?: $request->session()->getId()).'|'.$request->ip(),
            );
        });
    }
}

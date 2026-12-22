<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered()
    {
        $response = $this->get(route('login'));

        $response->assertOk()->assertInertia(fn (Assert $page) => $page->component('storefront/login'));
    }

    public function test_users_can_authenticate_using_the_login_screen()
    {
        $user = User::factory()->create();

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('profile.edit', absolute: false));
    }

    public function test_active_customer_can_sign_in_through_storefront_login(): void
    {
        $customer = User::factory()->create();
        $this->get(route('otoms.cart'))->assertRedirect(route('login'));

        $response = $this->post(route('customer.login.store'), [
            'email' => $customer->email,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('otoms.cart'));
        $this->assertAuthenticatedAs($customer);
    }

    public function test_customer_login_returns_to_the_product_selection(): void
    {
        $customer = User::factory()->create();
        $destination = '/?product=42&quantity=2#produk';

        $this->get(route('login', ['return_to' => $destination]))->assertOk();

        $this->post(route('customer.login.store'), [
            'email' => $customer->email,
            'password' => 'password',
        ])->assertRedirect($destination);
    }

    public function test_customer_login_rejects_an_external_return_destination(): void
    {
        $customer = User::factory()->create();
        $this->get(route('login', ['return_to' => '//example.com/shop']))->assertOk();

        $this->post(route('customer.login.store'), [
            'email' => $customer->email,
            'password' => 'password',
        ])->assertRedirect(route('profile.edit', absolute: false));
    }

    public function test_staff_and_inactive_customers_cannot_sign_in_through_storefront_login(): void
    {
        $staff = User::factory()->create(['role' => 'admin']);
        $inactive = User::factory()->create(['is_active' => false]);

        foreach ([$staff, $inactive] as $user) {
            $this->from(route('login'))->post(route('customer.login.store'), [
                'email' => $user->email,
                'password' => 'password',
            ])->assertRedirect(route('login'))->assertSessionHasErrors('email');

            $this->assertGuest();
        }

        $this->get(route('otoms.admin.payments'))->assertRedirect(route('staff.login'));
        $this->get(route('staff.login'))->assertOk()->assertInertia(fn (Assert $page) => $page->component('auth/login'));

        $response = $this->post(route('login.store'), ['email' => $staff->email, 'password' => 'password']);
        $this->assertAuthenticatedAs($staff);
        $response->assertRedirect(route('otoms.admin.payments'));
    }

    public function test_admin_signing_in_directly_at_staff_login_is_redirected_to_admin_dashboard(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->from(route('staff.login'))->post(route('login.store'), [
            'email' => $admin->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticatedAs($admin);
        $response->assertRedirect(route('otoms.admin.dashboard', absolute: false));
    }

    public function test_users_with_two_factor_enabled_are_redirected_to_two_factor_challenge()
    {
        $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

        Features::twoFactorAuthentication([
            'confirm' => true,
            'confirmPassword' => true,
        ]);

        $user = User::factory()->withTwoFactor()->create();

        $response = $this->post(route('login'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('two-factor.login'));
        $response->assertSessionHas('login.id', $user->id);
        $this->assertGuest();
    }

    public function test_users_can_not_authenticate_with_invalid_password()
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_logout()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post(route('logout'));

        $response->assertRedirect(route('home'));

        $this->assertGuest();
    }

    public function test_users_are_rate_limited()
    {
        $user = User::factory()->create();

        RateLimiter::increment(md5('login'.implode('|', [$user->email, '127.0.0.1'])), amount: 5);

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $response->assertTooManyRequests();
    }
}

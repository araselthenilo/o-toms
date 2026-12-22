<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->skipUnlessFortifyHas(Features::registration());
    }

    public function test_registration_screen_can_be_rendered()
    {
        $response = $this->get(route('register'));

        $response->assertOk()->assertInertia(fn (Assert $page) => $page->component('storefront/register'));
    }

    public function test_new_users_can_register()
    {
        Notification::fake();

        $response = $this->post(route('register.store'), [
            'name' => 'Test User',
            'email' => 'Demo.Customer@gmail.com',
            'role' => 'admin',
            'username' => 'test_user',
            'password' => 'password',
            'password_confirmation' => 'password',
        ]);

        $customer = User::query()->where('email', 'demo.customer@gmail.com')->sole();
        $this->assertSame('customer', $customer->role);
        $this->assertAuthenticatedAs($customer);
        Notification::assertSentTo($customer, VerifyEmail::class);
        $response->assertRedirect(route('profile.edit', absolute: false));
    }

    public function test_customers_can_register_without_entering_a_username(): void
    {
        Notification::fake();

        $this->post(route('register.store'), [
            'name' => 'New Customer',
            'email' => 'new.customer@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ])->assertSessionHasNoErrors()->assertRedirect();

        $customer = User::query()->where('email', 'new.customer@example.com')->sole();
        $this->assertStringStartsWith('toast_', $customer->username);
        $this->assertAuthenticatedAs($customer);
    }

    public function test_registration_retains_the_page_from_before_the_login_screen(): void
    {
        Notification::fake();

        $this->get(route('otoms.shop'));
        $this->get(route('login'))->assertOk();
        $this->get(route('register'))->assertOk();

        $this->post(route('register.store'), [
            'name' => 'Returning Customer',
            'email' => 'returning@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ])->assertRedirect(route('otoms.shop'));
    }
}

<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Fortify\Features;
use Laravel\Socialite\Contracts\Provider;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;
use Mockery;
use Tests\TestCase;

class GoogleCustomerTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.google.enabled' => true,
            'services.google.client_id' => 'test-client',
            'services.google.client_secret' => 'test-secret',
            'services.google.redirect' => 'http://localhost/customer/google/callback',
        ]);
    }

    public function test_verified_gmail_creates_a_customer_and_signs_them_in(): void
    {
        $this->googleProfile('12345678', 'customer.signup@gmail.com');

        $this->get(route('customer.google.callback'))->assertRedirect(route('profile.edit', absolute: false));

        $customer = User::query()->where('google_id', '12345678')->sole();
        $this->assertSame('customer.signup@gmail.com', $customer->email);
        $this->assertSame('customer', $customer->role);
        $this->assertNotNull($customer->email_verified_at);
        $this->assertAuthenticatedAs($customer);
    }

    public function test_google_identity_does_not_link_to_an_existing_email(): void
    {
        $existing = User::factory()->create(['email' => 'existing.customer@gmail.com']);
        $this->googleProfile('12345678', $existing->email);

        $this->get(route('customer.google.callback'))->assertRedirect(route('login'));
        $this->assertGuest();
        $this->assertNull($existing->refresh()->google_id);
        $this->assertDatabaseCount('users', 1);
    }

    public function test_linked_customer_signs_in_by_google_id(): void
    {
        $existing = User::factory()->create(['email' => 'original.customer@gmail.com']);
        $existing->forceFill(['google_id' => '12345678'])->save();
        $this->googleProfile('12345678', 'updated.customer@gmail.com');

        $this->get(route('customer.google.callback'))->assertRedirect(route('profile.edit', absolute: false));
        $this->assertAuthenticatedAs($existing);
        $this->assertDatabaseCount('users', 1);
        $this->assertSame('original.customer@gmail.com', $existing->refresh()->email);
    }

    public function test_google_login_requires_the_customer_two_factor_challenge_when_enabled(): void
    {
        $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

        $customer = User::factory()->withTwoFactor()->create(['email' => 'protected.customer@gmail.com']);
        $customer->forceFill(['google_id' => '12345678'])->save();
        $this->googleProfile('12345678', $customer->email);

        $this->get(route('customer.google.callback'))
            ->assertRedirect(route('two-factor.login'))
            ->assertSessionHas('login.id', $customer->id);

        $this->assertGuest();
    }

    public function test_unverified_gmail_is_rejected(): void
    {
        $this->googleProfile('12345678', 'unverified.customer@gmail.com', verified: false);

        $this->get(route('customer.google.callback'))->assertRedirect(route('login'));
        $this->assertGuest();
        $this->assertDatabaseCount('users', 0);
    }

    public function test_oauth_redirect_sets_state_and_rejects_a_different_callback_state(): void
    {
        $this->get(route('customer.google.start'))
            ->assertRedirectContains('https://accounts.google.com/')
            ->assertSessionHas('state');

        $this->get(route('customer.google.callback', ['code' => 'unused', 'state' => 'wrong-state']))
            ->assertRedirect(route('login'));
        $this->assertGuest();
    }

    public function test_google_routes_are_disabled_without_credentials(): void
    {
        config(['services.google.enabled' => false]);

        $this->get(route('customer.google.start'))->assertNotFound();
        $this->get(route('customer.google.callback'))->assertNotFound();
    }

    private function googleProfile(string $id, string $email, bool $verified = true): void
    {
        $profile = (new GoogleUser)->setRaw(['email_verified' => $verified])->map([
            'id' => $id,
            'email' => $email,
            'name' => 'Demo Customer',
        ]);
        $provider = Mockery::mock(Provider::class);
        $provider->shouldReceive('user')->once()->andReturn($profile);
        Socialite::shouldReceive('driver')->once()->with('google')->andReturn($provider);
    }
}

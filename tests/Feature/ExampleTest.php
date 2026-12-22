<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_returns_a_successful_response()
    {
        $response = $this->get(route('home'));

        $response->assertOk();
    }

    public function test_guests_can_open_the_services_and_about_pages(): void
    {
        foreach (['services', 'about'] as $page) {
            $this->get(route($page))->assertOk()->assertInertia(fn (Assert $view) => $view
                ->component('storefront/'.$page));
        }
    }
}

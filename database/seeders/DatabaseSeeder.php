<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('local', 'testing')) {
            foreach (['customer', 'admin'] as $role) {
                $user = User::query()->firstOrNew(['email' => $role.'@otoms.test'], [
                    'name' => ucfirst($role).' Demo',
                    'username' => $role.'_demo',
                    'password' => Hash::make('otoms-demo-password'),
                ]);

                if (! $user->exists) {
                    $user->forceFill(['role' => $role, 'email_verified_at' => now()])->save();
                }
            }
        }

        $this->call(OtomsCatalogSeeder::class);
    }
}

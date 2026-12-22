<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->callWith(OtomsDemoSeeder::class, ['useShowcase' => true]);
        $this->call(OtomsCatalogSeeder::class);
    }
}

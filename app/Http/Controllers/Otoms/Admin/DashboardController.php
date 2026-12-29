<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Actions\Otoms\BuildAdminDashboard;
use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(BuildAdminDashboard $dashboard): Response
    {
        return Inertia::render('admin/dashboard', $dashboard->handle());
    }
}

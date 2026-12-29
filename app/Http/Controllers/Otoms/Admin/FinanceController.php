<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Actions\Otoms\BuildFinanceReport;
use App\Http\Controllers\Controller;
use App\Http\Requests\Otoms\Admin\FinanceFilterRequest;
use Inertia\Inertia;
use Inertia\Response;

class FinanceController extends Controller
{
    public function index(FinanceFilterRequest $request, BuildFinanceReport $report): Response
    {
        return Inertia::render('admin/finance', $report->handle($request->filters()));
    }
}

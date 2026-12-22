<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class RequireActiveCustomerLogin
{
    public function handle(Request $request, Closure $next): Response
    {
        $email = $request->input('email');

        if (is_string($email) && $email !== '' && ! User::query()
            ->where('email', Str::lower($email))
            ->where('role', 'customer')
            ->where('is_active', true)
            ->exists()) {
            throw ValidationException::withMessages(['email' => trans('auth.failed')]);
        }

        return $next($request);
    }
}

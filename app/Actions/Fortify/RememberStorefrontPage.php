<?php

namespace App\Actions\Fortify;

use Illuminate\Http\Request;

class RememberStorefrontPage
{
    public function handle(Request $request): void
    {
        $session = $request->session();
        $explicit = $this->storefrontPath($request->query('return_to'));

        if ($explicit !== null) {
            $session->put('url.intended', $explicit);

            return;
        }

        if ($session->has('url.intended')) {
            return;
        }

        $origin = $request->getSchemeAndHttpHost();
        foreach ([$request->headers->get('referer'), $session->previousUrl()] as $previous) {
            if (is_string($previous) && str_starts_with($previous, $origin.'/')) {
                $path = $this->storefrontPath(substr($previous, strlen($origin)));
                if ($path !== null) {
                    $session->put('url.intended', $path);

                    return;
                }
            }
        }
    }

    private function storefrontPath(mixed $candidate): ?string
    {
        if (! is_string($candidate) || str_contains($candidate, '\\') || preg_match('/[\x00-\x20\x7f]/', $candidate)) {
            return null;
        }

        if (! str_starts_with($candidate, '/') || str_starts_with($candidate, '//')) {
            return null;
        }

        $routes = array_map(fn (string $name): string => route($name, absolute: false), [
            'home', 'otoms.shop', 'services', 'about',
        ]);

        return in_array(parse_url($candidate, PHP_URL_PATH), $routes, true) ? $candidate : null;
    }
}

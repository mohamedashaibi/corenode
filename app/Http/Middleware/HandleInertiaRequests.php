<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $locale = app()->getLocale();
        $langPath = base_path('lang');
        $enPath = $langPath.DIRECTORY_SEPARATOR.'en.php';
        $localePath = $langPath.DIRECTORY_SEPARATOR.$locale.'.php';

        $en = is_file($enPath) ? require $enPath : [];
        $localeArray = ($locale !== 'en' && is_file($localePath)) ? require $localePath : [];
        $merged = $this->mergeTranslations($en, $localeArray);
        $translations = $this->flattenTranslations($merged);

        return [
            ...parent::share($request),
            'errors' => fn () => $request->session()->get('errors')
                ? $request->session()->get('errors')->getBag('default')->getMessages()
                : (object) [],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'auth' => [
                'user' => $request->user() ? [
                    'id' => $request->user()->id,
                    'name' => $request->user()->name,
                    'email' => $request->user()->email,
                    'is_admin' => $request->user()->isAdmin(),
                    'plan' => $request->user()->getEffectivePlan()->only(['name', 'slug', 'max_connections', 'max_saved_queries']),
                ] : null,
            ],
            'locale' => $locale,
            'dir' => $locale === 'ar' ? 'rtl' : 'ltr',
            'translations' => $translations,
        ];
    }

    private function mergeTranslations(array $en, array $locale): array
    {
        foreach ($locale as $key => $value) {
            if (is_array($value) && isset($en[$key]) && is_array($en[$key]) && ! Arr::isList($value)) {
                $en[$key] = $this->mergeTranslations($en[$key], $value);
            } else {
                $en[$key] = $value;
            }
        }
        return $en;
    }

    private function flattenTranslations(array $array, string $prefix = ''): array
    {
        $result = [];
        foreach ($array as $key => $value) {
            $k = $prefix === '' ? $key : $prefix.'.'.$key;
            if (is_array($value) && ! Arr::isList($value)) {
                $result = array_merge($result, $this->flattenTranslations($value, $k));
            } else {
                $result[$k] = $value;
            }
        }

        return $result;
    }
}

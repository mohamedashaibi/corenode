import { usePage } from '@inertiajs/vue3';

/**
 * Get translation by dot key. Supports :param replacement.
 * @param {string} key - e.g. 'nav.dashboard'
 * @param {Record<string, string|number>} [replace] - e.g. { table: 'users', count: 5 }
 * @returns {string}
 */
export function useTranslations() {
    const page = usePage();
    const translations = page.props.translations || {};

    return function t(key, replace = {}) {
        let value = translations[key] ?? key;
        Object.keys(replace).forEach((k) => {
            value = value.replace(new RegExp(':' + k, 'g'), String(replace[k]));
        });
        return value;
    };
}

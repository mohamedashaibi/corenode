import '../css/app.css';
import './bootstrap';

import { createInertiaApp, router } from '@inertiajs/vue3';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createApp, h } from 'vue';
import { ZiggyVue } from '../../vendor/tightenco/ziggy';
import gsap from 'gsap';
import RtlSync from './Components/RtlSync.vue';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

// Send CSRF token with every Inertia request (fixes 419 on login/post)
router.on('before', (event) => {
    const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    if (token) {
        event.detail.visit.headers = event.detail.visit.headers || {};
        event.detail.visit.headers['X-CSRF-TOKEN'] = token;
    }
});

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.vue`,
            import.meta.glob('./Pages/**/*.vue'),
        ),
    setup({ el, App, props, plugin }) {
        return createApp({
            render: () => [h(RtlSync), h(App, props)],
        })
            .use(plugin)
            .use(ZiggyVue)
            .mount(el);
    },
    progress: {
        color: '#4B5563',
    },
});

// Subtle fade when new page is ready (authenticated layout only)
router.on('finish', () => {
    const main = document.querySelector('[data-inertia-main]');
    if (main) {
        gsap.fromTo(main, { opacity: 0.7 }, { opacity: 1, duration: 0.28, ease: 'power2.out' });
    }
});

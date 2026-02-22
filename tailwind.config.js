import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.vue',
    ],

    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter', 'Tajawal', ...defaultTheme.fontFamily.sans],
                mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', ...defaultTheme.fontFamily.mono],
                display: ['Orbitron', 'Inter', ...defaultTheme.fontFamily.sans],
                tajawal: ['Tajawal', 'Inter', ...defaultTheme.fontFamily.sans],
            },
            colors: {
                primary: {
                    50: '#f5f3ff',
                    100: '#ede9fe',
                    200: '#ddd6fe',
                    300: '#c4b5fd',
                    400: '#a78bfa',
                    500: '#8b5cf6',
                    600: '#7c3aed',
                    700: '#6d28d9',
                    800: '#5b21b6',
                    900: '#4c1d95',
                },
                app: {
                    bg: 'var(--app-bg)',
                    'bg-elevated': 'var(--app-bg-elevated)',
                    card: 'var(--app-card)',
                    panel: 'var(--app-panel)',
                    border: 'var(--app-border)',
                    'border-light': 'var(--app-border-light)',
                    muted: 'var(--app-muted)',
                    'muted-light': 'var(--app-muted-light)',
                    accent: 'var(--app-accent)',
                    success: 'var(--app-success)',
                    danger: 'var(--app-danger)',
                    text: 'var(--app-text)',
                    'text-muted': 'var(--app-text-muted)',
                },
                cyber: {
                    bg: 'var(--app-bg)',
                    'bg-elevated': 'var(--app-bg-elevated)',
                    card: 'var(--app-card)',
                    panel: 'var(--app-panel)',
                    border: 'var(--app-border)',
                    'border-light': 'var(--app-border-light)',
                    cyan: 'var(--app-accent)',
                    magenta: 'var(--app-danger)',
                    muted: 'var(--app-muted)',
                },
            },
            boxShadow: {
                card: '0 4px 24px -4px rgb(0 0 0 / 0.08), 0 8px 48px -12px rgb(0 0 0 / 0.06)',
                'card-hover': '0 8px 32px -4px rgb(0 0 0 / 0.12), 0 16px 64px -12px rgb(0 0 0 / 0.08)',
                'glow-cyan': '0 0 24px rgb(0 212 255 / 0.3)',
                'glow-cyan-sm': '0 0 12px rgb(0 212 255 / 0.2)',
                'glow-violet': '0 0 24px rgb(139 92 246 / 0.25)',
                'glow-violet-sm': '0 0 12px rgb(139 92 246 / 0.2)',
            },
            transitionDuration: {
                150: '150ms',
            },
            animation: {
                'fade-in': 'fadeIn 0.25s ease-out',
                'slide-up': 'slideUp 0.3s ease-out',
            },
            keyframes: {
                fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
                slideUp: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
            },
        },
    },

    plugins: [forms],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        app: {
          bg: 'var(--app-bg)',
          'bg-elevated': 'var(--app-bg-elevated)',
          card: 'var(--app-card)',
          panel: 'var(--app-panel)',
          border: 'var(--app-border)',
          muted: 'var(--app-muted)',
          accent: 'var(--app-accent)',
          text: 'var(--app-text)',
          success: 'var(--app-success)',
          danger: 'var(--app-danger)',
        },
      },
    },
  },
  plugins: [],
};

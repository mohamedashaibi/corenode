<script setup>
import { ref, onMounted } from 'vue';
import ApplicationLogo from '@/Components/ApplicationLogo.vue';
import { Link } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';

const t = useTranslations();
const isDark = ref(false);

function applyTheme(dark) {
    isDark.value = !!dark;
    if (dark) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
    } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
    }
}

function toggleTheme() {
    applyTheme(!isDark.value);
}

onMounted(() => {
    const stored = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const shouldBeDark = stored === 'dark' || (stored !== 'light' && prefersDark);
    if (shouldBeDark !== document.documentElement.classList.contains('dark')) applyTheme(shouldBeDark);
    isDark.value = document.documentElement.classList.contains('dark');
});
</script>

<template>
    <div class="relative min-h-screen overflow-hidden bg-app-bg text-app-text">
        <!-- Futuristic background -->
        <div class="pointer-events-none fixed inset-0 dark:bg-[radial-gradient(ellipse_80%_80%_at_50%_30%,rgba(0,212,255,0.08)_0%,transparent_55%)]"></div>
        <div class="pointer-events-none fixed inset-0 dark:bg-[linear-gradient(rgba(0,212,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,212,255,0.03)_1px,transparent_1px)] dark:bg-[size:2.5rem_2.5rem]"></div>
        <div class="pointer-events-none fixed top-1/4 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/8 blur-[6rem] dark:bg-cyan-500/12"></div>

        <div class="relative flex min-h-screen flex-col items-center justify-center px-4 py-12 sm:px-6">
            <!-- Header: logo + theme + locale -->
            <header class="landing-glass absolute top-0 start-0 end-0 mx-4 mt-4 flex items-center justify-between rounded-2xl px-5 py-3 sm:mx-6 sm:px-6">
                <Link href="/" class="flex items-center transition-opacity hover:opacity-90">
                    <ApplicationLogo class="h-9 sm:max-w-[12rem]" />
                </Link>
                <div class="flex items-center gap-2">
                    <button
                        type="button"
                        :aria-label="isDark ? t('nav.theme_light') : t('nav.theme_dark')"
                        class="flex h-9 w-9 items-center justify-center rounded-xl border border-app-border bg-app-panel text-app-muted transition-all hover:border-cyan-500/30 hover:bg-cyan-500/10 hover:text-app-accent dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:text-cyan-400"
                        @click="toggleTheme"
                    >
                        <svg v-if="isDark" class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                        <svg v-else class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                    </button>
                    <div class="flex rounded-xl border border-app-border bg-app-panel p-0.5 dark:border-white/10 dark:bg-white/5">
                        <Link :href="route('locale.switch', { locale: 'en' })" class="rounded-lg px-3 py-1.5 text-sm font-medium transition" :class="$page.props.locale === 'en' ? 'bg-cyan-500/20 text-cyan-400' : 'text-app-muted hover:bg-app-panel hover:text-app-text dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-200'">EN</Link>
                        <Link :href="route('locale.switch', { locale: 'ar' })" class="rounded-lg px-3 py-1.5 text-sm font-medium transition" :class="$page.props.locale === 'ar' ? 'bg-cyan-500/20 text-cyan-400' : 'text-app-muted hover:bg-app-panel hover:text-app-text dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-200'">ع</Link>
                    </div>
                </div>
            </header>

            <!-- Card -->
            <div class="landing-glass-card w-full max-w-md rounded-2xl py-8 px-6 text-slate-200 sm:px-10">
                <slot />
            </div>

            <!-- Back to home -->
            <p class="mt-6 text-center text-sm text-slate-500">
                <Link href="/" class="font-medium text-cyan-400 transition hover:text-cyan-300 hover:underline">
                    ← {{ t('welcome.get_started') }}
                </Link>
            </p>
        </div>
    </div>
</template>

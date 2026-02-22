<script setup>
import { Head, Link } from '@inertiajs/vue3';
import { onMounted, ref } from 'vue';
import gsap from 'gsap';
import { useTranslations } from '@/composables/useTranslations';
import CubeGlobe from '@/Components/CubeGlobe.vue';

defineProps({
    canLogin: { type: Boolean },
    canRegister: { type: Boolean },
});

const t = useTranslations();
const headerRef = ref(null);
const heroRef = ref(null);
const subtitleRef = ref(null);
const ctasRef = ref(null);
const featuresRef = ref(null);
const footerRef = ref(null);
const orbCyan = ref(null);
const orbMagenta = ref(null);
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

// Scroll fade-in via Intersection Observer
onMounted(() => {
    isDark.value = document.documentElement.classList.contains('dark');
    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                }
            });
        },
        { threshold: 0.15, rootMargin: '0px 0px -10% 0px' }
    );
    if (featuresRef.value) {
        featuresRef.value.querySelectorAll('.landing-fade-in').forEach((el) => observer.observe(el));
    }

    // Hero entrance animation
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (headerRef.value) {
        gsap.set(headerRef.value, { opacity: 0, y: -12 });
        tl.to(headerRef.value, { opacity: 1, y: 0, duration: 0.5 });
    }
    if (heroRef.value) {
        const lines = heroRef.value.querySelectorAll('.hero-line');
        gsap.set(lines, { opacity: 0, y: 28 });
        tl.to(lines, { opacity: 1, y: 0, duration: 0.6, stagger: 0.12 }, '-0.2');
    }
    if (subtitleRef.value) {
        gsap.set(subtitleRef.value, { opacity: 0, y: 16 });
        tl.to(subtitleRef.value, { opacity: 1, y: 0, duration: 0.5 }, '-0.3');
    }
    if (ctasRef.value) {
        const btns = ctasRef.value.querySelectorAll('a');
        gsap.set(btns, { opacity: 0, y: 20 });
        tl.to(btns, { opacity: 1, y: 0, duration: 0.45, stagger: 0.1 }, '-0.2');
    }
    if (footerRef.value) {
        gsap.set(footerRef.value, { opacity: 0 });
        tl.to(footerRef.value, { opacity: 1, duration: 0.4 }, '-0.1');
    }
    if (orbCyan.value) {
        gsap.fromTo(orbCyan.value, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.2, ease: 'power2.out' });
    }
    if (orbMagenta.value) {
        gsap.fromTo(orbMagenta.value, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.2, delay: 0.2, ease: 'power2.out' });
    }
});

const features = [
    { key: 'feature_multi_db', icon: '▣' },
    { key: 'feature_query_ai', icon: '✦' },
    { key: 'feature_schema', icon: '⊞' },
    { key: 'feature_export', icon: '⬇' },
];
</script>

<template>
    <Head :title="t('app.name') + ' – ' + t('app.tagline')" />
    <div class="relative min-h-screen overflow-hidden bg-app-bg text-app-text">
        <!-- Radial gradient depth - theme aware -->
        <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_50%,rgba(8,145,178,0.12)_0%,transparent_55%)] dark:bg-[radial-gradient(ellipse_80%_80%_at_50%_50%,rgba(139,92,246,0.08)_0%,transparent_55%)]"></div>
        <div class="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(8,145,178,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(8,145,178,0.06)_1px,transparent_1px)] bg-[size:2.5rem_2.5rem] dark:bg-[linear-gradient(rgba(139,92,246,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(139,92,246,0.03)_1px,transparent_1px)] dark:bg-[size:2.5rem_2.5rem]"></div>
        <CubeGlobe />
        <div ref="orbCyan" class="pointer-events-none absolute top-1/4 left-1/2 h-[32rem] w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/12 blur-[6rem] dark:bg-cyan-500/12"></div>
        <div ref="orbMagenta" class="pointer-events-none absolute bottom-1/4 right-0 h-64 w-64 rounded-full bg-rose-500/10 blur-[4rem] dark:bg-rose-500/10"></div>

        <div class="relative z-10 flex min-h-screen flex-col items-center px-4 py-8 sm:px-6 sm:py-10 md:px-8">
            <!-- Glassmorphism header -->
            <header ref="headerRef" class="landing-glass flex w-full max-w-5xl flex-col items-center gap-4 rounded-2xl px-5 py-4 sm:flex-row sm:justify-between">
                <Link href="/" class="flex items-center font-display text-xl font-bold tracking-tight text-app-text transition-opacity hover:opacity-90 sm:text-2xl">
                    CoreNode
                </Link>
                <div class="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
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
                        <Link :href="route('locale.switch', { locale: 'en' })" class="rounded-lg px-3 py-1.5 text-sm font-medium transition" :class="$page.props.locale === 'en' ? 'bg-cyan-500/20 text-app-accent' : 'text-app-muted hover:bg-app-bg-elevated hover:text-app-text dark:hover:bg-white/5 dark:hover:text-slate-200'">EN</Link>
                        <Link :href="route('locale.switch', { locale: 'ar' })" class="rounded-lg px-3 py-1.5 text-sm font-medium transition" :class="$page.props.locale === 'ar' ? 'bg-cyan-500/20 text-app-accent' : 'text-app-muted hover:bg-app-bg-elevated hover:text-app-text dark:hover:bg-white/5 dark:hover:text-slate-200'">ع</Link>
                    </div>
                    <nav v-if="canLogin" class="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                        <Link
                            v-if="$page.props.auth?.user"
                            :href="route('dashboard')"
                            class="rounded-xl border border-cyan-500/40 px-4 py-2 text-sm font-medium text-app-accent transition-all hover:bg-primary-500/10 landing-btn-glow"
                        >
                            {{ t('nav.dashboard') }}
                        </Link>
                        <template v-else>
                            <Link :href="route('pricing.index')" class="rounded-xl px-4 py-2 text-sm font-medium text-app-muted transition hover:text-app-accent">{{ t('nav.pricing') }}</Link>
                            <Link :href="route('login')" class="rounded-xl px-4 py-2 text-sm font-medium text-app-muted transition hover:text-app-accent">{{ t('auth.login') }}</Link>
                            <Link
                                v-if="canRegister"
                                :href="route('register')"
                                class="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-app-accent transition-all hover:bg-primary-500/20 landing-btn-glow"
                            >
                                {{ t('auth.register') }}
                            </Link>
                        </template>
                    </nav>
                </div>
            </header>

            <!-- Hero -->
            <main ref="heroRef" class="mt-12 flex max-w-3xl flex-col items-center text-center sm:mt-16 md:mt-20">
                <h1 class="font-display text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
                    <span class="hero-line block">
                        <span class="text-app-text">{{ t('welcome.hero_line1') }}</span>
                    </span>
                    <span class="hero-line block">
                        <span class="bg-gradient-to-r from-cyan-500 via-pink-400 to-cyan-500 bg-clip-text text-transparent landing-neon-text dark:from-cyan-400 dark:via-pink-400 dark:to-cyan-400">{{ t('welcome.hero_line2') }}</span>
                    </span>
                </h1>
                <p ref="subtitleRef" class="mt-6 max-w-xl text-lg leading-relaxed text-app-muted sm:text-xl">
                    {{ t('welcome.subtitle') }}
                </p>
                <div v-if="canRegister && !$page.props.auth?.user" ref="ctasRef" class="mt-10 flex flex-col flex-wrap items-center justify-center gap-4 sm:flex-row">
                    <Link
                        :href="route('register')"
                        class="landing-btn-glow inline-flex w-full items-center justify-center rounded-xl border border-cyan-500/50 bg-cyan-500/15 px-5 py-3.5 text-base font-semibold text-app-accent shadow-[0_0_20px_rgba(8,145,178,0.15)] transition-all hover:border-cyan-400/60 hover:bg-cyan-500/25 dark:shadow-[0_0_20px_rgba(0,212,255,0.15)] sm:w-auto"
                    >
                        {{ t('welcome.get_started') }}
                    </Link>
                    <Link
                        :href="route('login')"
                        class="landing-glass inline-flex w-full items-center justify-center rounded-xl px-5 py-3.5 text-base font-medium text-app-muted transition-all hover:border-primary-500/30 hover:text-app-accent sm:w-auto"
                    >
                        {{ t('auth.login') }}
                    </Link>
                </div>
            </main>

            <!-- Features grid - mobile: stack vertically, desktop: grid -->
            <section ref="featuresRef" class="mt-16 w-full max-w-5xl sm:mt-20 md:mt-24">
                <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
                    <article
                        v-for="feat in features"
                        :key="feat.key"
                        class="landing-fade-in landing-glass-card flex flex-col gap-3 rounded-2xl p-6 transition-all duration-300"
                    >
                        <span class="text-2xl font-bold text-app-accent sm:text-3xl">{{ feat.icon }}</span>
                        <h3 class="font-display text-lg font-semibold text-app-text">{{ t('welcome.' + feat.key) }}</h3>
                        <p class="text-sm leading-relaxed text-app-muted">{{ t('welcome.' + feat.key + '_desc') }}</p>
                    </article>
                </div>
            </section>

            <footer ref="footerRef" class="mt-auto pt-16 text-center text-sm text-app-muted">
                {{ t('app.name') }} · {{ t('app.tagline') }}
            </footer>
        </div>
    </div>
</template>

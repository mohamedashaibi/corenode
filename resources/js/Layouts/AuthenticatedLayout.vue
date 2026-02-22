<script setup>
import { ref, computed, onMounted } from 'vue';
import gsap from 'gsap';
import ApplicationLogo from '@/Components/ApplicationLogo.vue';
import Dropdown from '@/Components/Dropdown.vue';
import DropdownLink from '@/Components/DropdownLink.vue';
import NavLink from '@/Components/NavLink.vue';
import ResponsiveNavLink from '@/Components/ResponsiveNavLink.vue';
import { Link, usePage } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';

const t = useTranslations();
const page = usePage();

/** When viewing a connection (query/schema UI), hide sidebar and bottom nav for a full-width workspace */
const hideAppNav = computed(() => {
    const name = page.component ?? '';
    return name === 'Connections/Show' || name === 'Connections/LocalShow';
});
const showingNavigationDropdown = ref(false);
const sidebarOpen = ref(false);
const isDark = ref(document.documentElement.classList.contains('dark'));

function toggleTheme() {
    isDark.value = !isDark.value;
    if (isDark.value) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
    } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
    }
}
const navRef = ref(null);
const mainRef = ref(null);

onMounted(() => {
    if (navRef.value) {
        gsap.fromTo(navRef.value, { y: -16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out' });
    }
    if (mainRef.value) {
        gsap.fromTo(mainRef.value, { opacity: 0 }, { opacity: 1, duration: 0.35, delay: 0.05, ease: 'power2.out' });
    }
});
</script>

<template>
    <div class="app-page-bg min-h-screen bg-app-bg">
        <!-- Desktop: Sidebar (hidden when viewing a connection / query workspace) -->
        <aside
            v-show="!hideAppNav"
            class="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col db-sidebar lg:flex"
            aria-label="Sidebar"
        >
            <div class="flex h-16 shrink-0 items-center border-b border-app-border/50 px-6">
                <Link :href="route('dashboard')" class="flex items-center gap-2.5 transition-opacity duration-150 hover:opacity-90">
                    <ApplicationLogo class="h-8 w-auto max-w-[140px]" />
                </Link>
            </div>
            <nav class="flex-1 space-y-0.5 overflow-y-auto p-3">
                <NavLink v-if="$page.props.auth?.user" :href="route('dashboard')" :active="route().current('dashboard')">{{ t('nav.dashboard') }}</NavLink>
                <NavLink v-if="$page.props.auth?.user" :href="route('connections.index')" :active="route().current('connections.*')">{{ t('nav.connections') }}</NavLink>
                <NavLink :href="route('pricing.index')" :active="route().current('pricing.*')">{{ t('nav.pricing') }}</NavLink>
                <NavLink v-if="$page.props.auth?.user" :href="route('subscription.index')" :active="route().current('subscription.*')">{{ t('nav.subscription') }}</NavLink>
                <NavLink v-if="$page.props.auth?.user" :href="route('wallet.index')" :active="route().current('wallet.*')">{{ t('nav.wallet') }}</NavLink>
                <NavLink v-if="$page.props.auth?.user?.is_admin" :href="route('admin.dashboard')" :active="route().current('admin.*')">{{ t('nav.admin') }}</NavLink>
            </nav>
            <div class="border-t border-app-border/50 p-3">
                <div v-if="$page.props.auth?.user" class="rounded-xl bg-app-panel/50 px-4 py-3">
                    <div class="flex items-center gap-2">
                        <span class="h-2 w-2 rounded-full bg-app-success shadow-[0_0_8px_var(--app-success)]" />
                        <span class="truncate text-base font-medium text-app-text">{{ $page.props.auth.user.name }}</span>
                    </div>
                </div>
            </div>
        </aside>

        <!-- Mobile: Top bar (full width when hideAppNav) -->
        <nav ref="navRef" class="fixed top-0 inset-x-0 z-50 db-sidebar border-b border-app-border/50" :class="hideAppNav ? '' : 'lg:start-64'">
            <div class="flex h-16 items-center justify-between px-4 sm:px-6">
                <div class="flex items-center gap-4">
                    <Link :href="route('dashboard')" class="flex items-center gap-2.5 lg:hidden">
                        <ApplicationLogo class="h-8 w-auto max-w-[120px]" />
                    </Link>
                    <button
                        v-show="!hideAppNav"
                        type="button"
                        class="rounded-lg p-2 text-app-muted transition-all duration-150 hover:bg-app-panel hover:text-app-text lg:hidden"
                        @click="sidebarOpen = !sidebarOpen"
                    >
                        <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path v-if="!sidebarOpen" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
                            <path v-else stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                <div class="flex items-center gap-2">
                    <button type="button" :aria-label="isDark ? t('nav.theme_light') : t('nav.theme_dark')" class="flex h-9 w-9 items-center justify-center rounded-lg text-app-muted transition-all duration-150 hover:bg-app-panel hover:text-app-text" @click="toggleTheme">
                        <svg v-if="isDark" class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                        <svg v-else class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                    </button>
                    <div class="flex rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-0.5">
                        <Link :href="route('locale.switch', { locale: 'en' })" class="rounded-md px-3 py-1.5 text-sm font-medium transition-all duration-150" :class="$page.props.locale === 'en' ? 'bg-cyan-500/15 text-cyan-400 shadow-glow-cyan-sm' : 'text-app-muted hover:text-cyan-400'">EN</Link>
                        <Link :href="route('locale.switch', { locale: 'ar' })" class="rounded-md px-3 py-1.5 text-sm font-medium transition-all duration-150" :class="$page.props.locale === 'ar' ? 'bg-cyan-500/15 text-cyan-400 shadow-glow-cyan-sm' : 'text-app-muted hover:text-cyan-400'">ع</Link>
                    </div>
                    <template v-if="$page.props.auth?.user">
                        <Dropdown align="right" width="48">
                            <template #trigger>
                                <button type="button" class="inline-flex items-center gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-3 py-2.5 text-sm font-medium text-app-text transition-all duration-150 hover:border-cyan-500/40 hover:bg-cyan-500/10">
                                    <span class="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
                                    {{ $page.props.auth.user.name }}
                                    <svg class="h-4 w-4 text-app-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                            </template>
                            <template #content>
                                <DropdownLink v-if="$page.props.auth?.user?.is_admin" :href="route('admin.dashboard')">{{ t('nav.admin_dashboard') }}</DropdownLink>
                                <DropdownLink :href="route('profile.edit')">{{ t('nav.profile') }}</DropdownLink>
                                <DropdownLink :href="route('logout')" method="post" as="button">{{ t('nav.logout') }}</DropdownLink>
                            </template>
                        </Dropdown>
                    </template>
                    <template v-else>
                        <Link :href="route('login')" class="rounded-lg px-4 py-2 text-sm font-medium text-app-muted transition-all duration-150 hover:text-cyan-400">{{ t('auth.login') }}</Link>
                        <Link :href="route('register')" class="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-400 transition-all duration-150 hover:bg-cyan-500/20">{{ t('common.register') }}</Link>
                    </template>
                </div>
            </div>
        </nav>

        <!-- Mobile sidebar overlay (hidden in connection workspace) -->
        <div
            v-show="!hideAppNav && sidebarOpen"
            class="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
            @click="sidebarOpen = false"
        />
        <aside
            v-show="!hideAppNav"
            :class="[sidebarOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full']"
            class="fixed inset-y-0 start-0 z-40 w-64 flex-col db-sidebar transition-transform duration-200 lg:hidden"
        >
            <div class="flex h-16 items-center justify-between border-b border-app-border/50 px-4">
                <ApplicationLogo class="h-8 w-auto" />
                <button type="button" class="rounded-lg p-2 text-app-muted hover:text-app-text" @click="sidebarOpen = false">
                    <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
            <nav class="space-y-0.5 p-3">
                <ResponsiveNavLink v-if="$page.props.auth?.user" :href="route('dashboard')" :active="route().current('dashboard')" @click="sidebarOpen = false">{{ t('nav.dashboard') }}</ResponsiveNavLink>
                <ResponsiveNavLink v-if="$page.props.auth?.user" :href="route('connections.index')" :active="route().current('connections.*')" @click="sidebarOpen = false">{{ t('nav.connections') }}</ResponsiveNavLink>
                <ResponsiveNavLink :href="route('pricing.index')" :active="route().current('pricing.*')" @click="sidebarOpen = false">{{ t('nav.pricing') }}</ResponsiveNavLink>
                <ResponsiveNavLink v-if="$page.props.auth?.user" :href="route('subscription.index')" :active="route().current('subscription.*')" @click="sidebarOpen = false">{{ t('nav.subscription') }}</ResponsiveNavLink>
                <ResponsiveNavLink v-if="$page.props.auth?.user" :href="route('wallet.index')" :active="route().current('wallet.*')" @click="sidebarOpen = false">{{ t('nav.wallet') }}</ResponsiveNavLink>
                <ResponsiveNavLink v-if="$page.props.auth?.user?.is_admin" :href="route('admin.dashboard')" :active="route().current('admin.*')" @click="sidebarOpen = false">{{ t('nav.admin') }}</ResponsiveNavLink>
            </nav>
            <div v-if="$page.props.auth?.user" class="border-t border-app-border/50 p-4">
                <div class="text-base font-semibold text-app-text">{{ $page.props.auth.user.name }}</div>
                <div class="text-sm text-app-muted">{{ $page.props.auth.user.email }}</div>
            </div>
        </aside>

        <!-- Mobile: Floating bottom dock (hidden in connection workspace) -->
        <nav v-show="!hideAppNav" class="fixed inset-x-0 bottom-0 z-50 flex items-center justify-around border-t border-app-border bg-app-card/95 px-2 py-3 backdrop-blur-xl dark:border-cyan-500/10 dark:bg-[#050608]/90 lg:hidden">
            <Link v-if="$page.props.auth?.user" :href="route('dashboard')" class="flex flex-col items-center gap-1 rounded-xl px-3 py-2 transition-colors" :class="route().current('connections.*') || route().current('dashboard') ? 'text-cyan-400' : 'text-app-muted hover:text-cyan-400'">
                <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
                <span class="text-[10px] font-medium">{{ t('nav.dashboard') }}</span>
            </Link>
            <Link v-if="$page.props.auth?.user" :href="route('connections.index')" class="flex flex-col items-center gap-1 rounded-xl px-3 py-2 transition-colors" :class="route().current('connections.*') ? 'text-cyan-400' : 'text-app-muted hover:text-cyan-400'">
                <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" /></svg>
                <span class="text-[10px] font-medium">{{ t('nav.connections') }}</span>
            </Link>
            <Link :href="route('pricing.index')" class="flex flex-col items-center gap-1 rounded-xl px-3 py-2 transition-colors" :class="route().current('pricing.*') ? 'text-cyan-400' : 'text-app-muted hover:text-cyan-400'">
                <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <span class="text-[10px] font-medium">{{ t('nav.pricing') }}</span>
            </Link>
            <Link v-if="$page.props.auth?.user" :href="route('wallet.index')" class="flex flex-col items-center gap-1 rounded-xl px-3 py-2 transition-colors" :class="route().current('wallet.*') ? 'text-cyan-400' : 'text-app-muted hover:text-cyan-400'">
                <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                <span class="text-[10px] font-medium">{{ t('nav.wallet') }}</span>
            </Link>
        </nav>

        <!-- Main content (full width when hideAppNav) -->
        <div class="relative z-10 pt-16" :class="hideAppNav ? 'pb-8 lg:pb-8' : 'pb-20 lg:pb-0 lg:ps-64'">
            <header v-if="$slots.header" class="sticky top-16 z-20 border-b border-app-border bg-app-card/95 backdrop-blur-xl dark:border-cyan-500/10 dark:bg-[#050608]/90 lg:top-0">
                <div class="px-4 py-5 sm:px-6 lg:px-8">
                    <slot name="header" />
                </div>
            </header>

            <main ref="mainRef" data-inertia-main class="min-h-[60vh]">
                <slot />
            </main>
        </div>
    </div>
</template>

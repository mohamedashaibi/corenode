<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import { Head, Link } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    stats: Object,
    recent_users: Array,
    recent_subscriptions: Array,
});

const t = useTranslations();
</script>

<template>
    <Head :title="t('admin.dashboard')" />

    <AuthenticatedLayout>
        <template #header>
            <div>
                <h2 class="et-section-title font-display text-2xl font-bold tracking-tight text-app-text">
                    {{ t('admin.dashboard') }}
                </h2>
                <p class="mt-1 text-sm text-app-muted">{{ t('admin.overview_subtitle') }}</p>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
                <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    <Link :href="route('admin.users.index')" class="fui-card group rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40">
                        <h3 class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('admin.users') }}</h3>
                        <p class="mt-2 font-mono text-3xl font-bold tabular-nums text-cyan-400">{{ stats?.users_count ?? 0 }}</p>
                        <span class="mt-2 inline-flex items-center gap-1 text-sm font-medium text-cyan-400 group-hover:text-cyan-300">{{ t('admin.view_all') }} →</span>
                    </Link>
                    <Link :href="route('admin.subscriptions.index')" class="fui-card group rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40">
                        <h3 class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('admin.subscriptions') }}</h3>
                        <p class="mt-2 font-mono text-3xl font-bold tabular-nums text-cyan-400">{{ stats?.active_subscriptions ?? 0 }}</p>
                        <span class="mt-2 inline-flex items-center gap-1 text-sm font-medium text-cyan-400 group-hover:text-cyan-300">{{ t('admin.view_all') }} →</span>
                    </Link>
                    <Link :href="route('admin.coupons.index')" class="fui-card group rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40">
                        <h3 class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('admin.coupons') }}</h3>
                        <p class="mt-2 font-mono text-3xl font-bold tabular-nums text-cyan-400">{{ stats?.coupons_count ?? 0 }}</p>
                        <span class="mt-2 inline-flex items-center gap-1 text-sm font-medium text-cyan-400 group-hover:text-cyan-300">{{ t('admin.view_all') }} →</span>
                    </Link>
                    <Link :href="route('admin.vouchers.index')" class="fui-card group rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40">
                        <h3 class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('admin.vouchers') }}</h3>
                        <p class="mt-2 font-mono text-3xl font-bold tabular-nums text-cyan-400">{{ stats?.vouchers_count ?? 0 }}</p>
                        <span class="mt-2 inline-flex items-center gap-1 text-sm font-medium text-cyan-400 group-hover:text-cyan-300">{{ t('admin.view_all') }} →</span>
                    </Link>
                    <div class="fui-card rounded-2xl p-6">
                        <h3 class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('admin.revenue') }}</h3>
                        <p class="mt-2 font-mono text-3xl font-bold tabular-nums text-cyan-400 fui-glow-cyan">LYD {{ (stats?.revenue ?? 0).toFixed(2) }}</p>
                    </div>
                    <Link :href="route('admin.wallets.index')" class="fui-card group rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40">
                        <h3 class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('admin.total_wallet_balance') }}</h3>
                        <p class="mt-2 font-mono text-3xl font-bold tabular-nums text-cyan-400 fui-glow-cyan">LYD {{ (stats?.total_wallet_balance ?? 0).toFixed(2) }}</p>
                        <span class="mt-2 inline-flex items-center gap-1 text-sm font-medium text-cyan-400 group-hover:text-cyan-300">{{ t('admin.view_all') }} →</span>
                    </Link>
                </div>

                <div class="mt-8 grid gap-8 lg:grid-cols-2">
                    <div class="fui-card overflow-hidden rounded-2xl">
                        <div class="border-b border-white/5 bg-gradient-to-r from-cyan-500/5 to-transparent px-4 py-3">
                            <h3 class="font-display font-semibold text-app-text">{{ t('admin.recent_users') }}</h3>
                        </div>
                        <ul class="divide-y divide-white/5">
                            <li v-for="u in recent_users" :key="u.id" class="flex items-center justify-between px-4 py-3">
                                <div>
                                    <span class="font-medium text-app-text">{{ u.name }}</span>
                                    <span class="ml-2 text-sm text-app-muted">{{ u.email }}</span>
                                    <span v-if="u.is_admin" class="ml-2 rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-xs font-medium text-cyan-400">Admin</span>
                                </div>
                                <span class="text-xs text-app-muted">{{ new Date(u.created_at).toLocaleDateString() }}</span>
                            </li>
                            <li v-if="!recent_users?.length" class="px-4 py-8 text-center text-app-muted">{{ t('admin.no_users_yet') }}</li>
                        </ul>
                        <div class="border-t border-white/5 bg-app-panel px-4 py-2">
                            <Link :href="route('admin.users.index')" class="text-sm font-medium text-cyan-400 hover:underline">{{ t('admin.view_all') }}</Link>
                        </div>
                    </div>

                    <div class="fui-card overflow-hidden rounded-2xl">
                        <div class="border-b border-white/5 bg-gradient-to-r from-cyan-500/5 to-transparent px-4 py-3">
                            <h3 class="font-display font-semibold text-app-text">{{ t('admin.recent_subscriptions') }}</h3>
                        </div>
                        <ul class="divide-y divide-white/5">
                            <li v-for="s in recent_subscriptions" :key="s.id" class="flex items-center justify-between px-4 py-3">
                                <div>
                                    <span class="font-medium text-app-text">{{ s.user?.name ?? s.user?.email ?? '—' }}</span>
                                    <span class="ml-2 text-sm text-app-muted">{{ s.plan?.name }} · LYD {{ ((s.amount_paid_cents ?? 0) / 100).toFixed(2) }}</span>
                                </div>
                                <span class="text-xs text-app-muted">{{ s.status }}</span>
                            </li>
                            <li v-if="!recent_subscriptions?.length" class="px-4 py-8 text-center text-app-muted">{{ t('admin.no_subscriptions_yet') }}</li>
                        </ul>
                        <div class="border-t border-white/5 bg-app-panel px-4 py-2">
                            <Link :href="route('admin.subscriptions.index')" class="text-sm font-medium text-cyan-400 hover:underline">{{ t('admin.view_all') }}</Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

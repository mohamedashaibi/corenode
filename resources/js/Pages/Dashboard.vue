<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import ProgressRing from '@/Components/ProgressRing.vue';
import { Head, Link } from '@inertiajs/vue3';
import { onMounted, ref } from 'vue';
import gsap from 'gsap';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    stats: Object,
    recent_connections: Array,
});

const t = useTranslations();
const statsRef = ref(null);
const recentRef = ref(null);

onMounted(() => {
    if (statsRef.value?.children?.length) {
        gsap.fromTo(statsRef.value.children, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.05, ease: 'power2.out' });
    }
    if (recentRef.value) {
        gsap.fromTo(recentRef.value, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, delay: 0.15, ease: 'power2.out' });
    }
});
</script>

<template>
    <Head :title="t('dashboard.title')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 class="et-section-title font-display text-2xl font-bold tracking-tight text-app-text">
                        {{ t('dashboard.title') }}
                    </h2>
                    <p class="mt-1 text-sm text-app-muted">{{ t('dashboard.subtitle') }}</p>
                </div>
                <Link :href="route('connections.create')" class="inline-flex">
                    <PrimaryButton>+ {{ t('dashboard.add_connection') }}</PrimaryButton>
                </Link>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
                <!-- Stats grid: 2x4 on desktop, responsive -->
                <div ref="statsRef" class="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                    <!-- Connections usage -->
                    <Link :href="route('connections.index')" class="fui-card group rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40">
                        <div class="flex items-center gap-3">
                            <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10">
                                <svg class="h-6 w-6 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
                                </svg>
                            </div>
                            <div class="min-w-0">
                                <div class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('dashboard.connections_used') }}</div>
                                <div class="mt-0.5 font-mono text-2xl font-bold tabular-nums text-cyan-400 fui-glow-cyan">{{ stats?.connections_count ?? 0 }}</div>
                                <div class="text-xs text-app-muted">/ {{ stats?.max_connections ?? 0 }} {{ t('dashboard.slots') }}</div>
                            </div>
                        </div>
                    </Link>

                    <!-- Connections progress -->
                    <div class="fui-card flex items-center gap-4 rounded-2xl p-5">
                        <ProgressRing :value="stats?.connections_usage_percent ?? 0" :size="56" :stroke-width="4" color="cyan" />
                        <div class="min-w-0">
                            <div class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('connections.title') }}</div>
                            <div class="mt-1 font-mono text-lg font-bold tabular-nums text-cyan-400">{{ Math.round((stats?.connections_usage_percent ?? 0) * 100) }}%</div>
                        </div>
                    </div>

                    <!-- Drivers -->
                    <div class="fui-card rounded-2xl p-5">
                        <div class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('dashboard.drivers') }}</div>
                        <div class="mt-2 font-mono text-2xl font-bold tabular-nums text-app-text">{{ stats?.driver_count ?? 0 }}</div>
                        <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
                            <div
                                class="h-full rounded-full bg-gradient-to-r from-cyan-500 to-transparent transition-all duration-700"
                                :style="{ width: `${Math.min(100, (stats?.driver_count ?? 0) * 25)}%` }"
                            />
                        </div>
                    </div>

                    <!-- Saved queries -->
                    <div class="fui-card rounded-2xl p-5">
                        <div class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('dashboard.saved_queries') }}</div>
                        <div class="mt-2 font-mono text-2xl font-bold tabular-nums text-app-text">{{ stats?.saved_queries_count ?? 0 }}</div>
                        <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
                            <div
                                class="h-full rounded-full bg-gradient-to-r from-pink-500/80 to-transparent transition-all duration-700"
                                :style="{ width: `${Math.min(100, (stats?.saved_queries_usage_percent ?? 0) * 100)}%` }"
                            />
                        </div>
                    </div>

                    <!-- Wallet balance -->
                    <Link :href="route('wallet.index')" class="fui-card group rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40">
                        <div class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('dashboard.wallet_balance') }}</div>
                        <div class="mt-2 font-mono text-xl font-bold tabular-nums text-cyan-400 fui-glow-cyan">
                            {{ stats?.wallet_currency ?? 'LYD' }} {{ (stats?.wallet_balance ?? 0).toFixed(2) }}
                        </div>
                    </Link>

                    <!-- Current plan -->
                    <Link :href="route('subscription.index')" class="fui-card group rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/40">
                        <div class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('dashboard.current_plan') }}</div>
                        <div class="mt-2 font-display text-lg font-bold text-cyan-400">{{ stats?.plan_name ?? 'Free' }}</div>
                    </Link>
                </div>

                <!-- Quick actions row -->
                <div class="mt-6 flex flex-wrap gap-3">
                    <Link :href="route('connections.create')" class="fui-card group flex items-center gap-3 rounded-2xl px-5 py-3 transition-all hover:border-cyan-500/30">
                        <span class="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-xl text-cyan-400">+</span>
                        <span class="font-semibold text-cyan-400">{{ t('dashboard.add_connection') }}</span>
                    </Link>
                    <Link :href="route('wallet.index')" class="fui-card group flex items-center gap-3 rounded-2xl px-5 py-3 transition-all hover:border-cyan-500/30">
                        <span class="flex h-10 w-10 items-center justify-center rounded-xl border border-pink-500/20 bg-pink-500/10 text-xl text-pink-400">$</span>
                        <span class="font-semibold text-pink-400">{{ t('dashboard.top_up') }}</span>
                    </Link>
                    <Link :href="route('subscription.index')" class="fui-card group flex items-center gap-3 rounded-2xl px-5 py-3 transition-all hover:border-cyan-500/30">
                        <span class="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-xl text-emerald-400">◇</span>
                        <span class="font-semibold text-emerald-400">{{ t('dashboard.manage_plan') }}</span>
                    </Link>
                </div>

                <!-- Recent connections -->
                <div ref="recentRef" class="mt-10">
                    <div class="mb-4 flex items-center justify-between">
                        <h3 class="font-display text-sm font-semibold uppercase tracking-wider text-app-muted">{{ t('dashboard.recent_connections') }}</h3>
                        <Link :href="route('connections.index')" class="text-sm font-medium text-cyan-400 transition hover:text-cyan-300 hover:underline">
                            {{ t('dashboard.view_all') }} →
                        </Link>
                    </div>
                    <div v-if="recent_connections?.length > 0" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <Link
                            v-for="conn in recent_connections"
                            :key="conn.id"
                            :href="route('connections.show', conn.id)"
                            class="fui-card group flex items-center gap-4 rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:border-cyan-500/40"
                        >
                            <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 font-mono text-xl font-bold text-cyan-400">
                                {{ conn.driver?.charAt(0)?.toUpperCase() ?? '?' }}
                            </div>
                            <div class="min-w-0 flex-1">
                                <h4 class="truncate font-display font-semibold text-app-text group-hover:text-cyan-400">{{ conn.name }}</h4>
                                <p class="truncate text-xs text-app-muted">{{ conn.driver }} · {{ conn.host || '—' }}</p>
                            </div>
                            <span class="text-cyan-400 opacity-0 transition group-hover:opacity-100">→</span>
                        </Link>
                    </div>
                    <div v-else class="fui-card rounded-2xl border-2 border-dashed border-white/10 p-8 text-center">
                        <p class="text-app-muted">{{ t('connections.empty_hint') }}</p>
                        <Link :href="route('connections.create')" class="mt-4 inline-block">
                            <PrimaryButton>{{ t('dashboard.add_connection') }}</PrimaryButton>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import ProgressRing from '@/Components/ProgressRing.vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { onMounted, ref, computed } from 'vue';
import gsap from 'gsap';
import { useTranslations } from '@/composables/useTranslations';
import { useLocalConnections } from '@/composables/useLocalConnections';

const t = useTranslations();
const { list: connections, refresh } = useLocalConnections();
const cardsRef = ref(null);
const emptyRef = ref(null);

const driverCount = computed(() => [...new Set((connections.value ?? []).map((c) => c.driver))].length);
const maxConnections = 50;
const usagePercent = computed(() => Math.min(1, (connections.value?.length ?? 0) / maxConnections));

function openConnection(conn) {
    const config = {
        id: conn.id,
        name: conn.name,
        driver: conn.driver,
        host: conn.host,
        port: conn.port,
        database: conn.database,
        username: conn.username,
        password: conn.password,
        options: conn.options,
    };
    sessionStorage.setItem('db_connection', JSON.stringify(config));
    router.visit(route('connections.local'));
}

function editConnection(conn) {
    sessionStorage.setItem('db_connection_edit', JSON.stringify(conn));
    router.visit(route('connections.local.edit'));
}

function deleteConnection(conn) {
    if (!confirm(t('connections.delete_confirm'))) return;
    const { remove } = useLocalConnections();
    remove(conn.id);
}

onMounted(() => {
    refresh(); // sync from localStorage (handles edits from other tabs / navigation)
    if (cardsRef.value?.children?.length) {
        gsap.fromTo(cardsRef.value.children, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, ease: 'power2.out' });
    }
    if (emptyRef.value) {
        gsap.fromTo(emptyRef.value, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'power2.out' });
    }
});
</script>

<template>
    <Head :title="t('connections.title')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 class="font-display text-2xl font-bold tracking-tight text-app-text">
                        {{ t('connections.title') }}
                    </h2>
                    <p class="mt-0.5 text-sm text-app-muted">{{ t('connections.subtitle') }}</p>
                </div>
                <Link :href="route('connections.create')" class="inline-flex">
                    <PrimaryButton>+ {{ t('connections.new') }}</PrimaryButton>
                </Link>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
                <Transition enter-active-class="transition duration-300 ease-out" enter-from-class="opacity-0 translate-y-2" enter-to-class="opacity-100 translate-y-0">
                    <div v-if="$page.props.flash?.success" class="mb-6 flex items-center gap-3 rounded-xl border border-app-success/30 bg-app-success/10 px-5 py-4 text-app-success">
                        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-app-success/20 text-lg">✓</span>
                        {{ $page.props.flash.success }}
                    </div>
                </Transition>

                <div v-if="connections.length > 0" class="mb-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
                    <div class="fui-card flex items-center gap-5 rounded-2xl p-6">
                        <ProgressRing :value="usagePercent" :size="72" :stroke-width="5" color="cyan" />
                        <div class="min-w-0">
                            <div class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('connections.title') }}</div>
                            <div class="mt-1 font-mono text-3xl font-bold tabular-nums text-cyan-400 fui-glow-cyan">{{ connections.length }}</div>
                            <div class="mt-0.5 text-xs text-app-muted">/ {{ maxConnections }} (local)</div>
                        </div>
                    </div>

                    <div class="fui-card rounded-2xl p-6">
                        <div class="text-xs font-medium uppercase tracking-wider text-app-muted">Drivers</div>
                        <div class="mt-2 font-mono text-3xl font-bold tabular-nums text-app-text">{{ driverCount }}</div>
                        <div class="mt-2 h-2 overflow-hidden rounded-full bg-white/5">
                            <div
                                class="h-full rounded-full bg-gradient-to-r from-cyan-500 to-transparent transition-all duration-700"
                                :style="{ width: `${Math.min(100, driverCount * 25)}%` }"
                            />
                        </div>
                    </div>

                    <div class="fui-card flex items-center gap-4 rounded-2xl p-6">
                        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10">
                            <span class="fui-pill-pulse h-3 w-3 rounded-full bg-emerald-400" />
                        </div>
                        <div class="min-w-0">
                            <div class="text-xs font-medium uppercase tracking-wider text-app-muted">Storage</div>
                            <div class="mt-1 font-mono text-xl font-bold text-emerald-400">Local</div>
                        </div>
                    </div>

                    <Link :href="route('connections.create')" class="fui-card group flex items-center gap-4 rounded-2xl p-6 transition-all hover:border-cyan-500/30">
                        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-xl text-cyan-400 transition-colors group-hover:border-cyan-500/40 group-hover:bg-cyan-500/15">+</div>
                        <div class="min-w-0">
                            <div class="text-xs font-medium uppercase tracking-wider text-app-muted">Quick action</div>
                            <div class="mt-1 font-semibold text-cyan-400 group-hover:text-cyan-300">{{ t('connections.new') }}</div>
                        </div>
                    </Link>
                </div>

                <div v-if="connections.length === 0" ref="emptyRef" class="fui-card overflow-hidden border-2 border-dashed border-white/10 p-16 text-center">
                    <div class="mx-auto flex h-24 w-24 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10 text-5xl text-cyan-400">⊞</div>
                    <h3 class="mt-8 font-display text-xl font-semibold text-app-text">{{ t('connections.empty') }}</h3>
                    <p class="mx-auto mt-3 max-w-md text-sm leading-relaxed text-app-muted">{{ t('connections.empty_hint') }}</p>
                    <Link :href="route('connections.create')" class="mt-10 inline-block">
                        <PrimaryButton class="px-8 py-3.5">{{ t('connections.add_first') }}</PrimaryButton>
                    </Link>
                </div>

                <div v-else>
                    <h3 class="mb-4 font-display text-sm font-semibold uppercase tracking-wider text-app-muted">{{ t('connections.your_connections') }}</h3>
                    <div ref="cardsRef" class="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                        <div
                            v-for="conn in connections"
                            :key="conn.id"
                            class="fui-card group overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-0.5"
                        >
                            <button type="button" class="block w-full p-6 text-left" @click="openConnection(conn)">
                                <div class="flex items-start gap-4">
                                    <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 to-transparent font-mono text-2xl font-bold text-cyan-400 ring-1 ring-cyan-500/20 transition-all group-hover:ring-cyan-500/40">
                                        {{ conn.driver.charAt(0).toUpperCase() }}
                                    </div>
                                    <div class="min-w-0 flex-1">
                                        <h3 class="truncate font-display text-lg font-bold text-app-text transition-colors group-hover:text-cyan-400">{{ conn.name }}</h3>
                                        <p class="mt-1 truncate font-mono text-sm text-app-muted">
                                            {{ conn.driver }} · {{ conn.host || '—' }} · {{ conn.database || '—' }}
                                        </p>
                                        <p class="mt-4 font-mono text-xs text-app-muted">{{ t('connections.updated') }} {{ new Date(conn.updated_at).toLocaleDateString() }}</p>
                                    </div>
                                </div>
                            </button>
                            <div class="flex border-t border-white/5">
                                <button
                                    type="button"
                                    class="flex-1 border-inline-end border-cyan-500/10 py-4 text-center text-sm font-semibold text-cyan-400 transition-colors hover:bg-cyan-500/10"
                                    @click="editConnection(conn)"
                                >
                                    {{ t('connections.edit') }}
                                </button>
                                <button
                                    type="button"
                                    class="flex-1 py-4 text-center text-sm font-semibold text-red-400/80 transition-colors hover:bg-red-500/10 hover:text-red-400"
                                    @click="deleteConnection(conn)"
                                >
                                    {{ t('connections.delete') }}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

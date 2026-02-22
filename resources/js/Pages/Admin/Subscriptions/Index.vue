<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import { Head, Link } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    subscriptions: Object,
    filters: Object,
});

const t = useTranslations();
</script>

<template>
    <Head :title="t('admin.subscriptions')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 class="et-section-title font-display text-2xl font-bold tracking-tight text-app-text">{{ t('admin.subscriptions') }}</h2>
                    <p class="mt-1 text-sm text-app-muted">{{ t('admin.subscriptions_subtitle') }}</p>
                </div>
                <Link :href="route('admin.dashboard')" class="text-sm font-medium text-cyan-400 hover:underline">← {{ t('admin.dashboard') }}</Link>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
                <div class="fui-card overflow-hidden rounded-2xl">
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-white/5">
                            <thead class="bg-gradient-to-r from-cyan-500/10 to-transparent">
                                <tr>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">User</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Plan</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Status</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Amount</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Ends</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Created</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-white/5 bg-app-card">
                                <tr v-for="s in subscriptions?.data" :key="s.id" class="hover:bg-app-panel/50">
                                    <td class="px-4 py-3">
                                        <span class="font-medium text-app-text">{{ s.user?.name }}</span>
                                        <span class="block text-sm text-app-muted">{{ s.user?.email }}</span>
                                    </td>
                                    <td class="px-4 py-3">{{ s.plan?.name }}</td>
                                    <td class="px-4 py-3">
                                        <span class="rounded border px-1.5 py-0.5 text-xs font-medium" :class="s.status === 'active' ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400' : 'border-white/10 bg-white/5 text-app-muted'">{{ s.status }}</span>
                                    </td>
                                    <td class="px-4 py-3">LYD {{ ((s.amount_paid_cents ?? 0) / 100).toFixed(2) }}</td>
                                    <td class="px-4 py-3 text-sm text-app-muted">{{ s.ends_at ? new Date(s.ends_at).toLocaleDateString() : '—' }}</td>
                                    <td class="px-4 py-3 text-sm text-app-muted">{{ new Date(s.created_at).toLocaleDateString() }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div v-if="subscriptions?.links?.length" class="flex flex-wrap justify-center gap-2 border-t border-white/5 bg-gradient-to-r from-cyan-500/5 to-transparent px-4 py-3">
                        <template v-for="(link, i) in subscriptions.links" :key="i">
                            <Link
                                v-if="link.url"
                                :href="link.url"
                                class="rounded border px-3 py-1 text-sm"
                                :class="link.active ? 'border-cyan-500 bg-cyan-500/20 text-cyan-400 shadow-glow-cyan-sm' : 'border-white/10 hover:border-cyan-500/30 hover:bg-cyan-500/10'"
                                v-html="link.label"
                            />
                            <span v-else class="rounded border border-white/10 px-3 py-1 text-sm text-app-muted" v-html="link.label" />
                        </template>
                    </div>
                </div>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

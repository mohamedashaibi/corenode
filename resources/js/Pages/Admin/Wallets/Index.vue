<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import TextInput from '@/Components/TextInput.vue';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    wallets: Object,
    filters: Object,
});

const t = useTranslations();

const searchForm = useForm({
    q: '',
});

function search() {
    searchForm.get(route('admin.wallets.index'), { preserveState: true });
}
</script>

<template>
    <Head :title="t('admin.wallets')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 class="et-section-title font-display text-2xl font-bold tracking-tight text-app-text">{{ t('admin.wallets') }}</h2>
                    <p class="mt-1 text-sm text-app-muted">{{ t('admin.wallets_subtitle') }}</p>
                </div>
                <Link :href="route('admin.dashboard')" class="text-sm font-medium text-cyan-400 hover:underline">← {{ t('admin.dashboard') }}</Link>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
                <form class="mb-6 flex gap-2" @submit.prevent="search">
                    <TextInput v-model="searchForm.q" type="search" class="max-w-xs" :placeholder="t('admin.search_placeholder_user')" />
                    <button type="submit" class="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-600">{{ t('common.search') }}</button>
                </form>

                <div class="fui-card overflow-hidden rounded-2xl">
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-white/5">
                            <thead class="bg-gradient-to-r from-cyan-500/10 to-transparent">
                                <tr>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">User</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Balance</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Currency</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Updated</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-white/5 bg-app-card">
                                <tr v-for="w in wallets?.data" :key="w.id" class="hover:bg-app-panel/50">
                                    <td class="px-4 py-3">
                                        <span class="font-medium text-app-text">{{ w.user?.name }}</span>
                                        <span class="block text-sm text-app-muted">{{ w.user?.email }}</span>
                                    </td>
                                    <td class="px-4 py-3 font-mono font-medium tabular-nums text-cyan-400">{{ w.currency || 'LYD' }} {{ (w.balance ?? 0).toFixed(2) }}</td>
                                    <td class="px-4 py-3">{{ w.currency }}</td>
                                    <td class="px-4 py-3 text-sm text-app-muted">{{ new Date(w.updated_at).toLocaleDateString() }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div v-if="wallets?.links?.length" class="flex flex-wrap justify-center gap-2 border-t border-white/5 bg-gradient-to-r from-cyan-500/5 to-transparent px-4 py-3">
                        <template v-for="(link, i) in wallets.links" :key="i">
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

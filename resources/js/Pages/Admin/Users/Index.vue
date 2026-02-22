<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import TextInput from '@/Components/TextInput.vue';
import { Head, Link, router, useForm } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    users: Object,
    filters: Object,
});

const t = useTranslations();

const searchForm = useForm({
    q: '',
});

function search() {
    searchForm.get(route('admin.users.index'), { preserveState: true });
}
</script>

<template>
    <Head :title="t('admin.users')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 class="et-section-title font-display text-2xl font-bold tracking-tight text-app-text">{{ t('admin.users') }}</h2>
                    <p class="mt-1 text-sm text-app-muted">{{ t('admin.users_subtitle') }}</p>
                </div>
                <Link :href="route('admin.dashboard')" class="text-sm font-medium text-cyan-400 transition hover:text-cyan-300 hover:underline">← {{ t('admin.dashboard') }}</Link>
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
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Name</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Email</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Plan</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Connections</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Admin</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Joined</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-white/5 bg-app-card">
                                <tr v-for="u in users?.data" :key="u.id" class="hover:bg-app-panel/50">
                                    <td class="px-4 py-3 font-medium text-app-text">{{ u.name }}</td>
                                    <td class="px-4 py-3 text-app-muted">{{ u.email }}</td>
                                    <td class="px-4 py-3">{{ u.current_plan }}</td>
                                    <td class="px-4 py-3">{{ u.connections_count }}</td>
                                    <td class="px-4 py-3">
                                        <span v-if="u.is_admin" class="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-xs font-medium text-cyan-400">Admin</span>
                                        <span v-else class="text-app-muted">—</span>
                                    </td>
                                    <td class="px-4 py-3 text-sm text-app-muted">{{ new Date(u.created_at).toLocaleDateString() }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div v-if="users?.links?.length" class="flex flex-wrap justify-center gap-2 border-t border-white/5 bg-gradient-to-r from-cyan-500/5 to-transparent px-4 py-3">
                        <template v-for="(link, i) in users.links" :key="i">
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

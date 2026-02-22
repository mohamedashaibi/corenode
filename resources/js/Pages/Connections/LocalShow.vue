<script setup>
import { onMounted, ref } from 'vue';
import { router } from '@inertiajs/vue3';
import Show from './Show.vue';
import { useTranslations } from '@/composables/useTranslations';

const t = useTranslations();
const connection = ref(null);
const loading = ref(true);

const validDrivers = ['mysql', 'pgsql', 'sqlite', 'sqlsrv', 'mongodb'];

onMounted(() => {
    try {
        const raw = sessionStorage.getItem('db_connection');
        if (raw) {
            connection.value = JSON.parse(raw);
        }
    } catch {}
    loading.value = false;
    const c = connection.value;
    if (!c || !c.driver || !validDrivers.includes(c.driver)) {
        router.visit(route('connections.index'));
    }
});
</script>

<template>
    <div v-if="loading" class="flex min-h-screen items-center justify-center bg-app-bg text-app-muted">
        {{ t('common.loading') }}
    </div>
    <Show v-else-if="connection" :connection="connection" :saved-queries="[]" :is-local="true" />
</template>

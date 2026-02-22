<script setup>
import { watch, onMounted } from 'vue';
import { usePage } from '@inertiajs/vue3';

const page = usePage();

function syncDir() {
    const props = page?.props;
    if (!props) return;
    const dir = props.dir || 'ltr';
    const locale = props.locale || 'en';
    const lang = locale === 'ar' ? 'ar' : String(locale).replace('_', '-');
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;
}

onMounted(() => syncDir());
watch(
    () => [page?.props?.dir, page?.props?.locale],
    () => syncDir(),
    { immediate: false }
);
</script>

<template>
    <!-- Renders nothing; only syncs document dir/lang -->
</template>

<script setup>
import { computed } from 'vue';
import { Link } from '@inertiajs/vue3';

const props = defineProps({
    href: { type: String, required: true },
    active: { type: Boolean },
});

const classes = computed(() =>
    props.active
        ? 'block w-full ps-3 pe-4 py-2.5 border-s-4 border-cyan-500 text-start text-lg font-medium text-cyan-400 bg-cyan-500/10 focus:outline-none'
        : 'block w-full ps-3 pe-4 py-2.5 border-s-4 border-transparent text-start text-lg font-medium text-app-muted hover:bg-app-panel hover:text-app-text hover:border-cyan-500/50 focus:outline-none transition duration-150'
);
</script>

<template>
    <Link :href="href" :class="classes">
        <slot />
    </Link>
</template>

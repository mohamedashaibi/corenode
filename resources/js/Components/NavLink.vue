<script setup>
import { computed } from 'vue';
import { Link } from '@inertiajs/vue3';

const props = defineProps({
    href: { type: String, required: true },
    active: { type: Boolean },
});

const classes = computed(() =>
    props.active
        ? 'db-nav-active flex items-center rounded-lg px-4 py-2.5 text-base font-semibold text-cyan-400 transition-all duration-150'
        : 'flex items-center rounded-lg px-4 py-2.5 text-base font-medium text-app-muted transition-all duration-150 hover:bg-cyan-500/5 hover:text-cyan-400/90'
);
</script>

<template>
    <Link :href="href" :class="classes">
        <slot />
    </Link>
</template>

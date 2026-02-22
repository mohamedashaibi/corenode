<script setup>
import { Link } from '@inertiajs/vue3';

defineProps({
    href: { type: String, required: true },
});
</script>

<template>
    <Link
        :href="href"
        class="block w-full px-4 py-2.5 text-start text-sm text-app-text transition hover:bg-cyan-500/10 hover:text-cyan-400 focus:outline-none"
    >
        <slot />
    </Link>
</template>

<script setup>
defineProps({
    type: { type: String, default: 'button' },
});
</script>

<template>
    <button
        :type="type"
        class="inline-flex items-center rounded-lg border border-cyber-border bg-cyber-panel px-4 py-2.5 text-sm font-semibold uppercase tracking-wider text-app-muted transition duration-150 hover:border-cyber-cyan/40 hover:text-cyber-cyan focus:outline-none focus:ring-2 focus:ring-cyber-cyan/50 disabled:opacity-50"
    >
        <slot />
    </button>
</template>

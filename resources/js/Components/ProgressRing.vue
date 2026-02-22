<script setup>
import { computed } from 'vue';

const props = defineProps({
    value: { type: Number, default: 0 }, // 0–1 or 0–100
    size: { type: Number, default: 64 },
    strokeWidth: { type: Number, default: 4 },
    color: { type: String, default: 'mint' }, // mint | pink | violet
});

const radius = computed(() => (props.size - props.strokeWidth) / 2);
const circumference = computed(() => 2 * Math.PI * radius.value);
const progress = computed(() => {
    const v = props.value;
    return v > 1 ? v / 100 : v;
});
const strokeDash = computed(() => circumference.value * progress.value);

const colorClass = computed(() => {
    if (props.color === 'pink') return 'stroke-pink-400';
    if (props.color === 'violet') return 'stroke-violet-400';
    if (props.color === 'cyan') return 'stroke-cyan-400';
    return 'stroke-cyan-400';
});
</script>

<template>
    <svg :width="size" :height="size" class="rotate-[-90deg]">
        <circle
            :cx="size / 2"
            :cy="size / 2"
            :r="radius"
            fill="none"
            stroke="currentColor"
            :stroke-width="strokeWidth"
            class="text-white/5"
        />
        <circle
            :cx="size / 2"
            :cy="size / 2"
            :r="radius"
            fill="none"
            stroke="currentColor"
            :stroke-width="strokeWidth"
            stroke-linecap="round"
            class="db-ring transition-all duration-700 ease-out"
            :class="colorClass"
            :stroke-dasharray="circumference"
            :stroke-dashoffset="circumference - strokeDash"
        />
    </svg>
</template>

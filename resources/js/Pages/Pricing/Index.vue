<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import { Head, Link } from '@inertiajs/vue3';
import { onMounted, ref } from 'vue';
import gsap from 'gsap';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    plans: Array,
});

const t = useTranslations();
const plansRef = ref(null);

onMounted(() => {
    if (plansRef.value?.children?.length) {
        gsap.fromTo(
            plansRef.value.children,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out' }
        );
    }
});
</script>

<template>
    <Head :title="t('pricing.title')" />

    <AuthenticatedLayout>
        <template #header>
            <div>
                <h2 class="et-section-title font-display text-2xl font-bold tracking-tight text-app-text">
                    {{ t('pricing.title') }}
                </h2>
                <p class="mt-1 text-sm text-app-muted">{{ t('pricing.subtitle') }}</p>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
                <div ref="plansRef" class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    <div
                        v-for="plan in plans"
                        :key="plan.id"
                        class="fui-card group overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-0.5"
                        :class="[
                            plan.slug === 'free' ? 'border-white/10' : 'border-cyan-500/30 hover:border-cyan-500/50',
                            plan.slug === 'starter' && 'ring-1 ring-cyan-500/30 shadow-glow-cyan-sm'
                        ]"
                    >
                        <div class="relative p-6">
                            <div v-if="plan.slug === 'starter'" class="absolute -top-px start-6 end-6 h-px bg-gradient-to-r from-transparent via-cyan-500/60 to-transparent" />
                            <h3 class="font-display text-lg font-bold text-app-text">{{ plan.name }}</h3>
                            <p class="mt-2 text-sm text-app-muted">{{ plan.description }}</p>
                            <div class="mt-5 flex items-baseline gap-2">
                                <span
                                    class="font-mono text-3xl font-bold tabular-nums"
                                    :class="plan.slug === 'free' ? 'text-app-text' : 'text-cyan-400 fui-glow-cyan'"
                                >
                                    LYD {{ plan.price_monthly.toFixed(2) }}
                                </span>
                                <span class="text-xs uppercase tracking-wider text-app-muted">{{ t('pricing.per_month') }}</span>
                            </div>
                            <p v-if="plan.price_yearly > 0" class="mt-1 font-mono text-sm tabular-nums text-cyan-400/80">
                                LYD {{ plan.price_yearly.toFixed(2) }} {{ t('pricing.billed_yearly') }}
                            </p>
                            <ul class="mt-5 space-y-3">
                                <li v-for="(feat, i) in plan.features" :key="i" class="flex items-center gap-2.5 text-sm text-app-muted">
                                    <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-cyan-500/30 bg-cyan-500/5 text-cyan-400">✓</span>
                                    {{ feat }}
                                </li>
                            </ul>
                            <div class="mt-6">
                                <Link
                                    v-if="plan.slug === 'free'"
                                    :href="$page.props.auth?.user ? route('connections.index') : route('register')"
                                    class="db-btn-ghost block w-full py-2.5 text-center transition-colors hover:border-cyan-500/30 hover:text-cyan-400"
                                >
                                    {{ $page.props.auth?.user ? t('pricing.current_plan') : t('pricing.choose_plan') }}
                                </Link>
                                <Link
                                    v-else
                                    :href="$page.props.auth?.user ? route('subscription.index') : route('register')"
                                    class="landing-btn-glow flex items-center justify-center gap-2 rounded-xl border border-cyan-500/50 bg-cyan-500/15 py-3 text-center text-sm font-semibold text-cyan-400 transition hover:border-cyan-500/60 hover:bg-cyan-500/25 group-hover:shadow-glow-cyan-sm"
                                >
                                    {{ t('pricing.choose_plan') }}
                                    <span class="text-cyan-400/70 transition group-hover:text-cyan-400">→</span>
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

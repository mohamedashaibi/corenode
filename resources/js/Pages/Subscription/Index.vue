<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import SecondaryButton from '@/Components/SecondaryButton.vue';
import { Head, Link, router, useForm } from '@inertiajs/vue3';
import { ref } from 'vue';
import { useTranslations } from '@/composables/useTranslations';

const props = defineProps({
    currentSubscription: Object,
    currentPlan: Object,
    plans: Array,
});

const t = useTranslations();
const selectedPlanId = ref(null);
const billingCycle = ref('monthly');

const subscribeForm = useForm({
    plan_id: null,
    billing_cycle: 'monthly',
});

function selectPlan(plan) {
    if (plan.slug === 'free') return;
    selectedPlanId.value = plan.id;
    subscribeForm.plan_id = plan.id;
    subscribeForm.billing_cycle = billingCycle.value;
}

function submitSubscribe() {
    if (!subscribeForm.plan_id) return;
    subscribeForm.billing_cycle = billingCycle.value;
    subscribeForm.post(route('subscription.subscribe'), { preserveScroll: true });
}

function cancelSubscription() {
    if (!confirm('Cancel your subscription?')) return;
    router.post(route('subscription.cancel'));
}
</script>

<template>
    <Head :title="t('subscription.title')" />

    <AuthenticatedLayout>
        <template #header>
            <div>
                <h2 class="et-section-title font-display text-2xl font-bold tracking-tight text-app-text">
                    {{ t('subscription.title') }}
                </h2>
                <p class="mt-1 text-sm text-app-muted">{{ t('subscription.subtitle') }}</p>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-4xl sm:px-6 lg:px-8">
                <Transition
                    enter-active-class="transition duration-300 ease-out"
                    enter-from-class="opacity-0 translate-y-2"
                    enter-to-class="opacity-100 translate-y-0"
                >
                    <div v-if="$page.props.flash?.success" class="mb-6 flex items-center gap-3 rounded-xl border border-app-success/30 bg-app-success/10 px-5 py-4 text-app-success">
                        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-app-success/30 bg-app-success/20 text-lg">✓</span>
                        {{ $page.props.flash.success }}
                    </div>
                    <div v-else-if="$page.props.flash?.error" class="mb-6 flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-red-400">
                        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500/20">✕</span>
                        {{ $page.props.flash.error }}
                    </div>
                </Transition>

                <div class="fui-card overflow-hidden rounded-2xl p-6">
                    <div class="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h3 class="font-display text-lg font-semibold text-app-text">{{ t('subscription.current_plan') }}</h3>
                            <p class="mt-2 text-app-muted">
                                <span v-if="currentPlan" class="font-medium text-cyan-400">{{ currentPlan.name }}</span>
                                <span v-else>{{ t('subscription.no_active') }}</span>
                                <span v-if="currentPlan"> · {{ currentPlan.max_connections }} connections, {{ currentPlan.max_saved_queries }} saved queries</span>
                            </p>
                        </div>
                        <span v-if="currentSubscription?.status === 'active'" class="fui-pill-pulse inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                            <span class="h-2 w-2 rounded-full bg-cyan-400" />
                            Active
                        </span>
                    </div>
                    <div v-if="currentSubscription?.status === 'active'" class="mt-4">
                        <SecondaryButton @click="cancelSubscription">{{ t('subscription.cancel') }}</SecondaryButton>
                    </div>
                </div>

                <div class="mt-10">
                    <h3 class="et-section-title font-display text-lg font-semibold text-app-text">{{ t('subscription.upgrade_or_change') }}</h3>
                    <p class="mt-2 text-sm text-app-muted">
                        {{ t('subscription.pay_from_wallet') }}
                        <Link :href="route('wallet.index')" class="font-medium text-cyan-400 transition hover:text-cyan-300 hover:underline">
                            {{ t('wallet.redeem_voucher') }}
                        </Link>
                    </p>

                    <div class="mt-4 flex gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                        <button
                            type="button"
                            class="flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition"
                            :class="billingCycle === 'monthly' ? 'border border-cyan-500/40 bg-cyan-500/20 text-cyan-400 shadow-glow-cyan-sm' : 'text-app-muted hover:bg-white/5 hover:text-app-text'"
                            @click="billingCycle = 'monthly'"
                        >
                            {{ t('subscription.billing_monthly') }}
                        </button>
                        <button
                            type="button"
                            class="flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition"
                            :class="billingCycle === 'yearly' ? 'border border-cyan-500/40 bg-cyan-500/20 text-cyan-400 shadow-glow-cyan-sm' : 'text-app-muted hover:bg-white/5 hover:text-app-text'"
                            @click="billingCycle = 'yearly'"
                        >
                            {{ t('subscription.billing_yearly') }}
                        </button>
                    </div>

                    <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        <div
                            v-for="plan in plans.filter((p) => p.slug !== 'free')"
                            :key="plan.id"
                            class="fui-card group overflow-hidden rounded-2xl p-5 transition-all duration-300 hover:-translate-y-0.5"
                            :class="[
                                selectedPlanId === plan.id
                                    ? 'border-cyan-500 ring-1 ring-cyan-500/40 shadow-glow-cyan-sm'
                                    : 'border-white/10 hover:border-cyan-500/40'
                            ]"
                        >
                            <h4 class="font-display font-bold text-app-text">{{ plan.name }}</h4>
                            <p class="mt-1 text-sm text-app-muted">{{ plan.description }}</p>
                            <div class="mt-4 flex items-baseline gap-2">
                                <span class="font-mono text-2xl font-bold tabular-nums text-cyan-400 fui-glow-cyan">
                                    LYD {{ (billingCycle === 'yearly' ? plan.price_yearly : plan.price_monthly).toFixed(2) }}
                                </span>
                                <span class="text-xs uppercase tracking-wider text-app-muted">{{ billingCycle === 'yearly' ? t('pricing.per_year') : t('pricing.per_month') }}</span>
                            </div>
                            <ul v-if="plan.features?.length" class="mt-4 space-y-2">
                                <li v-for="(feat, i) in plan.features.slice(0, 3)" :key="i" class="flex items-center gap-2 text-sm text-app-muted">
                                    <span class="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-cyan-500/20 bg-cyan-500/5 text-cyan-400 text-xs">✓</span>
                                    {{ feat }}
                                </li>
                            </ul>
                            <PrimaryButton class="mt-5 w-full justify-center" :disabled="subscribeForm.processing" @click="selectPlan(plan); submitSubscribe()">
                                {{ t('subscription.subscribe') }}
                            </PrimaryButton>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

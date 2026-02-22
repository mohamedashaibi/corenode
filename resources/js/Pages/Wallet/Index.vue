<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import TextInput from '@/Components/TextInput.vue';
import InputLabel from '@/Components/InputLabel.vue';
import { Head, useForm, usePage } from '@inertiajs/vue3';
import { computed } from 'vue';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    balance_cents: Number,
    balance: Number,
    currency: String,
    transactions: Array,
});

const t = useTranslations();
const redeemForm = useForm({ code: '' });
const page = usePage();
const voucherError = computed(() => {
    const err = page.props.errors?.code ?? redeemForm.errors?.code;
    return Array.isArray(err) ? err[0] : err;
});
</script>

<template>
    <Head :title="t('wallet.title')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 class="font-display text-2xl font-bold tracking-tight text-app-text">
                        {{ t('wallet.title') }}
                    </h2>
                    <p class="mt-0.5 text-sm text-app-muted">{{ t('wallet.subtitle') }}</p>
                </div>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-4xl sm:px-6 lg:px-8">
                <Transition
                    enter-active-class="transition duration-300 ease-out"
                    enter-from-class="opacity-0 translate-y-2"
                    enter-to-class="opacity-100 translate-y-0"
                >
                    <div v-if="$page.props.flash?.success || $page.props.flash?.error" class="mb-6 space-y-4">
                        <div v-if="$page.props.flash?.success" class="flex items-center gap-3 rounded-xl border border-app-success/30 bg-app-success/10 px-5 py-4 text-app-success">
                            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-app-success/20 text-lg">✓</span>
                            {{ $page.props.flash.success }}
                        </div>
                        <div v-if="$page.props.flash?.error" class="flex items-center gap-3 rounded-xl border border-app-danger/30 bg-app-danger/10 px-5 py-4 text-app-danger">
                            {{ $page.props.flash.error }}
                        </div>
                    </div>
                </Transition>

                <div class="fui-card overflow-hidden rounded-2xl p-6">
                    <h3 class="text-xs font-medium uppercase tracking-wider text-app-muted">{{ t('wallet.balance') }}</h3>
                    <p class="mt-2 font-mono text-3xl font-bold tabular-nums text-cyan-400 fui-glow-cyan">LYD {{ balance.toFixed(2) }}</p>

                    <form class="mt-6 flex flex-wrap items-end gap-3" @submit.prevent="redeemForm.post(route('wallet.redeem-voucher'), { onSuccess: () => redeemForm.reset('code') })">
                        <InputLabel for="voucher_code" class="sr-only">{{ t('wallet.redeem_voucher') }}</InputLabel>
                        <TextInput
                            id="voucher_code"
                            v-model="redeemForm.code"
                            type="text"
                            class="w-48"
                            :placeholder="t('wallet.voucher_placeholder')"
                        />
                        <PrimaryButton type="submit" :disabled="redeemForm.processing">{{ redeemForm.processing ? '…' : t('wallet.redeem_voucher') }}</PrimaryButton>
                        <p v-if="voucherError" class="w-full text-sm font-medium text-app-danger">{{ t(voucherError) }}</p>
                    </form>
                </div>

                <div class="mt-8">
                    <h3 class="text-lg font-semibold text-app-text">{{ t('wallet.transactions') }}</h3>
                    <div v-if="!transactions?.length" class="fui-card mt-4 border-2 border-dashed border-cyan-500/20 rounded-2xl p-8 text-center text-app-muted">
                        {{ t('wallet.no_transactions') }}
                    </div>
                    <ul v-else class="fui-card mt-4 divide-y divide-white/5 overflow-hidden rounded-2xl">
                        <li
                            v-for="tx in transactions"
                            :key="tx.id"
                            class="flex items-center justify-between gap-4 px-4 py-3"
                        >
                            <div>
                                <span class="font-medium" :class="tx.type === 'credit' ? 'text-app-success' : 'text-app-danger'">
                                    {{ tx.type === 'credit' ? '+' : '' }}{{ (tx.amount_cents / 100).toFixed(2) }} LYD
                                </span>
                                <span class="ml-2 text-sm text-app-muted">{{ tx.description || tx.type }}</span>
                            </div>
                            <div class="text-sm text-app-muted">{{ new Date(tx.created_at).toLocaleString() }}</div>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import Modal from '@/Components/Modal.vue';
import TextInput from '@/Components/TextInput.vue';
import InputLabel from '@/Components/InputLabel.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { ref } from 'vue';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    vouchers: Object,
    filters: Object,
});

const t = useTranslations();
const showSingleModal = ref(false);
const showBatchModal = ref(false);

const searchForm = useForm({
    q: '',
    status: '',
});

const singleForm = useForm({
    code: '',
    amount: 10,
});

const batchForm = useForm({
    prefix: '',
    count: 10,
    amount: 10,
});

function search() {
    searchForm.get(route('admin.vouchers.index'), { preserveState: true });
}

function submitSingle() {
    singleForm.post(route('admin.vouchers.store'), {
        onSuccess: () => {
            showSingleModal.value = false;
            singleForm.reset();
        },
    });
}

function submitBatch() {
    batchForm.post(route('admin.vouchers.batch'), {
        onSuccess: () => {
            showBatchModal.value = false;
            batchForm.reset();
        },
    });
}
</script>

<template>
    <Head :title="t('admin.vouchers')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 class="et-section-title font-display text-2xl font-bold tracking-tight text-app-text">{{ t('admin.vouchers') }}</h2>
                    <p class="mt-1 text-sm text-app-muted">{{ t('admin.vouchers_subtitle') }}</p>
                </div>
                <div class="flex items-center gap-3">
                    <button type="button" class="rounded-lg border border-cyan-500 px-4 py-2 text-sm font-medium text-cyan-400 hover:bg-cyan-500/20" @click="showSingleModal = true">
                        {{ t('admin.create_voucher') }}
                    </button>
                    <button type="button" class="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-600" @click="showBatchModal = true">
                        {{ t('admin.create_batch') }}
                    </button>
                    <Link :href="route('admin.dashboard')" class="text-sm font-medium text-cyan-400 hover:underline">← {{ t('admin.dashboard') }}</Link>
                </div>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
                <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0" enter-to-class="opacity-100">
                    <div v-if="$page.props.flash?.success" class="mb-6 flex items-center gap-3 rounded-xl border border-app-success/30 bg-app-success/10 px-5 py-4 text-app-success">
                        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-app-success/30 bg-app-success/20">✓</span>
                        {{ $page.props.flash.success }}
                    </div>
                </Transition>
                <form class="mb-6 flex flex-wrap items-center gap-3" @submit.prevent="search">
                    <TextInput v-model="searchForm.q" type="search" class="max-w-xs" :placeholder="t('admin.search_placeholder_code')" />
                    <select v-model="searchForm.status" class="db-input max-w-[200px]">
                        <option value="">{{ t('admin.voucher_status_all') }}</option>
                        <option value="unredeemed">{{ t('admin.voucher_status_unredeemed') }}</option>
                        <option value="redeemed">{{ t('admin.voucher_status_redeemed') }}</option>
                    </select>
                    <button type="submit" class="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-600">{{ t('common.search') }}</button>
                </form>

                <div class="fui-card overflow-hidden rounded-2xl">
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-white/5">
                            <thead class="bg-gradient-to-r from-cyan-500/10 to-transparent">
                                <tr>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Code</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Amount</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Status</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Redeemed by</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Created</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-white/5 bg-app-card">
                                <tr v-for="v in vouchers?.data" :key="v.id" class="hover:bg-app-panel/50">
                                    <td class="px-4 py-3 font-mono font-medium text-app-text">{{ v.code }}</td>
                                    <td class="px-4 py-3">LYD {{ (v.amount || 0).toFixed(2) }}</td>
                                    <td class="px-4 py-3">
                                        <span class="rounded border px-1.5 py-0.5 text-xs font-medium" :class="v.redeemed_at ? 'border-white/10 bg-white/5 text-app-muted' : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400'">
                                            {{ v.redeemed_at ? t('admin.voucher_status_redeemed') : t('admin.voucher_status_unredeemed') }}
                                        </span>
                                    </td>
                                    <td class="px-4 py-3 text-sm text-app-muted">{{ v.redeemed_by?.email ?? '—' }}</td>
                                    <td class="px-4 py-3 text-sm text-app-muted">{{ v.created_at ? new Date(v.created_at).toLocaleDateString() : '—' }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div v-if="vouchers?.links?.length" class="flex flex-wrap justify-center gap-2 border-t border-white/5 bg-gradient-to-r from-cyan-500/5 to-transparent px-4 py-3">
                        <template v-for="(link, i) in vouchers.links" :key="i">
                            <Link
                                v-if="link.url"
                                :href="link.url"
                                class="rounded border px-3 py-1 text-sm"
                                :class="link.active ? 'border-cyan-500 bg-cyan-500/20 text-cyan-400 shadow-glow-cyan-sm' : 'border-white/10 hover:border-cyan-500/30 hover:bg-cyan-500/10'"
                                v-html="link.label"
                            />
                            <span v-else class="rounded border border-white/10 px-3 py-1 text-sm text-app-muted" v-html="link.label" />
                        </template>
                    </div>
                </div>
            </div>
        </div>

        <Modal :show="showSingleModal" max-width="md" @close="showSingleModal = false">
            <form class="p-6" @submit.prevent="submitSingle">
                <h3 class="font-display text-lg font-semibold text-app-text">{{ t('admin.create_voucher') }}</h3>
                <p class="mt-1 text-sm text-app-muted">{{ t('admin.voucher_amount_hint') }}</p>
                <div class="mt-4 space-y-4">
                    <div>
                        <InputLabel for="single_code">{{ t('admin.single_code') }}</InputLabel>
                        <TextInput id="single_code" v-model="singleForm.code" type="text" class="mt-1 w-full" required placeholder="TOPUP10" />
                    </div>
                    <div>
                        <InputLabel for="single_amount">{{ t('admin.voucher_amount') }}</InputLabel>
                        <TextInput id="single_amount" v-model.number="singleForm.amount" type="number" min="0.01" step="0.01" class="mt-1 w-full" required />
                        <p class="mt-0.5 text-xs text-app-muted">LYD</p>
                    </div>
                </div>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost rounded-lg px-4 py-2 text-sm font-medium" @click="showSingleModal = false">
                        {{ t('common.cancel') }}
                    </button>
                    <PrimaryButton type="submit" :disabled="singleForm.processing">{{ singleForm.processing ? '…' : t('admin.create_voucher') }}</PrimaryButton>
                </div>
            </form>
        </Modal>

        <Modal :show="showBatchModal" max-width="md" @close="showBatchModal = false">
            <form class="p-6" @submit.prevent="submitBatch">
                <h3 class="font-display text-lg font-semibold text-app-text">{{ t('admin.create_batch') }} ({{ t('admin.vouchers') }})</h3>
                <p class="mt-1 text-sm text-app-muted">{{ t('admin.batch_prefix_hint') }}</p>
                <div class="mt-4 space-y-4">
                    <div>
                        <InputLabel for="batch_prefix">{{ t('admin.batch_prefix') }}</InputLabel>
                        <TextInput id="batch_prefix" v-model="batchForm.prefix" type="text" class="mt-1 w-full" required placeholder="TOPUP" />
                    </div>
                    <div>
                        <InputLabel for="batch_count">{{ t('admin.batch_count') }}</InputLabel>
                        <TextInput id="batch_count" v-model.number="batchForm.count" type="number" min="1" max="500" class="mt-1 w-full" required />
                    </div>
                    <div>
                        <InputLabel for="batch_amount">{{ t('admin.voucher_amount') }}</InputLabel>
                        <TextInput id="batch_amount" v-model.number="batchForm.amount" type="number" min="0.01" step="0.01" class="mt-1 w-full" required />
                        <p class="mt-0.5 text-xs text-app-muted">LYD (same for all)</p>
                    </div>
                </div>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost rounded-lg px-4 py-2 text-sm font-medium" @click="showBatchModal = false">
                        {{ t('common.cancel') }}
                    </button>
                    <PrimaryButton type="submit" :disabled="batchForm.processing">{{ batchForm.processing ? '…' : t('admin.create_batch') }}</PrimaryButton>
                </div>
            </form>
        </Modal>
    </AuthenticatedLayout>
</template>

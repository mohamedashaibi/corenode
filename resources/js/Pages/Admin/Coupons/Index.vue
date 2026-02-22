<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import Modal from '@/Components/Modal.vue';
import TextInput from '@/Components/TextInput.vue';
import InputLabel from '@/Components/InputLabel.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { ref, computed } from 'vue';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    coupons: Object,
    filters: Object,
});

const t = useTranslations();
const showSingleModal = ref(false);
const showBatchModal = ref(false);

const searchForm = useForm({
    q: '',
});

const singleForm = useForm({
    code: '',
    type: 'percent',
    value: 10,
    min_purchase_cents: '',
    max_redemptions: '',
    valid_until: '',
});

const batchForm = useForm({
    prefix: '',
    count: 10,
    type: 'percent',
    value: 10,
    min_purchase_cents: '',
    max_redemptions: '',
    valid_until: '',
});

const valueLabel = computed(() =>
    batchForm.type === 'percent' ? t('admin.batch_value_percent_hint') : t('admin.batch_value_fixed_hint')
);
const singleValueLabel = computed(() =>
    singleForm.type === 'percent' ? t('admin.batch_value_percent_hint') : t('admin.batch_value_fixed_hint')
);

function search() {
    searchForm.get(route('admin.coupons.index'), { preserveState: true });
}

function submitSingle() {
    const payload = {
        code: singleForm.code,
        type: singleForm.type,
        value: Number(singleForm.value),
        min_purchase_cents: singleForm.min_purchase_cents ? Number(singleForm.min_purchase_cents) : null,
        max_redemptions: singleForm.max_redemptions ? Number(singleForm.max_redemptions) : null,
        valid_until: singleForm.valid_until || null,
    };
    singleForm.transform(() => payload).post(route('admin.coupons.store'), {
        onSuccess: () => {
            showSingleModal.value = false;
            singleForm.reset();
        },
    });
}

function submitBatch() {
    const payload = {
        prefix: batchForm.prefix,
        count: batchForm.count,
        type: batchForm.type,
        value: Number(batchForm.value),
        min_purchase_cents: batchForm.min_purchase_cents ? Number(batchForm.min_purchase_cents) : null,
        max_redemptions: batchForm.max_redemptions ? Number(batchForm.max_redemptions) : null,
        valid_until: batchForm.valid_until || null,
    };
    batchForm.transform(() => payload).post(route('admin.coupons.batch'), {
        onSuccess: () => {
            showBatchModal.value = false;
            batchForm.reset();
        },
    });
}
</script>

<template>
    <Head :title="t('admin.coupons')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 class="et-section-title font-display text-2xl font-bold tracking-tight text-app-text">{{ t('admin.coupons') }}</h2>
                    <p class="mt-1 text-sm text-app-muted">{{ t('admin.coupons_subtitle') }}</p>
                </div>
                <div class="flex items-center gap-3">
                    <button type="button" class="rounded-lg border border-cyan-500 px-4 py-2 text-sm font-medium text-cyan-400 hover:bg-cyan-500/20" @click="showSingleModal = true">
                        {{ t('admin.create_coupon') }}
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
                <Transition
                    enter-active-class="transition duration-200 ease-out"
                    enter-from-class="opacity-0"
                    enter-to-class="opacity-100"
                >
                    <div v-if="$page.props.flash?.success" class="mb-6 flex items-center gap-3 rounded-xl border border-app-success/30 bg-app-success/10 px-5 py-4 text-app-success">
                        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-app-success/30 bg-app-success/20">✓</span>
                        {{ $page.props.flash.success }}
                    </div>
                </Transition>
                <form class="mb-6 flex gap-2" @submit.prevent="search">
                    <TextInput v-model="searchForm.q" type="search" class="max-w-xs" :placeholder="t('admin.search_placeholder_code')" />
                    <button type="submit" class="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-600">{{ t('common.search') }}</button>
                </form>

                <div class="fui-card overflow-hidden rounded-2xl">
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-white/5">
                            <thead class="bg-gradient-to-r from-cyan-500/10 to-transparent">
                                <tr>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Code</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Type</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Value</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Redemptions</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Valid until</th>
                                    <th class="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-cyan-400/90">Active</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-white/5 bg-app-card">
                                <tr v-for="c in coupons?.data" :key="c.id" class="hover:bg-app-panel/50">
                                    <td class="px-4 py-3 font-mono font-medium text-app-text">{{ c.code }}</td>
                                    <td class="px-4 py-3">{{ c.type }}</td>
                                    <td class="px-4 py-3">{{ c.type === 'percent' ? c.value + '%' : 'LYD ' + (c.value / 100).toFixed(2) }}</td>
                                    <td class="px-4 py-3">{{ c.redemptions_count }} / {{ c.max_redemptions ?? '∞' }}</td>
                                    <td class="px-4 py-3 text-sm text-app-muted">{{ c.valid_until ? new Date(c.valid_until).toLocaleDateString() : '—' }}</td>
                                    <td class="px-4 py-3">
                                        <span class="rounded border px-1.5 py-0.5 text-xs font-medium" :class="c.is_active ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400' : 'border-white/10 bg-white/5 text-app-muted'">{{ c.is_active ? 'Yes' : 'No' }}</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div v-if="coupons?.links?.length" class="flex flex-wrap justify-center gap-2 border-t border-white/5 bg-gradient-to-r from-cyan-500/5 to-transparent px-4 py-3">
                        <template v-for="(link, i) in coupons.links" :key="i">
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
                <h3 class="font-display text-lg font-semibold text-app-text">{{ t('admin.create_coupon') }}</h3>
                <div class="mt-4 space-y-4">
                    <div>
                        <InputLabel for="single_code">{{ t('admin.single_code') }}</InputLabel>
                        <TextInput id="single_code" v-model="singleForm.code" type="text" class="mt-1 w-full" required placeholder="WELCOME10" />
                    </div>
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <InputLabel for="single_type">{{ t('admin.batch_type') }}</InputLabel>
                            <select id="single_type" v-model="singleForm.type" class="db-input mt-1 block w-full rounded-lg border border-app-border bg-app-card px-3 py-2 text-app-text">
                                <option value="percent">Percent</option>
                                <option value="fixed">Fixed (LYD)</option>
                            </select>
                        </div>
                        <div>
                            <InputLabel for="single_value">{{ t('admin.batch_value') }}</InputLabel>
                            <TextInput id="single_value" v-model.number="singleForm.value" type="number" :min="1" :step="singleForm.type === 'fixed' ? 0.01 : 1" class="mt-1 w-full" required />
                            <p class="mt-0.5 text-xs text-app-muted">{{ singleValueLabel }}</p>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <InputLabel for="single_max_redemptions">{{ t('admin.batch_max_redemptions') }}</InputLabel>
                            <TextInput id="single_max_redemptions" v-model.number="singleForm.max_redemptions" type="number" min="1" class="mt-1 w-full" placeholder="—" />
                        </div>
                        <div>
                            <InputLabel for="single_valid_until">{{ t('admin.batch_valid_until') }}</InputLabel>
                            <TextInput id="single_valid_until" v-model="singleForm.valid_until" type="date" class="mt-1 w-full" />
                        </div>
                    </div>
                    <div>
                        <InputLabel for="single_min_purchase">{{ t('admin.batch_min_purchase') }}</InputLabel>
                        <TextInput id="single_min_purchase" v-model.number="singleForm.min_purchase_cents" type="number" min="0" class="mt-1 w-full" placeholder="—" />
                    </div>
                </div>
                <div class="mt-6 flex justify-end gap-2">
                    <button type="button" class="db-btn-ghost rounded-lg px-4 py-2 text-sm font-medium" @click="showSingleModal = false">
                        {{ t('common.cancel') }}
                    </button>
                    <PrimaryButton type="submit" :disabled="singleForm.processing">{{ singleForm.processing ? '…' : t('admin.create_coupon') }}</PrimaryButton>
                </div>
            </form>
        </Modal>

        <Modal :show="showBatchModal" max-width="md" @close="showBatchModal = false">
            <form class="p-6" @submit.prevent="submitBatch">
                <h3 class="font-display text-lg font-semibold text-app-text">{{ t('admin.create_batch') }}</h3>
                <p class="mt-1 text-sm text-app-muted">{{ t('admin.batch_prefix_hint') }}</p>
                <div class="mt-4 space-y-4">
                    <div>
                        <InputLabel for="batch_prefix">{{ t('admin.batch_prefix') }}</InputLabel>
                        <TextInput id="batch_prefix" v-model="batchForm.prefix" type="text" class="mt-1 w-full" required placeholder="PROMO" />
                    </div>
                    <div>
                        <InputLabel for="batch_count">{{ t('admin.batch_count') }}</InputLabel>
                        <TextInput id="batch_count" v-model.number="batchForm.count" type="number" min="1" max="500" class="mt-1 w-full" required />
                    </div>
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <InputLabel for="batch_type">{{ t('admin.batch_type') }}</InputLabel>
                            <select id="batch_type" v-model="batchForm.type" class="db-input mt-1 block w-full rounded-lg border border-app-border bg-app-card px-3 py-2 text-app-text">
                                <option value="percent">Percent</option>
                                <option value="fixed">Fixed (LYD)</option>
                            </select>
                        </div>
                        <div>
                            <InputLabel for="batch_value">{{ t('admin.batch_value') }}</InputLabel>
                            <TextInput id="batch_value" v-model.number="batchForm.value" type="number" :min="batchForm.type === 'percent' ? 1 : 1" :step="batchForm.type === 'fixed' ? 0.01 : 1" class="mt-1 w-full" required />
                            <p class="mt-0.5 text-xs text-app-muted">{{ valueLabel }}</p>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <InputLabel for="batch_max_redemptions">{{ t('admin.batch_max_redemptions') }}</InputLabel>
                            <TextInput id="batch_max_redemptions" v-model.number="batchForm.max_redemptions" type="number" min="1" class="mt-1 w-full" placeholder="1" />
                        </div>
                        <div>
                            <InputLabel for="batch_valid_until">{{ t('admin.batch_valid_until') }}</InputLabel>
                            <TextInput id="batch_valid_until" v-model="batchForm.valid_until" type="date" class="mt-1 w-full" />
                        </div>
                    </div>
                    <div>
                        <InputLabel for="batch_min_purchase">{{ t('admin.batch_min_purchase') }}</InputLabel>
                        <TextInput id="batch_min_purchase" v-model.number="batchForm.min_purchase_cents" type="number" min="0" class="mt-1 w-full" placeholder="Optional" />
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

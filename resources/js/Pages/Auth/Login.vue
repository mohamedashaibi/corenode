<script setup>
import Checkbox from '@/Components/Checkbox.vue';
import GuestLayout from '@/Layouts/GuestLayout.vue';
import InputError from '@/Components/InputError.vue';
import InputLabel from '@/Components/InputLabel.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import TextInput from '@/Components/TextInput.vue';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';

defineProps({
    canResetPassword: {
        type: Boolean,
    },
    status: {
        type: String,
    },
});

const form = useForm({
    email: '',
    password: '',
    remember: false,
});

const submit = () => {
    form.post(route('login'), {
        onFinish: () => form.reset('password'),
    });
};
const t = useTranslations();
</script>

<template>
    <GuestLayout>
        <Head :title="t('auth.login')" />

        <div class="text-center mb-8">
            <h1 class="font-display text-2xl font-bold text-slate-100 tracking-tight">
                {{ t('auth.login') }}
            </h1>
            <p class="mt-1 text-sm text-slate-400">
                {{ t('auth.sign_in_subtitle') }}
            </p>
        </div>

        <div v-if="status" class="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
            {{ status }}
        </div>

        <form @submit.prevent="submit" class="space-y-5">
            <div>
                <InputLabel for="email" :value="t('auth.email')" />
                <TextInput
                    id="email"
                    type="email"
                    class="mt-1.5 block w-full"
                    v-model="form.email"
                    required
                    autofocus
                    autocomplete="username"
                    placeholder="you@example.com"
                />
                <InputError class="mt-1.5" :message="form.errors.email" />
            </div>

            <div>
                <InputLabel for="password" :value="t('auth.password')" />
                <TextInput
                    id="password"
                    type="password"
                    class="mt-1.5 block w-full"
                    v-model="form.password"
                    required
                    autocomplete="current-password"
                />
                <InputError class="mt-1.5" :message="form.errors.password" />
            </div>

            <div class="flex items-center justify-between">
                <label class="flex items-center gap-2 cursor-pointer">
                    <Checkbox name="remember" v-model:checked="form.remember" />
                    <span class="text-sm text-slate-400">{{ t('auth.remember') }}</span>
                </label>
                <Link
                    v-if="canResetPassword"
                    :href="route('password.request')"
                    class="text-sm font-medium text-cyan-400 hover:text-cyan-300 hover:underline"
                >
                    {{ t('auth.forgot') }}
                </Link>
            </div>

            <PrimaryButton
                type="submit"
                class="w-full justify-center mt-2"
                :class="{ 'opacity-25': form.processing }"
                :disabled="form.processing"
            >
                {{ form.processing ? '…' : t('auth.login') }}
            </PrimaryButton>
        </form>

        <p class="mt-6 text-center text-sm text-slate-400">
            {{ t('auth.no_account') }}
            <Link :href="route('register')" class="font-medium text-cyan-400 hover:text-cyan-300 hover:underline">
                {{ t('auth.register') }}
            </Link>
        </p>
    </GuestLayout>
</template>

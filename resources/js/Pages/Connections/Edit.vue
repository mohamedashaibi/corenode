<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import InputError from '@/Components/InputError.vue';
import InputLabel from '@/Components/InputLabel.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import TextInput from '@/Components/TextInput.vue';
import { watch } from 'vue';
import { Head, Link, useForm } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';

const props = defineProps({
    connection: Object,
    drivers: Object,
});

const defaultPorts = { mysql: 3306, mariadb: 3306, pgsql: 5432, sqlsrv: 1433, mongodb: 27017 };

const form = useForm({
    name: props.connection.name,
    driver: props.connection.driver,
    host: props.connection.host ?? '127.0.0.1',
    port: props.connection.port ?? (defaultPorts[props.connection.driver] ?? 3306),
    database: props.connection.database ?? '',
    username: props.connection.username ?? '',
    password: props.connection.password ?? '',
    options: props.connection.options ?? {},
});

watch(() => form.driver, (driver) => {
    if (defaultPorts[driver] != null) form.port = defaultPorts[driver];
});
const t = useTranslations();
</script>

<template>
    <Head :title="`Edit ${connection.name}`" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex items-center gap-4">
                <Link :href="route('connections.index')" class="db-btn-ghost inline-flex items-center gap-1.5">← {{ t('connections.back') }}</Link>
                <h2 class="text-2xl font-bold tracking-tight text-app-text">{{ t('connections.edit_title') }}</h2>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-2xl sm:px-6 lg:px-8">
                <form @submit.prevent="form.put(route('connections.update', connection.id))" class="fui-card space-y-6 rounded-2xl p-8">
                    <div>
                        <InputLabel for="name" :value="t('connections.name')" />
                        <TextInput id="name" v-model="form.name" type="text" class="mt-1 block w-full" required />
                        <InputError class="mt-1" :message="form.errors.name" />
                    </div>
                    <div>
                        <InputLabel for="driver" :value="t('connections.driver')" />
                        <select id="driver" v-model="form.driver" class="db-input mt-2 block w-full">
                            <option v-for="(label, key) in drivers" :key="key" :value="key">{{ label }}</option>
                        </select>
                    </div>
                    <template v-if="form.driver !== 'sqlite'">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <InputLabel for="host" :value="t('connections.host')" />
                                <TextInput id="host" v-model="form.host" type="text" class="mt-1 block w-full" />
                            </div>
                            <div>
                                <InputLabel for="port" :value="t('connections.port')" />
                                <TextInput id="port" v-model.number="form.port" type="number" class="mt-1 block w-full" />
                            </div>
                        </div>
                        <div>
                            <InputLabel for="database" :value="t('connections.database')" />
                            <TextInput id="database" v-model="form.database" type="text" class="mt-1 block w-full" />
                        </div>
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <InputLabel for="username" :value="t('connections.username')" />
                                <TextInput id="username" v-model="form.username" type="text" class="mt-1 block w-full" />
                            </div>
                            <div>
                                <InputLabel for="password" :value="t('connections.password_keep')" />
                                <TextInput id="password" v-model="form.password" type="password" class="mt-1 block w-full" autocomplete="new-password" />
                            </div>
                        </div>
                    </template>
                    <template v-else>
                        <div>
                            <InputLabel for="database" :value="t('connections.database_path')" />
                            <TextInput id="database" v-model="form.database" type="text" class="mt-1 block w-full" />
                        </div>
                    </template>
                    <div class="flex gap-3 pt-4">
                        <PrimaryButton :disabled="form.processing">{{ t('connections.update') }}</PrimaryButton>
                        <Link :href="route('connections.index')" class="db-btn-ghost inline-flex items-center">{{ t('connections.cancel') }}</Link>
                    </div>
                </form>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

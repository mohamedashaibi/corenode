<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import InputError from '@/Components/InputError.vue';
import InputLabel from '@/Components/InputLabel.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import TextInput from '@/Components/TextInput.vue';
import { ref, watch } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';
import { useLocalConnections } from '@/composables/useLocalConnections';

defineProps({
    drivers: Object,
});
const t = useTranslations();
const { add } = useLocalConnections();

const defaultPorts = { mysql: 3306, mariadb: 3306, pgsql: 5432, sqlsrv: 1433, mongodb: 27017 };

const form = ref({
    name: '',
    driver: 'mysql',
    host: '127.0.0.1',
    port: 3306,
    database: '',
    username: '',
    password: '',
    options: {},
});
const errors = ref({});
const processing = ref(false);

watch(() => form.value.driver, (driver) => {
    if (defaultPorts[driver] != null) form.value.port = defaultPorts[driver];
});

function submit() {
    errors.value = {};
    if (!form.value.name?.trim()) {
        errors.value.name = 'Name is required.';
        return;
    }
    processing.value = true;
    try {
        add(form.value);
        router.visit(route('connections.index'));
    } catch (e) {
        errors.value.form = e.message;
    } finally {
        processing.value = false;
    }
}
</script>

<template>
    <Head :title="t('connections.create_title')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex items-center gap-4">
                <Link :href="route('connections.index')" class="db-btn-ghost inline-flex items-center gap-1.5">← {{ t('connections.back') }}</Link>
                <h2 class="text-2xl font-bold tracking-tight text-app-text">{{ t('connections.create_title') }}</h2>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-2xl sm:px-6 lg:px-8">
                <form @submit.prevent="submit" class="fui-card space-y-6 rounded-2xl p-8">
                    <div>
                        <InputLabel for="name" :value="t('connections.name')" />
                        <TextInput id="name" v-model="form.name" type="text" class="mt-2 block w-full" required />
                        <InputError class="mt-1" :message="errors.name" />
                    </div>
                    <div>
                        <InputLabel for="driver" :value="t('connections.driver')" />
                        <select id="driver" v-model="form.driver" class="db-input mt-2 block w-full">
                            <option v-for="(label, key) in drivers" :key="key" :value="key">{{ label }}</option>
                        </select>
                        <InputError class="mt-1" :message="errors.driver" />
                    </div>
                    <template v-if="form.driver !== 'sqlite'">
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <InputLabel for="host" :value="t('connections.host')" />
                                <TextInput id="host" v-model="form.host" type="text" class="mt-1 block w-full" />
                                <InputError class="mt-1" :message="errors.host" />
                            </div>
                            <div>
                                <InputLabel for="port" :value="t('connections.port')" />
                                <TextInput id="port" v-model.number="form.port" type="number" class="mt-1 block w-full" />
                                <InputError class="mt-1" :message="errors.port" />
                            </div>
                        </div>
                        <div>
                            <InputLabel for="database" :value="t('connections.database')" />
                            <TextInput id="database" v-model="form.database" type="text" class="mt-1 block w-full" />
                                <InputError class="mt-1" :message="errors.database" />
                        </div>
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <InputLabel for="username" :value="t('connections.username')" />
                                <TextInput id="username" v-model="form.username" type="text" class="mt-1 block w-full" />
                                <InputError class="mt-1" :message="errors.username" />
                            </div>
                            <div>
                                <InputLabel for="password" :value="t('connections.password')" />
                                <TextInput id="password" v-model="form.password" type="password" class="mt-1 block w-full" autocomplete="new-password" />
                                <InputError class="mt-1" :message="errors.password" />
                            </div>
                        </div>
                    </template>
                    <template v-else>
                        <div>
                            <InputLabel for="database" :value="t('connections.database_path')" />
                            <TextInput id="database" v-model="form.database" type="text" class="mt-1 block w-full" placeholder="/path/to/database.sqlite" />
                            <InputError class="mt-1" :message="errors.database" />
                        </div>
                    </template>
                    <div class="flex gap-3 pt-4">
                        <PrimaryButton :disabled="processing">{{ t('connections.create') }}</PrimaryButton>
                        <Link :href="route('connections.index')" class="db-btn-ghost inline-flex items-center">{{ t('connections.cancel') }}</Link>
                    </div>
                </form>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

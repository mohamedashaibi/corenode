<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import InputError from '@/Components/InputError.vue';
import InputLabel from '@/Components/InputLabel.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import TextInput from '@/Components/TextInput.vue';
import { onMounted, ref, watch } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { useTranslations } from '@/composables/useTranslations';
import { useLocalConnections } from '@/composables/useLocalConnections';

const t = useTranslations();
const { update } = useLocalConnections();

const drivers = { mysql: 'MySQL', pgsql: 'PostgreSQL', sqlite: 'SQLite', sqlsrv: 'SQL Server', mongodb: 'MongoDB' };
const defaultPorts = { mysql: 3306, mariadb: 3306, pgsql: 5432, sqlsrv: 1433, mongodb: 27017 };

const connection = ref(null);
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

onMounted(() => {
    try {
        const raw = sessionStorage.getItem('db_connection_edit');
        if (raw) {
            const c = JSON.parse(raw);
            connection.value = c;
            form.value = {
                name: c.name ?? '',
                driver: c.driver ?? 'mysql',
                host: c.host ?? '127.0.0.1',
                port: c.port ?? defaultPorts[c.driver] ?? 3306,
                database: c.database ?? '',
                username: c.username ?? '',
                password: c.password ?? '',
                options: c.options ?? {},
            };
        } else {
            router.visit(route('connections.index'));
        }
    } catch {
        router.visit(route('connections.index'));
    }
});

watch(() => form.value.driver, (driver) => {
    if (defaultPorts[driver] != null) form.value.port = defaultPorts[driver];
});

function submit() {
    if (!connection.value?.id) return;
    processing.value = true;
    errors.value = {};
    try {
        update(connection.value.id, {
            name: form.value.name,
            driver: form.value.driver,
            host: form.value.host,
            port: form.value.port,
            database: form.value.database,
            username: form.value.username,
            password: form.value.password,
            options: form.value.options,
        });
        sessionStorage.removeItem('db_connection_edit');
        router.visit(route('connections.index'), { preserveState: false });
    } catch (e) {
        errors.value = { form: e.message };
    } finally {
        processing.value = false;
    }
}
</script>

<template>
    <Head :title="t('connections.edit_title')" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex items-center gap-4">
                <Link :href="route('connections.index')" class="db-btn-ghost inline-flex items-center gap-1.5">← {{ t('connections.back') }}</Link>
                <h2 class="text-2xl font-bold tracking-tight text-app-text">{{ t('connections.edit_title') }}</h2>
            </div>
        </template>

        <div class="py-8">
            <div class="mx-auto max-w-2xl sm:px-6 lg:px-8">
                <form v-if="connection" @submit.prevent="submit" class="fui-card space-y-6 rounded-2xl p-8">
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
                        <PrimaryButton :disabled="processing">{{ t('connections.update') }}</PrimaryButton>
                        <Link :href="route('connections.index')" class="db-btn-ghost inline-flex">{{ t('connections.cancel') }}</Link>
                    </div>
                </form>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

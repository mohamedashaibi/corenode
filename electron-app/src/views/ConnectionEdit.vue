<template>
  <div class="min-h-screen">
    <header class="border-b border-app-border bg-app-card/95 px-6 py-4">
      <div class="flex items-center gap-4">
        <router-link to="/" class="db-btn-ghost">← Back</router-link>
        <h1 class="text-2xl font-bold text-app-text">Edit connection</h1>
      </div>
    </header>

    <main v-if="connection" class="mx-auto max-w-2xl px-6 py-10">
      <form class="db-card space-y-6 p-8" @submit.prevent="submit">
        <div>
          <label class="block text-sm font-medium text-app-text">Name</label>
          <input v-model="form.name" type="text" class="db-input mt-2" required />
        </div>
        <div>
          <label class="block text-sm font-medium text-app-text">Driver</label>
          <select v-model="form.driver" class="db-input mt-2">
            <option value="mysql">MySQL</option>
            <option value="pgsql">PostgreSQL</option>
            <option value="sqlite">SQLite</option>
            <option value="sqlsrv">SQL Server</option>
          </select>
        </div>
        <template v-if="form.driver !== 'sqlite'">
          <div class="grid grid-cols-2 gap-4">
            <div><label class="block text-sm font-medium text-app-text">Host</label><input v-model="form.host" type="text" class="db-input mt-2" /></div>
            <div><label class="block text-sm font-medium text-app-text">Port</label><input v-model.number="form.port" type="number" class="db-input mt-2" /></div>
          </div>
          <div><label class="block text-sm font-medium text-app-text">Database</label><input v-model="form.database" type="text" class="db-input mt-2" /></div>
          <div class="grid grid-cols-2 gap-4">
            <div><label class="block text-sm font-medium text-app-text">Username</label><input v-model="form.username" type="text" class="db-input mt-2" /></div>
            <div><label class="block text-sm font-medium text-app-text">Password</label><input v-model="form.password" type="password" class="db-input mt-2" placeholder="Leave blank to keep" /></div>
          </div>
        </template>
        <template v-else>
          <div><label class="block text-sm font-medium text-app-text">Database path</label><input v-model="form.database" type="text" class="db-input mt-2" /></div>
        </template>
        <p v-if="error" class="text-sm text-app-danger">{{ error }}</p>
        <div class="flex gap-3">
          <button type="submit" class="rounded-xl bg-app-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-app-accent/90" :disabled="saving">Update</button>
          <router-link to="/" class="db-btn-ghost inline-flex">Cancel</router-link>
        </div>
      </form>
    </main>
    <main v-else class="px-6 py-10 text-app-muted">Loading…</main>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '@/api';

const router = useRouter();
const route = useRoute();
const connection = ref(null);
const form = ref({ name: '', driver: 'mysql', host: '127.0.0.1', port: 3306, database: '', username: '', password: '' });
const defaultPorts = { mysql: 3306, pgsql: 5432, sqlsrv: 1433 };
watch(() => form.value.driver, (d) => { if (defaultPorts[d] != null) form.value.port = defaultPorts[d]; });
const saving = ref(false);
const error = ref('');

onMounted(async () => {
  const list = (await api.connections.list()) || [];
  const c = list.find((x) => x.id === route.params.id);
  if (!c) { router.replace('/'); return; }
  connection.value = c;
  form.value = {
    name: c.name,
    driver: c.driver || 'mysql',
    host: c.host ?? '127.0.0.1',
    port: c.port ?? 3306,
    database: c.database ?? '',
    username: c.username ?? '',
    password: '',
  };
});

async function submit() {
  error.value = '';
  saving.value = true;
  try {
    const list = (await api.connections.list()) || [];
    const idx = list.findIndex((x) => x.id === connection.value.id);
    if (idx === -1) throw new Error('Connection not found');
    const prev = list[idx];
    list[idx] = {
      ...prev,
      name: form.value.name,
      driver: form.value.driver,
      host: form.value.driver === 'sqlite' ? null : form.value.host,
      port: form.value.driver === 'sqlite' ? null : form.value.port,
      database: form.value.database,
      username: form.value.driver === 'sqlite' ? '' : form.value.username,
      password: form.value.password !== '' ? form.value.password : prev.password,
      updated_at: new Date().toISOString(),
    };
    await api.connections.save(list);
    router.push({ name: 'connection-show', params: { id: connection.value.id } });
  } catch (e) {
    error.value = e.message || 'Failed to update';
  } finally {
    saving.value = false;
  }
}
</script>

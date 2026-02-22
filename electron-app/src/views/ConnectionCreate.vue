<template>
  <div class="min-h-screen">
    <header class="border-b border-app-border bg-app-card/95 px-6 py-4">
      <div class="flex items-center gap-4">
        <router-link to="/" class="db-btn-ghost">← Back</router-link>
        <h1 class="text-2xl font-bold text-app-text">New connection</h1>
      </div>
    </header>

    <main class="mx-auto max-w-2xl px-6 py-10">
      <form class="db-card space-y-6 p-8" @submit.prevent="submit">
        <div>
          <label class="block text-sm font-medium text-app-text">Name</label>
          <input v-model="form.name" type="text" class="db-input mt-2" required placeholder="My Database" />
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
            <div>
              <label class="block text-sm font-medium text-app-text">Host</label>
              <input v-model="form.host" type="text" class="db-input mt-2" placeholder="127.0.0.1" />
            </div>
            <div>
              <label class="block text-sm font-medium text-app-text">Port</label>
              <input v-model.number="form.port" type="number" class="db-input mt-2" />
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-app-text">Database</label>
            <input v-model="form.database" type="text" class="db-input mt-2" />
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-app-text">Username</label>
              <input v-model="form.username" type="text" class="db-input mt-2" />
            </div>
            <div>
              <label class="block text-sm font-medium text-app-text">Password</label>
              <input v-model="form.password" type="password" class="db-input mt-2" autocomplete="new-password" />
            </div>
          </div>
        </template>
        <template v-else>
          <div>
            <label class="block text-sm font-medium text-app-text">Database path</label>
            <input v-model="form.database" type="text" class="db-input mt-2" placeholder="/path/to/database.sqlite" />
          </div>
        </template>
        <p v-if="error" class="text-sm text-app-danger">{{ error }}</p>
        <div class="flex gap-3">
          <button type="submit" class="rounded-xl bg-app-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-app-accent/90" :disabled="saving">
            {{ saving ? 'Creating…' : 'Create' }}
          </button>
          <router-link to="/" class="db-btn-ghost inline-flex">Cancel</router-link>
        </div>
      </form>
    </main>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '@/api';

const router = useRouter();
const form = ref({
  name: '',
  driver: 'mysql',
  host: '127.0.0.1',
  port: 3306,
  database: '',
  username: '',
  password: '',
});
const defaultPorts = { mysql: 3306, pgsql: 5432, sqlsrv: 1433 };
watch(() => form.value.driver, (d) => { if (defaultPorts[d] != null) form.value.port = defaultPorts[d]; });
const saving = ref(false);
const error = ref('');

async function submit() {
  error.value = '';
  saving.value = true;
  try {
    const list = (await api.connections.list()) || [];
    const id = 'conn-' + Math.random().toString(36).slice(2, 10);
    const entry = {
      id,
      name: form.value.name,
      driver: form.value.driver,
      host: form.value.driver === 'sqlite' ? null : (form.value.host || '127.0.0.1'),
      port: form.value.driver === 'sqlite' ? null : (form.value.port || defaultPorts[form.value.driver]),
      database: form.value.database || '',
      username: form.value.driver === 'sqlite' ? '' : (form.value.username || ''),
      password: form.value.password || '',
      options: {},
      updated_at: new Date().toISOString(),
    };
    await api.connections.save([...list, entry]);
    router.push({ name: 'connection-show', params: { id } });
  } catch (e) {
    error.value = e.message || 'Failed to create';
  } finally {
    saving.value = false;
  }
}
</script>

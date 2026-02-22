<template>
  <div class="min-h-screen">
    <header class="border-b border-app-border bg-app-card/95 px-6 py-4">
      <div class="flex items-center justify-between">
        <h1 class="text-2xl font-bold text-app-text">Database Connections</h1>
        <div class="flex items-center gap-3">
          <button type="button" class="db-btn-ghost" @click="toggleTheme" :aria-label="isDark ? 'Light mode' : 'Dark mode'">
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path v-if="isDark" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              <path v-else stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          </button>
          <router-link to="/create" class="rounded-xl border border-app-accent/40 bg-app-accent/10 px-5 py-2.5 text-sm font-semibold text-app-accent hover:bg-app-accent/20">
            + New connection
          </router-link>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl px-6 py-10">
      <div v-if="!isElectron" class="db-card border-2 border-amber-500/30 bg-amber-500/5 p-8 text-center">
        <p class="text-amber-600 dark:text-amber-400">This app must be run in CoreNode Desktop (Electron).</p>
        <p class="mt-2 text-sm text-app-muted">Run <code class="rounded bg-app-panel px-1.5 py-0.5">npm run dev</code> from the electron-app folder to open the desktop app.</p>
      </div>
      <div v-else-if="connections.length === 0" class="db-card border-2 border-dashed border-app-border p-16 text-center">
        <p class="text-app-muted">No connections yet. Add your first connection to get started.</p>
        <router-link to="/create" class="mt-6 inline-block rounded-xl bg-app-accent/15 px-6 py-3 text-app-accent font-medium hover:bg-app-accent/25">
          Add connection
        </router-link>
      </div>

      <div v-else-if="connections.length > 0">
        <h2 class="mb-4 text-sm font-semibold uppercase tracking-wider text-app-muted">Your connections</h2>
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div
            v-for="conn in connections"
            :key="conn.id"
            class="db-card group overflow-hidden p-6 transition-all hover:border-app-accent/30"
          >
            <button type="button" class="w-full text-left" @click="openConnection(conn)">
              <div class="flex items-start gap-4">
                <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-app-accent/20 bg-app-accent/10 text-2xl font-bold text-app-accent">
                  {{ (conn.driver || '?').charAt(0).toUpperCase() }}
                </div>
                <div class="min-w-0 flex-1">
                  <h3 class="truncate font-bold text-app-text">{{ conn.name }}</h3>
                  <p class="mt-1 truncate text-sm text-app-muted">{{ conn.driver }} · {{ conn.host || '—' }} · {{ conn.database || '—' }}</p>
                </div>
              </div>
            </button>
            <div class="mt-4 flex border-t border-app-border pt-4">
              <button type="button" class="flex-1 text-sm font-medium text-app-accent hover:underline" @click="editConnection(conn)">Edit</button>
              <button type="button" class="flex-1 text-sm font-medium text-app-danger/80 hover:underline" @click="deleteConnection(conn)">Delete</button>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { api, isElectron } from '@/api';

const router = useRouter();
const connections = ref([]);
const isDark = ref(false);

function toggleTheme() {
  isDark.value = !isDark.value;
  document.documentElement.classList.toggle('dark', isDark.value);
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light');
}

async function load() {
  connections.value = (await api.connections.list()) || [];
}

function openConnection(conn) {
  router.push({ name: 'connection-show', params: { id: conn.id } });
}

function editConnection(conn) {
  router.push({ name: 'connection-edit', params: { id: conn.id } });
}

async function deleteConnection(conn) {
  if (!confirm('Delete this connection?')) return;
  const list = connections.value.filter((c) => c.id !== conn.id);
  await api.connections.save(list);
  connections.value = list;
}

onMounted(() => {
  isDark.value = document.documentElement.classList.contains('dark');
  load();
});
</script>

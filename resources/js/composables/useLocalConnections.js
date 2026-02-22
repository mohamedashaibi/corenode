import { ref, computed } from 'vue';

const STORAGE_KEY = 'db_connections';

function loadFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

function saveToStorage(connections) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(connections));
}

const connections = ref(loadFromStorage());

function refresh() {
    connections.value = loadFromStorage();
}

export function useLocalConnections() {
    const list = computed(() => connections.value);

    function add(conn) {
        const id = 'local-' + crypto.randomUUID().slice(0, 8);
        const entry = {
            id,
            name: conn.name,
            driver: conn.driver,
            host: conn.host ?? '127.0.0.1',
            port: conn.port ?? null,
            database: conn.database ?? '',
            username: conn.username ?? '',
            password: conn.password ?? '',
            options: conn.options ?? {},
            updated_at: new Date().toISOString(),
        };
        connections.value = [...connections.value, entry];
        saveToStorage(connections.value);
        return entry;
    }

    function update(id, conn) {
        refresh(); // ensure we have latest from localStorage
        const idx = connections.value.findIndex((c) => c.id === id);
        if (idx === -1) {
            throw new Error('Connection not found. It may have been deleted.');
        }
        const existing = connections.value[idx];
        const entry = {
            ...existing,
            name: conn.name ?? existing.name,
            driver: conn.driver ?? existing.driver,
            host: conn.host ?? existing.host,
            port: conn.port ?? existing.port,
            database: conn.database ?? existing.database,
            username: conn.username ?? existing.username,
            password: conn.password !== undefined ? conn.password : existing.password,
            options: conn.options ?? existing.options,
            updated_at: new Date().toISOString(),
        };
        connections.value = [...connections.value];
        connections.value[idx] = entry;
        saveToStorage(connections.value);
        return entry;
    }

    function remove(id) {
        connections.value = connections.value.filter((c) => c.id !== id);
        saveToStorage(connections.value);
    }

    function get(id) {
        return connections.value.find((c) => c.id === id) ?? null;
    }

    function getFullConfig(id) {
        const c = get(id);
        if (!c) return null;
        return {
            id: c.id,
            name: c.name,
            driver: c.driver,
            host: c.host,
            port: c.port,
            database: c.database,
            username: c.username,
            password: c.password,
            options: c.options,
        };
    }

    return { list, add, update, remove, get, getFullConfig, refresh };
}

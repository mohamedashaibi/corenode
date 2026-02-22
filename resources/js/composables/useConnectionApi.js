import axios from 'axios';

/**
 * Provides API helpers for DB operations. When isLocal=true, uses POST routes with connection in body.
 * Pass refs for reactive connection/isLocal.
 */
export function useConnectionApi(connectionRef, isLocalRef) {
    const connection = () => (typeof connectionRef === 'function' ? connectionRef() : connectionRef?.value ?? connectionRef);
    const isLocal = () => (typeof isLocalRef === 'function' ? isLocalRef() : isLocalRef?.value ?? isLocalRef);

    return {
        test() {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.test'), { connection: c });
            }
            return axios.post(route('connections.test', c.id));
        },
        runQuery(sql) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.query'), { connection: c, query: sql });
            }
            return axios.post(route('connections.query', c.id), { query: sql });
        },
        generateQuery(prompt) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.generate-query'), { connection: c, prompt });
            }
            return axios.post(route('connections.generate-query', c.id), { prompt });
        },
        getSchema() {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.schema'), { connection: c });
            }
            return axios.get(route('connections.schema', c.id));
        },
        getSchemaRelationships() {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.schema-relationships'), { connection: c });
            }
            return axios.get(route('connections.schema.relationships', c.id));
        },
        getTableData(table, params = {}) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.table.data', { table }), { connection: c }, { params });
            }
            return axios.get(route('connections.table.data', { connection: c.id, table }), { params });
        },
        async exportTable(table) {
            const c = connection();
            if (isLocal()) {
                const { data } = await axios.post(route('connections.local.table.export', { table }), { connection: c }, { responseType: 'blob' });
                return data;
            }
            window.location.href = route('connections.table.export', { connection: c.id, table });
            return null;
        },
        insertRow(table, row) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.table.rows.store', { table }), { connection: c, row });
            }
            return axios.post(route('connections.table.rows.store', { connection: c.id, table }), { row });
        },
        updateRow(table, where, row) {
            const c = connection();
            if (isLocal()) {
                return axios.put(route('connections.local.table.rows.update', { table }), { connection: c, where, row });
            }
            return axios.put(route('connections.table.rows.update', { connection: c.id, table }), { where, row });
        },
        deleteRow(table, where) {
            const c = connection();
            if (isLocal()) {
                return axios.delete(route('connections.local.table.rows.destroy', { table }), { data: { connection: c, where } });
            }
            return axios.delete(route('connections.table.rows.destroy', { connection: c.id, table }), { data: { where } });
        },
        truncateTable(table, options = {}) {
            const c = connection();
            const ignoreForeignKeys = !!options.ignore_foreign_keys;
            if (isLocal()) {
                return axios.post(route('connections.local.table.truncate', { table }), { connection: c, ignore_foreign_keys: ignoreForeignKeys });
            }
            return axios.post(route('connections.table.truncate', { connection: c.id, table }), { ignore_foreign_keys: ignoreForeignKeys });
        },
        getTableOptions(table) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.table.options', { table }), { connection: c });
            }
            return axios.get(route('connections.table.options', { connection: c.id, table }));
        },
        getCollations() {
            const c = connection();
            if (isLocal()) {
                const payload = { name: c?.name, driver: c?.driver, host: c?.host, port: c?.port ?? null, database: c?.database ?? '', username: c?.username ?? '', password: c?.password ?? '', options: c?.options ?? {} };
                return axios.post(route('connections.local.collations'), { connection: payload });
            }
            return axios.get(route('connections.collations', c.id));
        },
        getCharsets() {
            const c = connection();
            if (isLocal()) {
                const payload = { name: c?.name, driver: c?.driver, host: c?.host, port: c?.port ?? null, database: c?.database ?? '', username: c?.username ?? '', password: c?.password ?? '', options: c?.options ?? {} };
                return axios.post(route('connections.local.charsets'), { connection: payload });
            }
            return axios.get(route('connections.charsets', c.id));
        },
        getColumnDataTypes() {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.column-data-types'), { connection: c });
            }
            return axios.get(route('connections.column-data-types', c.id));
        },
        dropTable(table) {
            const c = connection();
            if (isLocal()) {
                return axios.delete(route('connections.local.table.destroy', { table }), { data: { connection: c } });
            }
            return axios.delete(route('connections.table.destroy', { connection: c.id, table }));
        },
        alterTableOptions(table, options) {
            const c = connection();
            if (isLocal()) {
                return axios.patch(route('connections.local.table.update', { table }), { connection: c, ...options });
            }
            return axios.patch(route('connections.table.update', { connection: c.id, table }), options);
        },
        getColumns(table) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.table.columns.index', { table }), { connection: c });
            }
            return axios.get(route('connections.table.columns.index', { connection: c.id, table }));
        },
        addColumn(table, column) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.table.columns.store', { table }), { connection: c, ...column });
            }
            return axios.post(route('connections.table.columns.store', { connection: c.id, table }), column);
        },
        alterColumn(table, columnName, options) {
            const c = connection();
            if (isLocal()) {
                return axios.patch(route('connections.local.table.columns.update', { table, column: columnName }), { connection: c, ...options });
            }
            return axios.patch(route('connections.table.columns.update', { connection: c.id, table, column: columnName }), options);
        },
        dropColumn(table, columnName) {
            const c = connection();
            if (isLocal()) {
                return axios.delete(route('connections.local.table.columns.destroy', { table, column: columnName }), { data: { connection: c } });
            }
            return axios.delete(route('connections.table.columns.destroy', { connection: c.id, table, column: columnName }));
        },
        backup(table = null) {
            const c = connection();
            if (isLocal()) {
                const url = route('connections.local.backup') + (table ? '?table=' + encodeURIComponent(table) : '');
                return fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': '*/*', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content },
                    body: JSON.stringify({ connection: c }),
                    credentials: 'same-origin',
                });
            }
            const url = route('connections.backup', { connection: c.id }) + (table ? '?table=' + encodeURIComponent(table) : '');
            return fetch(url, { credentials: 'same-origin' });
        },
        restore(payload) {
            const c = connection();
            if (isLocal()) {
                if (payload instanceof FormData) {
                    payload.append('connection', JSON.stringify(c));
                    return axios.post(route('connections.local.restore'), payload, { headers: { 'Accept': 'application/json' } });
                }
                return axios.post(route('connections.local.restore'), { connection: c, ...payload });
            }
            return axios.post(route('connections.restore', c.id), payload, { headers: { 'Accept': 'application/json' } });
        },
        getDatabaseOptions() {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.database-options'), { connection: c });
            }
            return axios.get(route('connections.database-options', c.id));
        },
        updateDatabaseOptions(options) {
            const c = connection();
            if (isLocal()) {
                return axios.patch(route('connections.local.database-options.update'), { connection: c, ...options });
            }
            return axios.patch(route('connections.database-options.update', c.id), options);
        },
        getDatabaseUsers() {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.database-users'), { connection: c });
            }
            return axios.get(route('connections.database-users', c.id));
        },
        getGrantablePrivileges() {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.grantable-privileges'), { connection: c });
            }
            return axios.get(route('connections.grantable-privileges', c.id));
        },
        createDatabaseUser({ username, host, password, privileges = [] }) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.database-users.store'), { connection: c, username, host, password, privileges });
            }
            return axios.post(route('connections.database-users.store', c.id), { username, host, password, privileges });
        },
        grantDatabaseUser({ username, host, privileges }) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.database-users.grant'), { connection: c, username, host, privileges });
            }
            return axios.post(route('connections.database-users.grant', c.id), { username, host, privileges });
        },
        revokeDatabaseUser({ username, host, privileges }) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.database-users.revoke'), { connection: c, username, host, privileges });
            }
            return axios.post(route('connections.database-users.revoke', c.id), { username, host, privileges });
        },
        dropDatabaseUser({ username, host }) {
            const c = connection();
            if (isLocal()) {
                return axios.post(route('connections.local.database-users.destroy'), { connection: c, username, host });
            }
            return axios.delete(route('connections.database-users.destroy', c.id), { data: { username, host } });
        },
    };
}

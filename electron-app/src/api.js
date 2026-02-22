/**
 * Safe access to Electron IPC API. Use this instead of window.corenode directly.
 * When not running in Electron (e.g. browser), api is a no-op and isElectron is false.
 * All arguments passed to IPC are serialized to plain objects so "object could not be cloned" never occurs.
 */

function getCorenode() {
  if (typeof window === 'undefined') return null;
  try {
    return window.corenode ?? null;
  } catch {
    return null;
  }
}

/** Serialize to a plain object/array for IPC (no Vue Proxy, no circular refs). */
function plainForIPC(val) {
  if (val === undefined || val === null) return val;
  if (typeof val !== 'object') return val;
  try {
    return JSON.parse(JSON.stringify(val));
  } catch {
    return Array.isArray(val) ? [] : {};
  }
}

export const isElectron = !!getCorenode();

const stub = {
  connections: {
    list: () => Promise.resolve([]),
    save: () => Promise.resolve([]),
  },
  db: {
    test: () => Promise.reject(new Error('Not running in Electron')),
    query: () => Promise.reject(new Error('Not running in Electron')),
    schema: () => Promise.reject(new Error('Not running in Electron')),
    schemaRelationships: () => Promise.reject(new Error('Not running in Electron')),
    tableData: () => Promise.reject(new Error('Not running in Electron')),
    exportTable: () => Promise.reject(new Error('Not running in Electron')),
    insertRow: () => Promise.reject(new Error('Not running in Electron')),
    updateRow: () => Promise.reject(new Error('Not running in Electron')),
    deleteRow: () => Promise.reject(new Error('Not running in Electron')),
    generateQuery: () => Promise.reject(new Error('Not running in Electron')),
    backup: () => Promise.reject(new Error('Not running in Electron')),
    restore: () => Promise.reject(new Error('Not running in Electron')),
    tableOptions: () => Promise.resolve({ name: '', engine: null, collation: null, comment: null }),
    alterTableOptions: () => Promise.resolve(),
    columnsDetailed: () => Promise.resolve([]),
    addColumn: () => Promise.reject(new Error('Not running in Electron')),
    alterColumn: () => Promise.reject(new Error('Not running in Electron')),
    dropColumn: () => Promise.reject(new Error('Not running in Electron')),
    collations: () => Promise.resolve([]),
    charsets: () => Promise.resolve([]),
    columnDataTypes: () => Promise.resolve([]),
    databaseOptions: () => Promise.resolve({ charset: '', collation: '', encoding: '' }),
    updateDatabaseOptions: () => Promise.reject(new Error('Not running in Electron')),
    dropTable: () => Promise.reject(new Error('Not running in Electron')),
  },
};

const cn = getCorenode();

/** Prefer cn.db[key] if it's a function, else use stub (avoids "is not a function" with older preloads). */
function dbMethod(name, fn) {
  const impl = cn?.db?.[name];
  return typeof impl === 'function' ? fn(impl) : stub.db[name];
}

/** Use api.connections and api.db; all IPC args are turned into plain data here to avoid clone errors. */
export const api = cn
  ? {
      connections: {
        list: () => cn.connections.list(),
        save: (list) => cn.connections.save(plainForIPC(list)),
      },
      db: {
        test: (config) => dbMethod('test', (impl) => impl(plainForIPC(config))),
        query: (config, sql) => dbMethod('query', (impl) => impl(plainForIPC(config), sql)),
        schema: (config) => dbMethod('schema', (impl) => impl(plainForIPC(config))),
        schemaRelationships: (config) => dbMethod('schemaRelationships', (impl) => impl(plainForIPC(config))),
        tableData: (config, table, opts) => dbMethod('tableData', (impl) => impl(plainForIPC(config), table, plainForIPC(opts))),
        exportTable: (config, table) => dbMethod('exportTable', (impl) => impl(plainForIPC(config), table)),
        insertRow: (config, table, row) => dbMethod('insertRow', (impl) => impl(plainForIPC(config), table, plainForIPC(row))),
        updateRow: (config, table, where, row) => dbMethod('updateRow', (impl) => impl(plainForIPC(config), table, plainForIPC(where), plainForIPC(row))),
        deleteRow: (config, table, where) => dbMethod('deleteRow', (impl) => impl(plainForIPC(config), table, plainForIPC(where))),
        generateQuery: (config, prompt) => dbMethod('generateQuery', (impl) => impl(plainForIPC(config), prompt)),
        backup: (config, table) => dbMethod('backup', (impl) => impl(plainForIPC(config), table)),
        restore: (config, content) => dbMethod('restore', (impl) => impl(plainForIPC(config), content)),
        tableOptions: (config, table) => dbMethod('tableOptions', (impl) => impl(plainForIPC(config), table)),
        alterTableOptions: (config, table, options) => dbMethod('alterTableOptions', (impl) => impl(plainForIPC(config), table, plainForIPC(options))),
        columnsDetailed: (config, table) => dbMethod('columnsDetailed', (impl) => impl(plainForIPC(config), table)),
        addColumn: (config, table, columnDef) => dbMethod('addColumn', (impl) => impl(plainForIPC(config), table, plainForIPC(columnDef))),
        alterColumn: (config, table, columnName, options) => dbMethod('alterColumn', (impl) => impl(plainForIPC(config), table, columnName, plainForIPC(options))),
        dropColumn: (config, table, columnName) => dbMethod('dropColumn', (impl) => impl(plainForIPC(config), table, columnName)),
        collations: (config) => dbMethod('collations', (impl) => impl(plainForIPC(config))),
        charsets: (config) => dbMethod('charsets', (impl) => impl(plainForIPC(config))),
        columnDataTypes: (config) => dbMethod('columnDataTypes', (impl) => impl(plainForIPC(config))),
        databaseOptions: (config) => dbMethod('databaseOptions', (impl) => impl(plainForIPC(config))),
        updateDatabaseOptions: (config, options) => dbMethod('updateDatabaseOptions', (impl) => impl(plainForIPC(config), plainForIPC(options))),
        dropTable: (config, table) => dbMethod('dropTable', (impl) => impl(plainForIPC(config), table)),
      },
    }
  : stub;

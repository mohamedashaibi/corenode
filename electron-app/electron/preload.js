const { contextBridge, ipcRenderer } = require('electron');

// IPC uses structured clone; Vue reactive/Proxy objects can't be cloned. Send plain objects only.
function plain(obj, fallback = null) {
  if (obj == null) return obj;
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch {
    return fallback;
  }
}

contextBridge.exposeInMainWorld('corenode', {
  connections: {
    list: () => ipcRenderer.invoke('connections:list'),
    save: (list) => ipcRenderer.invoke('connections:save', plain(list, [])),
  },
  db: {
    test: (config) => ipcRenderer.invoke('db:test', plain(config, {})),
    query: (config, sql) => ipcRenderer.invoke('db:query', plain(config, {}), sql),
    schema: (config) => ipcRenderer.invoke('db:schema', plain(config, {})),
    schemaRelationships: (config) => ipcRenderer.invoke('db:schema-relationships', plain(config, {})),
    tableData: (config, table, opts) => ipcRenderer.invoke('db:table-data', plain(config, {}), table, plain(opts, {})),
    exportTable: (config, table) => ipcRenderer.invoke('db:export-table', plain(config, {}), table),
    insertRow: (config, table, row) => ipcRenderer.invoke('db:insert-row', plain(config, {}), table, plain(row, {})),
    updateRow: (config, table, where, row) => ipcRenderer.invoke('db:update-row', plain(config, {}), table, plain(where, {}), plain(row, {})),
    deleteRow: (config, table, where) => ipcRenderer.invoke('db:delete-row', plain(config, {}), table, plain(where, {})),
    generateQuery: (config, prompt) => ipcRenderer.invoke('db:generate-query', plain(config, {}), prompt),
    backup: (config, table) => ipcRenderer.invoke('db:backup', plain(config, {}), table),
    restore: (config, content) => ipcRenderer.invoke('db:restore', plain(config, {}), content),
    tableOptions: (config, table) => ipcRenderer.invoke('db:table-options', plain(config, {}), table),
    alterTableOptions: (config, table, options) => ipcRenderer.invoke('db:alter-table-options', plain(config, {}), table, plain(options, {})),
    columnsDetailed: (config, table) => ipcRenderer.invoke('db:columns-detailed', plain(config, {}), table),
    addColumn: (config, table, columnDef) => ipcRenderer.invoke('db:add-column', plain(config, {}), table, plain(columnDef, {})),
    alterColumn: (config, table, columnName, options) => ipcRenderer.invoke('db:alter-column', plain(config, {}), table, columnName, plain(options, {})),
    dropColumn: (config, table, columnName) => ipcRenderer.invoke('db:drop-column', plain(config, {}), table, columnName),
    collations: (config) => ipcRenderer.invoke('db:collations', plain(config, {})),
    charsets: (config) => ipcRenderer.invoke('db:charsets', plain(config, {})),
    columnDataTypes: (config) => ipcRenderer.invoke('db:column-data-types', plain(config, {})),
    databaseOptions: (config) => ipcRenderer.invoke('db:database-options', plain(config, {})),
    updateDatabaseOptions: (config, options) => ipcRenderer.invoke('db:update-database-options', plain(config, {}), plain(options, {})),
    dropTable: (config, table) => ipcRenderer.invoke('db:drop-table', plain(config, {}), table),
  },
});

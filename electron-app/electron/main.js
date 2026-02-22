const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Store = require('electron-store');
const db = require('./db');

const store = new Store({ name: 'corenode' });

// IPC return values must be structured-cloneable. DB drivers can return BigInt, Dates, etc.
function plain(val) {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'boolean' || typeof val === 'number' || typeof val === 'string') return val;
  if (typeof val === 'bigint') return Number(val);
  try {
    return JSON.parse(JSON.stringify(val, (_, v) => (typeof v === 'bigint' ? Number(v) : v)));
  } catch {
    return null;
  }
}

function isDev() {
  return process.env.NODE_ENV === 'development' || !app.isPackaged;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    show: false,
  });

  if (isDev()) {
    win.loadURL('http://localhost:5173');
    // win.webContents.openDevTools(); // Uncomment to debug; avoids Autofill protocol errors in terminal
  } else {
    win.loadFile(path.join(__dirname, '../out/renderer/index.html'));
  }

  win.once('ready-to-show', () => win.show());
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  db.closeAll();
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ——— IPC: connections (electron-store) ———
ipcMain.handle('connections:list', () => plain(store.get('connections', [])));
ipcMain.handle('connections:save', (_, list) => {
  store.set('connections', list);
  return plain(list);
});

// ——— IPC: database operations (return only plain data so IPC clone succeeds) ———
ipcMain.handle('db:test', async (_, config) => plain(await db.test(config)));
ipcMain.handle('db:query', async (_, config, sql) => plain(await db.query(config, sql)));
ipcMain.handle('db:schema', async (_, config) => plain(await db.getSchema(config)));
ipcMain.handle('db:schema-relationships', async (_, config) => plain(await db.getSchemaWithRelationships(config)));
ipcMain.handle('db:table-data', async (_, config, table, opts) => plain(await db.getTableData(config, table, opts)));
ipcMain.handle('db:export-table', async (_, config, table) => {
  const sql = await db.exportTableCsv(config, table);
  return typeof sql === 'string' ? sql : plain(sql);
});
ipcMain.handle('db:insert-row', async (_, config, table, row) => plain(await db.insertRow(config, table, row)));
ipcMain.handle('db:update-row', async (_, config, table, where, row) => plain(await db.updateRow(config, table, where, row)));
ipcMain.handle('db:delete-row', async (_, config, table, where) => plain(await db.deleteRow(config, table, where)));
ipcMain.handle('db:generate-query', async (_, config, prompt) => plain(await db.generateQuery(config, prompt)));
ipcMain.handle('db:backup', async (_, config, table) => {
  const sql = await db.backup(config, table);
  return typeof sql === 'string' ? sql : plain(sql);
});
ipcMain.handle('db:restore', async (_, config, content) => plain(await db.restore(config, content)));
ipcMain.handle('db:table-options', async (_, config, table) => plain(await db.getTableOptions(config, table)));
ipcMain.handle('db:alter-table-options', async (_, config, table, options) => plain(await db.alterTableOptions(config, table, options)));
ipcMain.handle('db:columns-detailed', async (_, config, table) => plain(await db.getColumnsDetailed(config, table)));
ipcMain.handle('db:add-column', async (_, config, table, columnDef) => plain(await db.addColumn(config, table, columnDef)));
ipcMain.handle('db:alter-column', async (_, config, table, columnName, options) => plain(await db.alterColumn(config, table, columnName, options)));
ipcMain.handle('db:drop-column', async (_, config, table, columnName) => plain(await db.dropColumn(config, table, columnName)));
ipcMain.handle('db:collations', async (_, config) => plain(await db.getCollations(config)));
ipcMain.handle('db:charsets', async (_, config) => plain(await db.getCharsets(config)));
ipcMain.handle('db:column-data-types', async (_, config) => plain(db.getColumnDataTypes(config)));
ipcMain.handle('db:database-options', async (_, config) => plain(await db.getDatabaseOptions(config)));
ipcMain.handle('db:update-database-options', async (_, config, options) => plain(await db.updateDatabaseOptions(config, options)));
ipcMain.handle('db:drop-table', async (_, config, table) => plain(await db.dropTable(config, table)));

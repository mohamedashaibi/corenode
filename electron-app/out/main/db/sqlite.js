const Database = require('better-sqlite3');
const path = require('path');

const dbs = {};

function dbPath(config) {
  const db = config.database || '';
  if (path.isAbsolute(db)) return db;
  return path.resolve(db || path.join(process.cwd(), 'database.sqlite'));
}

function getDb(config) {
  const p = dbPath(config);
  if (!dbs[p]) {
    dbs[p] = new Database(p, { readonly: false });
  }
  return dbs[p];
}

function quoteId(name) {
  return '`' + String(name).replace(/`/g, '``') + '`';
}

async function test(config) {
  try {
    const db = getDb(config);
    db.prepare('SELECT 1').get();
    return true;
  } catch {
    return false;
  }
}

async function query(config, sql) {
  const db = getDb(config);
  const trimmed = sql.trim().toUpperCase();
  const isSelect = trimmed.startsWith('SELECT') || trimmed.startsWith('PRAGMA');
  if (isSelect) {
    const rows = db.prepare(sql).all();
    const columns = rows[0] ? Object.keys(rows[0]) : [];
    return { data: rows, columns, affected: rows.length };
  }
  const result = db.prepare(sql).run();
  return { data: [], columns: [], affected: result.changes || 0 };
}

async function getSchema(config) {
  const db = getDb(config);
  const rows = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  const schema = {};
  for (const { name } of rows) {
    const cols = db.prepare(`PRAGMA table_info(\`${name}\`)`).all();
    schema[name] = cols.map((c) => ({
      name: c.name,
      type: c.type || '',
      null: c.notnull === 0,
      key: c.pk ? 'PRI' : '',
      default: c.dflt_value,
    }));
  }
  return schema;
}

async function getSchemaWithRelationships(config) {
  const schema = await getSchema(config);
  const db = getDb(config);
  const tables = {};
  for (const [tableName, columns] of Object.entries(schema)) {
    const pk = columns.filter((c) => c.key === 'PRI').map((c) => c.name);
    const fkRows = db.prepare(`PRAGMA foreign_key_list(\`${tableName}\`)`).all();
    const foreign_keys = fkRows.map((fk) => ({
      column: fk.from,
      referenced_table: fk.table,
      referenced_column: fk.to,
    }));
    tables[tableName] = { columns, primary_key: pk, foreign_keys };
  }
  const relationships = [];
  for (const [tn, t] of Object.entries(tables)) {
    for (const fk of t.foreign_keys || []) {
      relationships.push({
        from_table: tn,
        from_column: fk.column,
        to_table: fk.referenced_table,
        to_column: fk.referenced_column,
      });
    }
  }
  return { tables, relationships };
}

async function getTableData(config, table, opts = {}) {
  const { limit = 100, offset = 0, where = {} } = opts;
  const db = getDb(config);
  let sql = `SELECT * FROM \`${table}\``;
  const params = [];
  if (Object.keys(where).length) {
    const parts = Object.keys(where).map((c) => `\`${c}\` = ?`);
    params.push(...Object.values(where));
    sql += ' WHERE ' + parts.join(' AND ');
  }
  sql += ` LIMIT ${Math.min(limit, 1000)} OFFSET ${offset}`;
  const rows = params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all();
  const columns = rows[0] ? Object.keys(rows[0]) : [];
  return { data: rows, columns };
}

async function exportTableCsv(config, table) {
  const { data, columns } = await getTableData(config, table, { limit: 50000, offset: 0 });
  const header = columns.join(',');
  const lines = data.map((row) => columns.map((c) => {
    const v = row[c];
    if (v == null) return '';
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(','));
  return header + '\n' + lines.join('\n');
}

async function insertRow(config, table, row) {
  const db = getDb(config);
  const cols = Object.keys(row).map((c) => '`' + c + '`').join(', ');
  const placeholders = Object.keys(row).map(() => '?').join(', ');
  db.prepare(`INSERT INTO \`${table}\` (${cols}) VALUES (${placeholders})`).run(...Object.values(row));
  return 1;
}

async function updateRow(config, table, where, row) {
  const db = getDb(config);
  const setParts = Object.keys(row).map((c) => `\`${c}\` = ?`).join(', ');
  const whereParts = Object.keys(where).map((c) => `\`${c}\` = ?`).join(' AND ');
  const stmt = db.prepare(`UPDATE \`${table}\` SET ${setParts} WHERE ${whereParts}`);
  const result = stmt.run(...Object.values(row), ...Object.values(where));
  return result.changes || 0;
}

async function deleteRow(config, table, where) {
  const db = getDb(config);
  const whereParts = Object.keys(where).map((c) => `\`${c}\` = ?`).join(' AND ');
  const result = db.prepare(`DELETE FROM \`${table}\` WHERE ${whereParts}`).run(...Object.values(where));
  return result.changes || 0;
}

async function backup(config, table) {
  const db = getDb(config);
  const schema = await getSchema(config);
  const tablesToDump = table ? [table] : Object.keys(schema);
  const lines = [];
  for (const t of tablesToDump) {
    const createRow = db.prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name=?`).get(t);
    if (createRow && createRow.sql) lines.push(createRow.sql + ';');
    const { data, columns } = await getTableData(config, t, { limit: 100000, offset: 0 });
    if (data.length && columns.length) {
      const colList = columns.map((c) => '`' + c + '`').join(', ');
      for (const row of data) {
        const vals = columns.map((c) => {
          const v = row[c];
          if (v == null) return 'NULL';
          if (typeof v === 'number') return String(v);
          return "'" + String(v).replace(/'/g, "''") + "'";
        }).join(', ');
        lines.push(`INSERT INTO \`${t}\` (${colList}) VALUES (${vals});`);
      }
    }
  }
  return lines.join('\n');
}

async function restore(config, content) {
  const db = getDb(config);
  const statements = content.split(';').map((s) => s.trim()).filter(Boolean);
  let executed = 0;
  const errors = [];
  for (const stmt of statements) {
    try {
      db.exec(stmt + ';');
      executed++;
    } catch (e) {
      errors.push({ sql: stmt.slice(0, 80), error: e.message });
    }
  }
  return { executed, errors };
}

async function getTableOptions(config, table) {
  return { name: table, engine: null, collation: null, comment: null };
}

async function alterTableOptions() {}

async function getColumnsDetailed(config, table) {
  const db = getDb(config);
  const rows = db.prepare('PRAGMA table_info(' + quoteId(table) + ')').all();
  return rows.map((r) => ({
    name: r.name,
    type: r.type || '',
    null: r.notnull === 0,
    default: r.dflt_value,
    key: r.pk ? 'PRI' : '',
    collation: null,
    comment: '',
  }));
}

async function addColumn(config, table, columnDef) {
  const db = getDb(config);
  const name = columnDef.name;
  if (!name) throw new Error('Column name is required');
  const type = columnDef.type || 'TEXT';
  const nullable = columnDef.null !== false ? '' : ' NOT NULL';
  const defaultClause = columnDef.default !== undefined && columnDef.default !== '' && columnDef.default !== null
    ? ' DEFAULT ' + (typeof columnDef.default === 'number' ? columnDef.default : "'" + String(columnDef.default).replace(/'/g, "''") + "'")
    : '';
  db.exec(`ALTER TABLE ${quoteId(table)} ADD COLUMN ${quoteId(name)} ${type}${nullable}${defaultClause}`);
}

async function alterColumn() {
  throw new Error('SQLite does not support altering columns in this app.');
}

async function dropColumn() {
  throw new Error('SQLite does not support dropping columns in this app.');
}

async function getCollations() {
  return [];
}

async function getCharsets() {
  return [];
}

function getColumnDataTypes() {
  return ['INTEGER', 'INTEGER PRIMARY KEY AUTOINCREMENT', 'REAL', 'TEXT', 'BLOB', 'NUMERIC', 'BOOLEAN', 'DATE', 'DATETIME'];
}

async function getDatabaseOptions() {
  return { charset: '', collation: '', encoding: '' };
}

async function updateDatabaseOptions() {}

async function dropTable(config, table) {
  const db = getDb(config);
  db.exec('DROP TABLE IF EXISTS ' + quoteId(table));
}

function closeAll() {
  Object.values(dbs).forEach((d) => d.close());
  Object.keys(dbs).forEach((k) => delete dbs[k]);
}

module.exports = {
  test,
  query,
  getSchema,
  getSchemaWithRelationships,
  getTableData,
  exportTableCsv,
  insertRow,
  updateRow,
  deleteRow,
  backup,
  restore,
  getTableOptions,
  alterTableOptions,
  getColumnsDetailed,
  addColumn,
  alterColumn,
  dropColumn,
  getCollations,
  getCharsets,
  getColumnDataTypes,
  getDatabaseOptions,
  updateDatabaseOptions,
  dropTable,
  closeAll,
};

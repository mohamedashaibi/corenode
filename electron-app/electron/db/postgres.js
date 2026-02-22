const { Client } = require('pg');

const clients = {};

function clientKey(config) {
  return `${config.host}:${config.port}:${config.database}:${config.username}`;
}

async function getClient(config) {
  const key = clientKey(config);
  if (!clients[key]) {
    const c = new Client({
      host: config.host || '127.0.0.1',
      port: config.port || 5432,
      user: config.username,
      password: config.password || '',
      database: config.database || '',
      connectionTimeoutMillis: 10000,
    });
    await c.connect();
    clients[key] = c;
  }
  return clients[key];
}

function quoteId(name) {
  return '"' + String(name).replace(/"/g, '""') + '"';
}

async function resolveColumnNames(client, table, requestedColumns) {
  const res = await client.query(
    `SELECT a.attname FROM pg_attribute a
     JOIN pg_class c ON a.attrelid = c.oid
     JOIN pg_namespace n ON c.relnamespace = n.oid
     WHERE n.nspname = 'public' AND c.relname = $1 AND a.attnum > 0 AND NOT a.attisdropped`,
    [table]
  );
  const actual = (res.rows || []).map((r) => r.attname);
  const map = {};
  for (const req of requestedColumns) {
    const found = actual.find((a) => a.toLowerCase() === String(req).toLowerCase());
    map[req] = found || req;
  }
  return map;
}

async function test(config) {
  const client = await getClient(config);
  const res = await client.query('SELECT 1 AS ok');
  return res.rows && res.rows[0] && res.rows[0].ok === 1;
}

async function query(config, sql) {
  const client = await getClient(config);
  const trimmed = sql.trim().toUpperCase();
  const isSelect = trimmed.startsWith('SELECT') || trimmed.startsWith('SHOW') || trimmed.startsWith('WITH');
  const res = await client.query(sql);
  const rows = res.rows || [];
  const columns = rows[0] ? Object.keys(rows[0]) : [];
  return {
    data: rows,
    columns,
    affected: isSelect ? rows.length : (res.rowCount || 0),
  };
}

async function getSchema(config) {
  const client = await getClient(config);
  const tablesRes = await client.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
  const names = (tablesRes.rows || []).map((r) => r.tablename);
  const schema = {};
  for (const table of names) {
    const res = await client.query(
      `SELECT column_name AS name, data_type AS type, is_nullable AS nullable
       FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
      [table]
    );
    schema[table] = (res.rows || []).map((r) => ({
      name: r.name,
      type: r.type,
      null: r.nullable === 'YES',
      key: '',
      default: null,
    }));
  }
  return schema;
}

async function getSchemaWithRelationships(config) {
  const schema = await getSchema(config);
  const client = await getClient(config);
  const tables = {};
  for (const [tableName, columns] of Object.entries(schema)) {
    const pkRes = await client.query(
      `SELECT kcu.column_name FROM information_schema.key_column_usage kcu
       JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name
       WHERE tc.constraint_type = 'PRIMARY KEY' AND kcu.table_name = $1 ORDER BY kcu.ordinal_position`,
      [tableName]
    );
    const pk = (pkRes.rows || []).map((r) => r.column_name);
    const fkRes = await client.query(
      `SELECT kcu.column_name, ccu.table_name AS ref_table, ccu.column_name AS ref_column
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
       JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
       WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = $1`,
      [tableName]
    );
    const foreign_keys = (fkRes.rows || []).map((r) => ({
      column: r.column_name,
      referenced_table: r.ref_table,
      referenced_column: r.ref_column,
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
  const client = await getClient(config);
  let sql = `SELECT * FROM ${quoteId(table)}`;
  const bindings = [];
  if (Object.keys(where).length) {
    const resolved = await resolveColumnNames(client, table, Object.keys(where));
    const parts = Object.keys(where).map((c, i) => quoteId(resolved[c] || c) + ' = $' + (i + 1));
    bindings.push(...Object.values(where));
    sql += ' WHERE ' + parts.join(' AND ');
  }
  sql += ` LIMIT ${Math.min(limit, 1000)} OFFSET ${offset}`;
  const res = bindings.length ? await client.query(sql, bindings) : await client.query(sql);
  const data = res.rows || [];
  const columns = data[0] ? Object.keys(data[0]) : [];
  return { data, columns };
}

async function exportTableCsv(config, table) {
  const { data, columns } = await getTableData(config, table, { limit: 50000, offset: 0 });
  const header = columns.map((c) => (c.includes(',') || c.includes('"') ? '"' + c.replace(/"/g, '""') + '"' : c)).join(',');
  const lines = data.map((row) => columns.map((c) => {
    const v = row[c];
    if (v == null) return '';
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(','));
  return header + '\n' + lines.join('\n');
}

async function insertRow(config, table, row) {
  const client = await getClient(config);
  const cols = Object.keys(row).map(quoteId).join(', ');
  const placeholders = Object.keys(row).map((_, i) => '$' + (i + 1)).join(', ');
  await client.query(`INSERT INTO ${quoteId(table)} (${cols}) VALUES (${placeholders})`, Object.values(row));
  return 1;
}

async function updateRow(config, table, where, row) {
  const client = await getClient(config);
  const resolvedWhere = await resolveColumnNames(client, table, Object.keys(where));
  const resolvedRow = await resolveColumnNames(client, table, Object.keys(row));
  const setParts = Object.keys(row).map((c, i) => quoteId(resolvedRow[c] || c) + ' = $' + (i + 1));
  const wParts = Object.keys(where).map((c, i) => quoteId(resolvedWhere[c] || c) + ' = $' + (Object.keys(row).length + i + 1));
  const bindings = [...Object.values(row), ...Object.values(where)];
  const res = await client.query(`UPDATE ${quoteId(table)} SET ${setParts.join(', ')} WHERE ${wParts.join(' AND ')}`, bindings);
  return res.rowCount || 0;
}

async function deleteRow(config, table, where) {
  const client = await getClient(config);
  const resolved = await resolveColumnNames(client, table, Object.keys(where));
  const parts = Object.keys(where).map((c, i) => quoteId(resolved[c] || c) + ' = $' + (i + 1));
  const res = await client.query(`DELETE FROM ${quoteId(table)} WHERE ${parts.join(' AND ')}`, Object.values(where));
  return res.rowCount || 0;
}

async function backup(config, table) {
  const schema = await getSchema(config);
  const tablesToDump = table ? [table] : Object.keys(schema);
  const lines = [];
  for (const t of tablesToDump) {
    const { data, columns } = await getTableData(config, t, { limit: 100000, offset: 0 });
    if (data.length && columns.length) {
      const colList = columns.map(quoteId).join(', ');
      for (const row of data) {
        const vals = columns.map((c) => {
          const v = row[c];
          if (v == null) return 'NULL';
          if (typeof v === 'number' && Number.isInteger(v)) return String(v);
          if (typeof v === 'number') return String(v);
          if (v instanceof Date) return "'" + v.toISOString().replace(/T/, ' ').slice(0, 19) + "'";
          return "'" + String(v).replace(/'/g, "''") + "'";
        }).join(', ');
        lines.push(`INSERT INTO ${quoteId(t)} (${colList}) VALUES (${vals});`);
      }
    }
  }
  return lines.join('\n');
}

async function restore(config, content) {
  const client = await getClient(config);
  const statements = content.split(';').map((s) => s.trim()).filter(Boolean);
  let executed = 0;
  const errors = [];
  for (const stmt of statements) {
    try {
      await client.query(stmt + ';');
      executed++;
    } catch (e) {
      errors.push({ sql: stmt.slice(0, 80), error: e.message });
    }
  }
  return { executed, errors };
}

async function getTableOptions(config, table) {
  const client = await getClient(config);
  const res = await client.query(
    "SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid WHERE n.nspname = 'public' AND c.relname = $1 AND c.relkind = 'r'",
    [table]
  );
  const r = res.rows[0];
  return { name: r?.name ?? table, engine: null, collation: null, comment: null };
}

async function alterTableOptions(config, table, options) {
  if (!options.name || options.name === table) return;
  const client = await getClient(config);
  await client.query(`ALTER TABLE ${quoteId(table)} RENAME TO ${quoteId(options.name)}`);
}

async function getColumnsDetailed(config, table) {
  const client = await getClient(config);
  const res = await client.query(
    "SELECT column_name AS name, data_type AS type, is_nullable AS nullable, column_default AS default_value FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
    [table]
  );
  return (res.rows || []).map((r) => ({
    name: r.name,
    type: r.type,
    null: r.nullable === 'YES',
    default: r.default_value,
    key: '',
    collation: null,
    comment: '',
  }));
}

function escapeSqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  return "'" + String(v).replace(/'/g, "''") + "'";
}

async function addColumn(config, table, columnDef) {
  const client = await getClient(config);
  const name = columnDef.name;
  if (!name) throw new Error('Column name is required');
  const type = columnDef.type || 'VARCHAR(255)';
  const nullable = columnDef.null !== false ? 'NULL' : 'NOT NULL';
  const defaultClause = columnDef.default !== undefined && columnDef.default !== '' && columnDef.default !== null
    ? ' DEFAULT ' + (typeof columnDef.default === 'number' ? columnDef.default : escapeSqlVal(columnDef.default))
    : '';
  await client.query(`ALTER TABLE ${quoteId(table)} ADD COLUMN ${quoteId(name)} ${type} ${nullable}${defaultClause}`);
}

async function alterColumn(config, table, columnName, options) {
  const client = await getClient(config);
  const colQ = quoteId(columnName);
  if (options.name && options.name !== columnName) {
    await client.query(`ALTER TABLE ${quoteId(table)} RENAME COLUMN ${colQ} TO ${quoteId(options.name)}`);
  }
  if (options.type) await client.query(`ALTER TABLE ${quoteId(table)} ALTER COLUMN ${colQ} TYPE ${options.type}`);
  if (options.null !== undefined) {
    await client.query(`ALTER TABLE ${quoteId(table)} ALTER COLUMN ${colQ} ${options.null ? 'DROP NOT NULL' : 'SET NOT NULL'}`);
  }
  if (options.default !== undefined) {
    const def = options.default === '' || options.default === null ? 'DROP DEFAULT' : `SET DEFAULT ${escapeSqlVal(options.default)}`;
    await client.query(`ALTER TABLE ${quoteId(table)} ALTER COLUMN ${colQ} ${def}`);
  }
}

async function dropColumn(config, table, columnName) {
  const client = await getClient(config);
  await client.query(`ALTER TABLE ${quoteId(table)} DROP COLUMN ${quoteId(columnName)}`);
}

async function getCollations() {
  return [];
}

async function getCharsets() {
  return [];
}

function getColumnDataTypes() {
  return [
    'SMALLINT', 'INTEGER', 'BIGINT', 'SERIAL', 'BIGSERIAL',
    'REAL', 'DOUBLE PRECISION', 'NUMERIC(10,2)', 'DECIMAL(10,2)',
    'DATE', 'TIME', 'TIMESTAMP', 'TIMESTAMPTZ', 'INTERVAL',
    'CHAR(255)', 'VARCHAR(255)', 'TEXT',
    'BOOLEAN', 'JSON', 'JSONB', 'UUID',
    'BYTEA', 'CIDR', 'INET', 'MACADDR',
  ];
}

async function getDatabaseOptions(config) {
  const client = await getClient(config);
  const res = await client.query(
    "SELECT pg_encoding_to_char(d.encoding) AS encoding FROM pg_database d WHERE d.datname = current_database()"
  );
  const enc = res.rows[0]?.encoding ?? '';
  return { charset: '', collation: '', encoding: enc };
}

async function updateDatabaseOptions(config, options) {
  const client = await getClient(config);
  if (options.collation) {
    await client.query('ALTER DATABASE ' + quoteId(config.database || '') + ' SET default_transaction_read_only = false');
    await client.query('ALTER DATABASE ' + quoteId(config.database || '') + ' COLLATE "' + String(options.collation).replace(/"/g, '""') + '"');
  }
}

async function dropTable(config, table) {
  const client = await getClient(config);
  await client.query(`DROP TABLE IF EXISTS ${quoteId(table)} CASCADE`);
}

function closeAll() {
  Object.values(clients).forEach((c) => c.end());
  Object.keys(clients).forEach((k) => delete clients[k]);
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

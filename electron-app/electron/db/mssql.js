const sql = require('mssql');

const pools = {};

function poolKey(config) {
  return `${config.host}:${config.port}:${config.database}:${config.username}`;
}

async function getPool(config) {
  const key = poolKey(config);
  if (!pools[key]) {
    pools[key] = await sql.connect({
      server: config.host || 'localhost',
      port: config.port || 1433,
      user: config.username,
      password: config.password || '',
      database: config.database || '',
      options: { encrypt: false, trustServerCertificate: true },
    });
  }
  return pools[key];
}

function quoteId(name) {
  return '[' + String(name).replace(/\]/g, ']]') + ']';
}

async function test(config) {
  try {
    const pool = await getPool(config);
    await pool.request().query('SELECT 1 AS ok');
    return true;
  } catch {
    return false;
  }
}

async function query(config, sqlQuery) {
  const pool = await getPool(config);
  const trimmed = sqlQuery.trim().toUpperCase();
  const isSelect = trimmed.startsWith('SELECT') || trimmed.startsWith('WITH');
  const result = await pool.request().query(sqlQuery);
  const rows = result.recordset || [];
  const columns = rows[0] ? Object.keys(rows[0]) : [];
  return {
    data: rows,
    columns,
    affected: isSelect ? rows.length : (result.rowsAffected?.[0] ?? 0),
  };
}

async function getSchema(config) {
  const pool = await getPool(config);
  const tablesRes = await pool.request().query("SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME");
  const names = (tablesRes.recordset || []).map((r) => r.name);
  const schema = {};
  for (const table of names) {
    const res = await pool.request().input('table', sql.VarChar, table).query(
      `SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = @table ORDER BY ORDINAL_POSITION`
    );
    schema[table] = (res.recordset || []).map((r) => ({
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
  const pool = await getPool(config);
  const tables = {};
  for (const tableName of Object.keys(schema)) {
    const columns = schema[tableName];
    const pkRes = await pool.request().input('table', sql.VarChar, tableName).query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE WHERE TABLE_NAME = @table AND CONSTRAINT_NAME LIKE 'PK_%' ORDER BY ORDINAL_POSITION`
    );
    const pk = (pkRes.recordset || []).map((r) => r.COLUMN_NAME);
    const fkRes = await pool.request().input('table', sql.VarChar, tableName).query(
      `SELECT COLUMN_NAME, REFERENCED_TABLE_NAME AS ref_table, REFERENCED_COLUMN_NAME AS ref_column
       FROM (SELECT fk.name, c.name AS COLUMN_NAME, OBJECT_NAME(fk.referenced_object_id) AS REFERENCED_TABLE_NAME,
                    (SELECT name FROM sys.columns WHERE object_id = fk.referenced_object_id AND column_id = fkc.referenced_column_id) AS REFERENCED_COLUMN_NAME
             FROM sys.foreign_keys fk
             JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
             JOIN sys.columns c ON fkc.parent_object_id = c.object_id AND fkc.parent_column_id = c.column_id
             WHERE OBJECT_NAME(fk.parent_object_id) = @table) x`
    );
    const foreign_keys = (fkRes.recordset || []).map((r) => ({
      column: r.COLUMN_NAME,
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
  const pool = await getPool(config);
  let sqlQuery = `SELECT * FROM ${quoteId(table)}`;
  if (Object.keys(where).length) {
    const parts = Object.keys(where).map((c, i) => `${quoteId(c)} = @w${i}`);
    sqlQuery += ' WHERE ' + parts.join(' AND ');
  }
  sqlQuery += ` ORDER BY (SELECT 1) OFFSET ${offset} ROWS FETCH NEXT ${Math.min(limit, 1000)} ROWS ONLY`;
  const req = pool.request();
  Object.entries(where).forEach(([_, v], i) => req.input('w' + i, v));
  const result = await req.query(sqlQuery);
  const data = result.recordset || [];
  const columns = data[0] ? Object.keys(data[0]) : [];
  return { data, columns };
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
  const pool = await getPool(config);
  const cols = Object.keys(row).map(quoteId).join(', ');
  const placeholders = Object.keys(row).map((c, i) => '@p' + i).join(', ');
  const req = pool.request();
  Object.entries(row).forEach(([_, v], i) => req.input('p' + i, v));
  await req.query(`INSERT INTO ${quoteId(table)} (${cols}) VALUES (${placeholders})`);
  return 1;
}

async function updateRow(config, table, where, row) {
  const pool = await getPool(config);
  const setParts = Object.keys(row).map((c, i) => quoteId(c) + ' = @s' + i);
  const whereParts = Object.keys(where).map((c, i) => quoteId(c) + ' = @w' + i);
  const req = pool.request();
  Object.values(row).forEach((v, i) => req.input('s' + i, v));
  Object.values(where).forEach((v, i) => req.input('w' + i, v));
  const result = await req.query(`UPDATE ${quoteId(table)} SET ${setParts.join(', ')} WHERE ${whereParts.join(' AND ')}`);
  return result.rowsAffected?.[0] ?? 0;
}

async function deleteRow(config, table, where) {
  const pool = await getPool(config);
  const whereParts = Object.keys(where).map((c, i) => quoteId(c) + ' = @w' + i);
  const req = pool.request();
  Object.values(where).forEach((v, i) => req.input('w' + i, v));
  const result = await req.query(`DELETE FROM ${quoteId(table)} WHERE ${whereParts.join(' AND ')}`);
  return result.rowsAffected?.[0] ?? 0;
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
        const vals = columns.map((c, i) => '@p' + i);
        const pool = await getPool(config);
        const req = pool.request();
        columns.forEach((c, i) => req.input('p' + i, row[c]));
        await req.query(`INSERT INTO ${quoteId(t)} (${colList}) VALUES (${vals.join(', ')})`);
      }
    }
  }
  return lines.join('\n');
}

async function restore(config, content) {
  const pool = await getPool(config);
  const statements = content.split(';').map((s) => s.trim()).filter(Boolean);
  let executed = 0;
  const errors = [];
  for (const stmt of statements) {
    try {
      await pool.request().query(stmt + ';');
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
  const pool = await getPool(config);
  const res = await pool.request()
    .input('table', table)
    .query('SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable, COLUMN_DEFAULT AS default_value FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = @table ORDER BY ORDINAL_POSITION');
  const rows = res.recordset || [];
  return rows.map((r) => ({
    name: r.name,
    type: r.type,
    null: r.nullable === 'YES',
    default: r.default_value,
    key: '',
    collation: null,
    comment: '',
  }));
}

async function addColumn(config, table, columnDef) {
  const pool = await getPool(config);
  const name = columnDef.name;
  if (!name) throw new Error('Column name is required');
  const type = columnDef.type || 'VARCHAR(255)';
  const nullable = columnDef.null !== false ? 'NULL' : 'NOT NULL';
  await pool.request().query(`ALTER TABLE [${table.replace(/]/g, ']]')}] ADD [${name.replace(/]/g, ']]')}] ${type} ${nullable}`);
}

async function alterColumn(config, table, columnName, options) {
  const pool = await getPool(config);
  if (options.type) await pool.request().query(`ALTER TABLE [${table.replace(/]/g, ']]')}] ALTER COLUMN [${columnName.replace(/]/g, ']]')}] ${options.type}`);
}

async function dropColumn(config, table, columnName) {
  const pool = await getPool(config);
  await pool.request().query(`ALTER TABLE [${table.replace(/]/g, ']]')}] DROP COLUMN [${columnName.replace(/]/g, ']]')}]`);
}

async function getCollations() {
  return [];
}

async function getCharsets() {
  return [];
}

function getColumnDataTypes() {
  return ['TINYINT', 'SMALLINT', 'INT', 'BIGINT', 'DECIMAL(10,2)', 'VARCHAR(255)', 'TEXT', 'DATE', 'DATETIME', 'BIT', 'UNIQUEIDENTIFIER', 'XML', 'JSON'];
}

async function getDatabaseOptions() {
  return { charset: '', collation: '', encoding: '' };
}

async function updateDatabaseOptions() {}

async function dropTable(config, table) {
  const pool = await getPool(config);
  await pool.request().query(`IF OBJECT_ID('${table.replace(/'/g, "''")}', 'U') IS NOT NULL DROP TABLE [${table.replace(/]/g, ']]')}]`);
}

function closeAll() {
  Object.values(pools).forEach((p) => p.close());
  Object.keys(pools).forEach((k) => delete pools[k]);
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

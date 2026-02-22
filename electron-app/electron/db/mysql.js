const mysql = require('mysql2/promise');

const pools = {};

function poolKey(config) {
  return `${config.driver}:${config.host}:${config.port}:${config.database}:${config.username}`;
}

async function getPool(config) {
  const key = poolKey(config);
  if (!pools[key]) {
    pools[key] = mysql.createPool({
      host: config.host || '127.0.0.1',
      port: config.port || 3306,
      user: config.username,
      password: config.password || '',
      database: config.database || '',
      charset: config.charset || 'utf8mb4',
      waitForConnections: true,
      connectionLimit: 3,
    });
  }
  return pools[key];
}

async function test(config) {
  const pool = await getPool(config);
  const [rows] = await pool.execute('SELECT 1 AS ok');
  return rows && rows[0] && rows[0].ok === 1;
}

async function query(config, sql) {
  const pool = await getPool(config);
  const trimmed = sql.trim().toUpperCase();
  const isSelect = trimmed.startsWith('SELECT') || trimmed.startsWith('SHOW') || trimmed.startsWith('DESCRIBE');
  if (isSelect) {
    const [rows] = await pool.execute(sql);
    const data = Array.isArray(rows) ? rows : [];
    const columns = data[0] ? Object.keys(data[0]) : [];
    return { data, columns, affected: data.length };
  }
  const [result] = await pool.execute(sql);
  return { data: [], columns: [], affected: result.affectedRows || 0 };
}

async function getSchema(config) {
  const pool = await getPool(config);
  const [tables] = await pool.execute('SHOW TABLES');
  const key = Object.keys(tables[0] || {})[0] || 'Tables_in_' + (config.database || '');
  const names = tables.map((t) => t[key]);
  const schema = {};
  for (const table of names) {
    const [cols] = await pool.execute(`SHOW COLUMNS FROM \`${table}\``);
    schema[table] = cols.map((c) => ({
      name: c.Field,
      type: c.Type,
      null: c.Null === 'YES',
      key: c.Key,
      default: c.Default,
    }));
  }
  return schema;
}

async function getSchemaWithRelationships(config) {
  const schema = await getSchema(config);
  const pool = await getPool(config);
  const tables = {};
  for (const [tableName, columns] of Object.entries(schema)) {
    const pk = columns.filter((c) => c.key === 'PRI').map((c) => c.name);
    const [fkRows] = await pool.execute(
      'SELECT COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND REFERENCED_TABLE_NAME IS NOT NULL',
      [config.database || '', tableName]
    );
    const foreign_keys = (fkRows || []).map((fk) => ({
      column: fk.COLUMN_NAME,
      referenced_table: fk.REFERENCED_TABLE_NAME,
      referenced_column: fk.REFERENCED_COLUMN_NAME,
    }));
    const relationships = (fkRows || []).map((fk) => ({
      from_table: tableName,
      from_column: fk.COLUMN_NAME,
      to_table: fk.REFERENCED_TABLE_NAME,
      to_column: fk.REFERENCED_COLUMN_NAME,
    }));
    tables[tableName] = { columns, primary_key: pk, foreign_keys };
  }
  const allFk = Object.values(tables).flatMap((t) => t.foreign_keys || []);
  const relationships = allFk.map((fk) => ({
    from_table: Object.keys(tables).find((tn) => (tables[tn].foreign_keys || []).some((f) => f.column === fk.column)),
    from_column: fk.column,
    to_table: fk.referenced_table,
    to_column: fk.referenced_column,
  })).filter((r) => r.from_table);
  return { tables, relationships };
}

async function getTableData(config, table, opts = {}) {
  const { limit = 100, offset = 0, where = {} } = opts;
  const pool = await getPool(config);
  let sql = `SELECT * FROM \`${table}\``;
  const bindings = [];
  if (Object.keys(where).length) {
    const parts = Object.keys(where).map((c) => `\`${c}\` = ?`);
    bindings.push(...Object.values(where));
    sql += ' WHERE ' + parts.join(' AND ');
  }
  sql += ` LIMIT ${Math.min(limit, 1000)} OFFSET ${offset}`;
  const [rows] = bindings.length ? await pool.execute(sql, bindings) : await pool.execute(sql);
  const data = Array.isArray(rows) ? rows : [];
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
  const cols = Object.keys(row).map((c) => `\`${c}\``).join(', ');
  const placeholders = Object.keys(row).map(() => '?').join(', ');
  await pool.execute(`INSERT INTO \`${table}\` (${cols}) VALUES (${placeholders})`, Object.values(row));
  return 1;
}

async function updateRow(config, table, where, row) {
  const pool = await getPool(config);
  const setParts = Object.keys(row).map((c) => `\`${c}\` = ?`).join(', ');
  const whereParts = Object.keys(where).map((c) => `\`${c}\` = ?`).join(' AND ');
  const bindings = [...Object.values(row), ...Object.values(where)];
  const [result] = await pool.execute(`UPDATE \`${table}\` SET ${setParts} WHERE ${whereParts}`, bindings);
  return result.affectedRows || 0;
}

async function deleteRow(config, table, where) {
  const pool = await getPool(config);
  const whereParts = Object.keys(where).map((c) => `\`${c}\` = ?`).join(' AND ');
  const [result] = await pool.execute(`DELETE FROM \`${table}\` WHERE ${whereParts}`, Object.values(where));
  return result.affectedRows || 0;
}

async function backup(config, table) {
  const pool = await getPool(config);
  const schema = await getSchema(config);
  const tablesToDump = table ? [table] : Object.keys(schema);
  const lines = [];
  for (const t of tablesToDump) {
    const [create] = await pool.execute(`SHOW CREATE TABLE \`${t}\``);
    const createRow = create[0];
    const createSql = createRow ? createRow['Create Table'] : '';
    if (createSql) lines.push('DROP TABLE IF EXISTS `' + t + '`;', createSql + ';');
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
  const pool = await getPool(config);
  const statements = content.split(';').map((s) => s.trim()).filter(Boolean);
  let executed = 0;
  const errors = [];
  for (const stmt of statements) {
    try {
      await pool.execute(stmt + ';');
      executed++;
    } catch (e) {
      errors.push({ sql: stmt.slice(0, 80), error: e.message });
    }
  }
  return { executed, errors };
}

async function getTableOptions(config, table) {
  const pool = await getPool(config);
  const [rows] = await pool.execute(
    'SELECT TABLE_NAME AS name, ENGINE AS engine, TABLE_COLLATION AS collation, TABLE_COMMENT AS comment FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
    [config.database || '', table]
  );
  const r = rows[0];
  return { name: r?.name ?? table, engine: r?.engine ?? null, collation: r?.collation ?? null, comment: r?.comment ?? null };
}

async function alterTableOptions(config, table, options) {
  const pool = await getPool(config);
  let currentTable = table;
  if (options.name && options.name !== table) {
    await pool.execute(`ALTER TABLE \`${currentTable}\` RENAME TO \`${options.name}\``);
    currentTable = options.name;
  }
  const alterParts = [];
  if (options.collation) {
    const charset = options.collation.split('_')[0];
    alterParts.push(`CONVERT TO CHARACTER SET ${charset} COLLATE ${options.collation}`);
  }
  if (options.engine) alterParts.push(`ENGINE = ${options.engine}`);
  if (options.comment !== undefined) {
    const comment = String(options.comment).replace(/'/g, "''");
    alterParts.push(`COMMENT = '${comment}'`);
  }
  if (alterParts.length) await pool.execute(`ALTER TABLE \`${currentTable}\` ${alterParts.join(', ')}`);
}

async function getColumnsDetailed(config, table) {
  const pool = await getPool(config);
  const [rows] = await pool.execute(
    'SELECT COLUMN_NAME AS name, COLUMN_TYPE AS type, IS_NULLABLE AS nullable, COLUMN_DEFAULT AS default_value, COLUMN_KEY AS key_info, COLLATION_NAME AS collation, COLUMN_COMMENT AS comment FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION',
    [config.database || '', table]
  );
  return (rows || []).map((r) => ({
    name: r.name,
    type: r.type,
    null: r.nullable === 'YES',
    default: r.default_value,
    key: r.key_info ?? '',
    collation: r.collation,
    comment: r.comment ?? '',
  }));
}

function escapeSqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  return "'" + String(v).replace(/'/g, "''") + "'";
}

async function addColumn(config, table, columnDef) {
  const pool = await getPool(config);
  const name = columnDef.name;
  if (!name) throw new Error('Column name is required');
  const type = columnDef.type || 'VARCHAR(255)';
  const nullable = columnDef.null !== false ? 'NULL' : 'NOT NULL';
  const defaultClause = columnDef.default !== undefined && columnDef.default !== '' && columnDef.default !== null
    ? ' DEFAULT ' + (typeof columnDef.default === 'number' ? columnDef.default : escapeSqlVal(columnDef.default))
    : '';
  const collation = columnDef.collation ? ' COLLATE ' + columnDef.collation : '';
  const comment = columnDef.comment !== undefined && columnDef.comment !== ''
    ? " COMMENT '" + String(columnDef.comment).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'"
    : '';
  await pool.execute(`ALTER TABLE \`${table}\` ADD COLUMN \`${name}\` ${type} ${nullable}${defaultClause}${collation}${comment}`);
}

async function alterColumn(config, table, columnName, options) {
  const pool = await getPool(config);
  const colQ = '`' + columnName + '`';
  const newName = options.name && options.name !== columnName ? options.name : null;
  const type = options.type ?? null;
  const nullable = options.null !== undefined ? (options.null ? 'NULL' : 'NOT NULL') : null;
  const defaultVal = options.default !== undefined ? options.default : null;
  const collation = options.collation ?? null;
  const comment = options.comment !== undefined ? options.comment : null;

  const defParts = [];
  if (type) defParts.push(type);
  if (nullable) defParts.push(nullable);
  if (defaultVal !== undefined) defParts.push(defaultVal === '' || defaultVal === null ? 'DEFAULT NULL' : 'DEFAULT ' + (typeof defaultVal === 'number' ? defaultVal : escapeSqlVal(defaultVal)));
  if (collation) defParts.push('COLLATE ' + collation);
  if (comment !== null) defParts.push("COMMENT '" + String(comment).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'");
  const def = defParts.join(' ');

  if (newName) {
    const newQ = '`' + newName + '`';
    await pool.execute(`ALTER TABLE \`${table}\` CHANGE COLUMN ${colQ} ${newQ} ${def || columnName}`);
  } else if (def) {
    await pool.execute(`ALTER TABLE \`${table}\` MODIFY COLUMN ${colQ} ${def}`);
  }
}

async function dropColumn(config, table, columnName) {
  const pool = await getPool(config);
  await pool.execute(`ALTER TABLE \`${table}\` DROP COLUMN \`${columnName}\``);
}

async function getCollations(config) {
  const pool = await getPool(config);
  const [rows] = await pool.execute('SHOW COLLATION');
  const list = (rows || []).map((r) => r.Collation ?? r.collation).filter(Boolean);
  list.sort();
  return list;
}

async function getCharsets(config) {
  const pool = await getPool(config);
  const [rows] = await pool.execute('SHOW CHARACTER SET');
  const list = (rows || []).map((r) => r.Charset ?? r.Character_set_name ?? '').filter(Boolean);
  list.sort();
  return list;
}

function getColumnDataTypes() {
  return [
    'TINYINT', 'SMALLINT', 'MEDIUMINT', 'INT', 'BIGINT',
    'DECIMAL(10,2)', 'NUMERIC(10,2)', 'FLOAT', 'DOUBLE',
    'DATE', 'TIME', 'DATETIME', 'TIMESTAMP', 'YEAR',
    'CHAR(255)', 'VARCHAR(255)', 'VARCHAR(500)', 'TEXT', 'MEDIUMTEXT', 'LONGTEXT',
    'BINARY(255)', 'VARBINARY(255)', 'BLOB', 'MEDIUMBLOB', 'LONGBLOB',
    'ENUM', 'SET', 'JSON', 'BOOLEAN',
  ];
}

async function getDatabaseOptions(config) {
  const pool = await getPool(config);
  const db = config.database || '';
  const [rows] = await pool.execute(
    "SELECT DEFAULT_CHARACTER_SET_NAME AS charset, DEFAULT_COLLATION_NAME AS collation FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?",
    [db]
  );
  const r = rows[0];
  return { charset: r?.charset ?? '', collation: r?.collation ?? '', encoding: '' };
}

async function updateDatabaseOptions(config, options) {
  const pool = await getPool(config);
  const db = config.database || '';
  let sql = 'ALTER DATABASE `' + db.replace(/`/g, '``') + '`';
  if (options.charset) sql += ' CHARACTER SET ' + options.charset;
  if (options.collation) sql += ' COLLATE ' + options.collation;
  if (options.charset || options.collation) await pool.execute(sql);
}

async function dropTable(config, table) {
  const pool = await getPool(config);
  await pool.execute(`DROP TABLE IF EXISTS \`${table}\``);
}

function closeAll() {
  Object.values(pools).forEach((p) => p.end());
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

const mysql = require('./mysql');
const postgres = require('./postgres');
const sqlite = require('./sqlite');
const mssql = require('./mssql');
const { generateQuery: generateQuerySql } = require('./generateQuery');

const drivers = { mysql, postgres, sqlite, sqlite3: sqlite, pgsql: postgres, sqlsrv: mssql };

function getDriver(config) {
  const d = (config.driver || '').toLowerCase();
  const M = drivers[d] || drivers.mysql;
  return M;
}

async function test(config) {
  const M = getDriver(config);
  return M.test(config);
}

async function query(config, sql) {
  const M = getDriver(config);
  return M.query(config, sql);
}

async function getSchema(config) {
  const M = getDriver(config);
  return M.getSchema(config);
}

async function getSchemaWithRelationships(config) {
  const M = getDriver(config);
  return M.getSchemaWithRelationships(config);
}

async function getTableData(config, table, opts = {}) {
  const M = getDriver(config);
  return M.getTableData(config, table, opts);
}

async function exportTableCsv(config, table) {
  const M = getDriver(config);
  return M.exportTableCsv(config, table);
}

async function insertRow(config, table, row) {
  const M = getDriver(config);
  return M.insertRow(config, table, row);
}

async function updateRow(config, table, where, row) {
  const M = getDriver(config);
  return M.updateRow(config, table, where, row);
}

async function deleteRow(config, table, where) {
  const M = getDriver(config);
  return M.deleteRow(config, table, where);
}

async function generateQuery(config, prompt) {
  const schema = await getSchemaWithRelationships(config);
  const tables = Object.keys(schema.tables || {});
  if (tables.length === 0) throw new Error('No tables found in database.');
  const sql = await generateQuerySql(config, prompt, getSchemaWithRelationships);
  return { query: sql };
}

async function backup(config, table) {
  const M = getDriver(config);
  return M.backup(config, table);
}

async function restore(config, content) {
  const M = getDriver(config);
  return M.restore(config, content);
}

async function getTableOptions(config, table) {
  const M = getDriver(config);
  return M.getTableOptions(config, table);
}

async function alterTableOptions(config, table, options) {
  const M = getDriver(config);
  return M.alterTableOptions(config, table, options);
}

async function getColumnsDetailed(config, table) {
  const M = getDriver(config);
  return M.getColumnsDetailed(config, table);
}

async function addColumn(config, table, columnDef) {
  const M = getDriver(config);
  return M.addColumn(config, table, columnDef);
}

async function alterColumn(config, table, columnName, options) {
  const M = getDriver(config);
  return M.alterColumn(config, table, columnName, options);
}

async function dropColumn(config, table, columnName) {
  const M = getDriver(config);
  return M.dropColumn(config, table, columnName);
}

async function getCollations(config) {
  const M = getDriver(config);
  return M.getCollations ? M.getCollations(config) : [];
}

async function getCharsets(config) {
  const M = getDriver(config);
  return M.getCharsets ? M.getCharsets(config) : [];
}

function getColumnDataTypes(config) {
  const M = getDriver(config);
  return M.getColumnDataTypes ? M.getColumnDataTypes(config) : [];
}

async function getDatabaseOptions(config) {
  const M = getDriver(config);
  return M.getDatabaseOptions ? M.getDatabaseOptions(config) : { charset: '', collation: '', encoding: '' };
}

async function updateDatabaseOptions(config, options) {
  const M = getDriver(config);
  if (M.updateDatabaseOptions) return M.updateDatabaseOptions(config, options);
}

async function dropTable(config, table) {
  const M = getDriver(config);
  return M.dropTable(config, table);
}

function closeAll() {
  Object.values(drivers).forEach((d) => { if (d.closeAll) d.closeAll(); });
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
  generateQuery,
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

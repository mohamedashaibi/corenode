/**
 * Simple rule-based SQL generator (no API keys). Uses schema + keyword matching.
 */
function findBestTable(prompt, tables) {
  const lower = prompt.toLowerCase();
  for (const t of tables) {
    if (lower.includes(t.toLowerCase())) return t;
  }
  const words = lower.split(/\s+/).filter((w) => w.length > 2);
  for (const w of words) {
    const match = tables.find((t) => t.toLowerCase().includes(w) || w.includes(t.toLowerCase()));
    if (match) return match;
  }
  return tables[0] || null;
}

function extractLimit(prompt) {
  const m = prompt.match(/\b(?:limit\s+)?(\d{1,5})\s*(?:rows?|results?)?\b/i);
  if (m) return Math.min(parseInt(m[1], 10) || 100, 1000);
  if (/\b(?:all|everything)\b/i.test(prompt)) return 1000;
  return 100;
}

function quoteIdent(driver, name) {
  const n = String(name).replace(/"/g, '""');
  if (driver === 'pgsql' || driver === 'postgres') return '"' + n + '"';
  if (driver === 'sqlsrv' || driver === 'mssql') return '[' + n.replace(/]/g, ']]') + ']';
  return '`' + n + '`';
}

async function generateQuery(config, prompt, getSchemaWithRelationships) {
  const p = (prompt || '').trim();
  if (!p) throw new Error('Please describe what query you want to generate.');

  const schema = await getSchemaWithRelationships(config);
  const tables = Object.keys(schema.tables || {});
  if (tables.length === 0) throw new Error('No tables found in database.');

  const driver = (config.driver || 'mysql').toLowerCase();
  const q = (name) => quoteIdent(driver, name);
  const table = findBestTable(p, tables);
  const limit = extractLimit(p);
  const isCount = /\b(?:count|how\s+many|number\s+of|total)\b/i.test(p);

  if (isCount) {
    return `SELECT COUNT(*) AS total FROM ${q(table)}`;
  }

  const top = (driver === 'sqlsrv' || driver === 'mssql') ? ` TOP ${limit}` : '';
  const sql = `SELECT${top} * FROM ${q(table)}`;
  if (driver !== 'sqlsrv' && driver !== 'mssql') {
    return sql + ` LIMIT ${limit}`;
  }
  return sql;
}

module.exports = { generateQuery: (config, prompt, getSchemaWithRelationships) => generateQuery(config, prompt, getSchemaWithRelationships) };

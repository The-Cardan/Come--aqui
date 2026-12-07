// Conexión a la base de datos SQLite (módulo nativo de Node.js, sin dependencias externas).
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, '..', 'database', 'comeaqui.db');
const SCHEMA = path.join(__dirname, '..', 'database', 'schema.sql');

fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

/** Ejecuta varias operaciones como una sola transacción. */
function tx(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

const one = (sql, ...p) => db.prepare(sql).get(...p);
const all = (sql, ...p) => db.prepare(sql).all(...p);
const run = (sql, ...p) => db.prepare(sql).run(...p);

function getConfig() {
  const c = Object.fromEntries(all('SELECT clave, valor FROM configuracion').map(r => [r.clave, r.valor]));
  return {
    name: c.nombre || 'Come Aquí',
    slogan: c.lema || '',
    address: c.direccion || '',
    tax: Number(c.impuesto ?? 8),
    cur: c.moneda || '$',
    nextOrder: Number(c.siguiente_orden || 1),
    nextInvoice: Number(c.siguiente_factura || 1),
  };
}
const setConfig = (k, v) =>
  run('INSERT INTO configuracion (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor', k, String(v));

function init() {
  db.exec(fs.readFileSync(SCHEMA, 'utf8'));
  const { n } = one('SELECT COUNT(*) AS n FROM usuarios');
  if (n === 0) require('./seed').seed();
  run("DELETE FROM sesiones WHERE expira_en < datetime('now')");
}

module.exports = { db, tx, one, all, run, init, getConfig, setConfig, DB_FILE };

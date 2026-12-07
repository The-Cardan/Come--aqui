// Módulo de Autenticación: contraseñas cifradas, sesiones y control de permisos por rol.
const crypto = require('node:crypto');
const { one, run } = require('./db');
const { HttpError } = require('./http');

/** Cifra una contraseña con scrypt y sal aleatoria. */
function hashPassword(pass) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pass, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(pass, stored) {
  const [, salt, hash] = String(stored).split('$');
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, 'hex');
  const b = crypto.scryptSync(pass, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Protección básica contra intentos repetidos (5 fallos → 5 minutos de bloqueo por correo).
const fails = new Map();
function checkLock(email) {
  const f = fails.get(email);
  if (f && f.n >= 5 && Date.now() - f.t < 5 * 60e3)
    throw new HttpError(429, 'Demasiados intentos fallidos. Espera 5 minutos e inténtalo de nuevo.');
}
function addFail(email) {
  const f = fails.get(email) || { n: 0, t: 0 };
  if (Date.now() - f.t > 5 * 60e3) f.n = 0;
  f.n++; f.t = Date.now();
  fails.set(email, f);
}

const publicUser = u => u && ({ id: u.id, name: u.nombre, email: u.correo, role: u.rol, active: !!u.activo });

/** Valida credenciales y crea una sesión. */
function login(email, pass, remember) {
  email = String(email || '').trim().toLowerCase();
  if (!email || !pass) throw new HttpError(400, 'Completa el correo y la contraseña.');
  checkLock(email);
  const u = one('SELECT * FROM usuarios WHERE correo = ?', email);
  if (!u || !verifyPassword(pass, u.clave_hash)) {
    addFail(email);
    throw new HttpError(401, 'Correo o contraseña incorrectos.');
  }
  if (!u.activo) throw new HttpError(403, 'Este usuario está desactivado. Contacta al administrador.');
  fails.delete(email);
  const token = crypto.randomBytes(32).toString('hex');
  const hours = remember ? 24 * 30 : 12;
  const exp = new Date(Date.now() + hours * 3600e3).toISOString().replace('T', ' ').slice(0, 19);
  run('INSERT INTO sesiones (token, usuario_id, expira_en) VALUES (?, ?, ?)', token, u.id, exp);
  return { token, user: publicUser(u) };
}

function logout(token) {
  if (token) run('DELETE FROM sesiones WHERE token = ?', token);
}

function tokenOf(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
}

/** Devuelve el usuario de la sesión o lanza 401. */
function requireUser(req) {
  const token = tokenOf(req);
  if (!token) throw new HttpError(401, 'Inicia sesión para continuar.');
  const u = one(
    `SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
     WHERE s.token = ? AND s.expira_en > datetime('now')`, token);
  if (!u || !u.activo) throw new HttpError(401, 'Tu sesión expiró. Inicia sesión de nuevo.');
  return u;
}

function requireAdmin(req) {
  const u = requireUser(req);
  if (u.rol !== 'admin') throw new HttpError(403, 'Solo el administrador puede realizar esta acción.');
  return u;
}

module.exports = { hashPassword, verifyPassword, login, logout, tokenOf, requireUser, requireAdmin, publicUser };

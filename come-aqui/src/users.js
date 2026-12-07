// Gestión de Usuarios (solo administrador).
const { one, all, run } = require('./db');
const { HttpError } = require('./http');
const { hashPassword, publicUser } = require('./auth');

const list = () => all(`SELECT u.*, (SELECT COUNT(*) FROM ventas v WHERE v.usuario_id = u.id) AS ventas
                         FROM usuarios u ORDER BY u.rol, u.nombre`)
  .map(u => ({ ...publicUser(u), sales: u.ventas }));

function validate(b, isNew) {
  const name = String(b.name || '').trim();
  const email = String(b.email || '').trim().toLowerCase();
  const pass = String(b.pass || '');
  if (!name || name.length > 60) throw new HttpError(400, 'Escribe el nombre completo.');
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Ingresa un correo válido.');
  if ((isNew || pass) && pass.length < 6) throw new HttpError(400, 'La contraseña debe tener al menos 6 caracteres.');
  const role = b.role === 'admin' ? 'admin' : 'cajero';
  return { name, email, pass, role, active: b.active === false ? 0 : 1 };
}

function create(b) {
  const v = validate(b, true);
  if (one('SELECT id FROM usuarios WHERE correo = ?', v.email)) throw new HttpError(409, 'Ya existe un usuario con ese correo.');
  const r = run('INSERT INTO usuarios (nombre, correo, clave_hash, rol, activo) VALUES (?, ?, ?, ?, ?)',
    v.name, v.email, hashPassword(v.pass), v.role, v.active);
  return publicUser(one('SELECT * FROM usuarios WHERE id = ?', Number(r.lastInsertRowid)));
}

function update(admin, id, b) {
  const u = one('SELECT * FROM usuarios WHERE id = ?', id);
  if (!u) throw new HttpError(404, 'El usuario no existe.');
  const v = validate(b, false);
  if (one('SELECT id FROM usuarios WHERE correo = ? AND id <> ?', v.email, id)) throw new HttpError(409, 'Ya existe un usuario con ese correo.');
  // Nadie puede quitarse a sí mismo el rol de administrador ni desactivarse.
  if (id === admin.id) { v.role = u.rol; v.active = 1; }
  if (u.rol === 'admin' && (v.role !== 'admin' || !v.active)) {
    const { n } = one("SELECT COUNT(*) AS n FROM usuarios WHERE rol = 'admin' AND activo = 1 AND id <> ?", id);
    if (!n) throw new HttpError(400, 'Debe quedar al menos un administrador activo.');
  }
  run('UPDATE usuarios SET nombre=?, correo=?, rol=?, activo=? WHERE id=?', v.name, v.email, v.role, v.active, id);
  if (v.pass) run('UPDATE usuarios SET clave_hash=? WHERE id=?', hashPassword(v.pass), id);
  if (!v.active) run('DELETE FROM sesiones WHERE usuario_id = ?', id);
  return publicUser(one('SELECT * FROM usuarios WHERE id = ?', id));
}

module.exports = { list, create, update };

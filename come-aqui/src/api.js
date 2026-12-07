// Controlador de la API REST: une la interfaz con los módulos del sistema.
const auth = require('./auth');
const products = require('./products');
const sales = require('./sales');
const users = require('./users');
const { getConfig, setConfig } = require('./db');
const { HttpError, json, readBody, r2 } = require('./http');

const routes = [];
const route = (method, pattern, handler) =>
  routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), handler });

// ---------- Autenticación ----------
route('POST', '/api/auth/login', async ({ req }) => {
  const b = await readBody(req);
  return auth.login(b.email, b.password, !!b.remember);
});
route('POST', '/api/auth/logout', ({ req }) => { auth.logout(auth.tokenOf(req)); return { ok: true }; });
route('GET', '/api/auth/me', ({ req }) => ({ user: auth.publicUser(auth.requireUser(req)) }));

// ---------- Configuración ----------
route('GET', '/api/config', ({ req }) => { auth.requireUser(req); return getConfig(); });
route('PUT', '/api/config', async ({ req }) => {
  auth.requireAdmin(req);
  const b = await readBody(req);
  const name = String(b.name || '').trim();
  const tax = parseFloat(String(b.tax).replace(',', '.'));
  if (!name) throw new HttpError(400, 'El nombre del negocio es obligatorio.');
  if (!Number.isFinite(tax) || tax < 0 || tax > 50) throw new HttpError(400, 'El impuesto debe estar entre 0 y 50 %.');
  setConfig('nombre', name.slice(0, 40));
  setConfig('lema', String(b.slogan || '').trim().slice(0, 60));
  setConfig('direccion', String(b.address || '').trim().slice(0, 80));
  setConfig('impuesto', r2(tax));
  setConfig('moneda', String(b.cur || '$').trim().slice(0, 4) || '$');
  return getConfig();
});

// ---------- Productos ----------
route('GET', '/api/categories', ({ req }) => { auth.requireUser(req); return products.categories(); });
route('GET', '/api/products', ({ req }) => { auth.requireUser(req); return products.list(); });
route('POST', '/api/products', async ({ req }) => { auth.requireAdmin(req); return products.create(await readBody(req)); });
route('PUT', '/api/products/:id', async ({ req, p }) => { auth.requireAdmin(req); return products.update(Number(p.id), await readBody(req)); });
route('DELETE', '/api/products/:id', ({ req, p }) => { auth.requireAdmin(req); products.remove(Number(p.id)); return { ok: true }; });

// ---------- Usuarios ----------
route('GET', '/api/users', ({ req }) => { auth.requireAdmin(req); return users.list(); });
route('POST', '/api/users', async ({ req }) => { auth.requireAdmin(req); return users.create(await readBody(req)); });
route('PUT', '/api/users/:id', async ({ req, p }) => { const a = auth.requireAdmin(req); return users.update(a, Number(p.id), await readBody(req)); });

// ---------- Ventas y facturas ----------
route('GET', '/api/sales', ({ req, url }) => sales.list(auth.requireUser(req), { from: url.searchParams.get('from') || '' }));
route('POST', '/api/sales', async ({ req }) => { const u = auth.requireUser(req); return sales.create(u, await readBody(req)); });
route('DELETE', '/api/sales/samples', ({ req }) => { auth.requireAdmin(req); return { deleted: sales.clearSamples() }; });
route('GET', '/api/sales/:invoice', ({ req, p }) => sales.get(auth.requireUser(req), decodeURIComponent(p.invoice)));

// ---------- Administración ----------
route('POST', '/api/admin/reset', ({ req }) => { auth.requireAdmin(req); require('./seed').reset(); return { ok: true }; });

async function handle(req, res, url) {
  const match = routes.find(r => r.method === req.method && r.re.test(url.pathname));
  if (!match) {
    const exists = routes.some(r => r.re.test(url.pathname));
    return json(res, exists ? 405 : 404, { error: exists ? 'Método no permitido.' : 'Ruta no encontrada.' });
  }
  try {
    const p = url.pathname.match(match.re).groups || {};
    const data = await match.handler({ req, res, url, p });
    json(res, req.method === 'POST' && /\/api\/(products|users|sales)$/.test(url.pathname) ? 201 : 200, data);
  } catch (e) {
    if (e instanceof HttpError) return json(res, e.status, { error: e.message });
    if (String(e.message).includes('UNIQUE')) return json(res, 409, { error: 'Ese registro ya existe.' });
    console.error(e);
    json(res, 500, { error: 'Error interno del servidor.' });
  }
}

module.exports = { handle };

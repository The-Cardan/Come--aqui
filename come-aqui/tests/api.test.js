// Pruebas automáticas de la API (npm test).
// Levantan el servidor con una base de datos temporal y recorren el flujo principal:
// login → productos → venta en efectivo/tarjeta → factura → permisos por rol.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const PORT = 3999, BASE = `http://localhost:${PORT}`;
const DB = path.join(os.tmpdir(), `comeaqui-test-${Date.now()}.db`);
let srv;

const call = async (method, url, body, token) => {
  const r = await fetch(BASE + url, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, data: await r.json().catch(() => null) };
};

before(async () => {
  srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], {
    cwd: path.join(__dirname, '..'), env: { ...process.env, PORT, DB_FILE: DB }, stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/api/auth/me'); return; } catch { await new Promise(r => setTimeout(r, 100)); } }
  throw new Error('El servidor no inició');
});
after(() => { srv.kill(); for (const f of [DB, DB + '-wal', DB + '-shm']) fs.rmSync(f, { force: true }); });

let admin, cajero;

test('rechaza credenciales incorrectas y campos vacíos', async () => {
  assert.equal((await call('POST', '/api/auth/login', { email: 'ana@comeaqui.com', password: 'mala' })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { email: '', password: '' })).status, 400);
});

test('inicia sesión como administrador y como cajero', async () => {
  const a = await call('POST', '/api/auth/login', { email: 'ana@comeaqui.com', password: 'admin123' });
  const c = await call('POST', '/api/auth/login', { email: 'jorge@comeaqui.com', password: 'cajero123' });
  assert.equal(a.status, 200); assert.equal(a.data.user.role, 'admin');
  assert.equal(c.status, 200); assert.equal(c.data.user.role, 'cajero');
  admin = a.data.token; cajero = c.data.token;
});

test('sin sesión no se puede consultar el menú', async () => {
  assert.equal((await call('GET', '/api/products')).status, 401);
});

test('el cajero no puede gestionar productos ni usuarios', async () => {
  assert.equal((await call('POST', '/api/products', { name: 'X', cat: 'Pizzas', price: 5 }, cajero)).status, 403);
  assert.equal((await call('GET', '/api/users', null, cajero)).status, 403);
});

test('venta en efectivo: el servidor calcula total, impuesto y cambio', async () => {
  const { data: products } = await call('GET', '/api/products', null, cajero);
  const smash = products.find(p => p.name === 'La Doble Smash');
  const r = await call('POST', '/api/sales', { items: [{ id: smash.id, qty: 2 }], method: 'cash', received: 30, type: 'Para llevar' }, cajero);
  assert.equal(r.status, 201);
  assert.equal(r.data.sub, 23); assert.equal(r.data.tax, 1.84); assert.equal(r.data.total, 24.84); assert.equal(r.data.change, 5.16);
  assert.match(r.data.id, /^FAC-\d{4}-\d+$/);
});

test('rechaza efectivo insuficiente y tarjeta 0000', async () => {
  const { data: products } = await call('GET', '/api/products', null, cajero);
  const items = [{ id: products[0].id, qty: 1 }];
  assert.equal((await call('POST', '/api/sales', { items, method: 'cash', received: 1 }, cajero)).status, 400);
  assert.equal((await call('POST', '/api/sales', { items, method: 'card', last4: '0000' }, cajero)).status, 402);
  assert.equal((await call('POST', '/api/sales', { items, method: 'card', last4: '4242' }, cajero)).status, 201);
});

test('el cajero solo ve sus propias ventas', async () => {
  const { data } = await call('GET', '/api/sales', null, cajero);
  assert.ok(data.length > 0);
  assert.ok(data.every(s => s.uname === 'Jorge López'));
});

test('el administrador crea, edita y elimina un producto', async () => {
  const c = await call('POST', '/api/products', { name: 'Batida de Fresa', cat: 'Bebidas', variant: '16 oz', price: '4.50' }, admin);
  assert.equal(c.status, 201); assert.equal(c.data.price, 4.5);
  const u = await call('PUT', `/api/products/${c.data.id}`, { ...c.data, price: 5 }, admin);
  assert.equal(u.data.price, 5);
  assert.equal((await call('DELETE', `/api/products/${c.data.id}`, null, admin)).status, 200);
});

test('el número de factura avanza con cada venta', async () => {
  const { data: products } = await call('GET', '/api/products', null, admin);
  const a = await call('POST', '/api/sales', { items: [{ id: products[1].id, qty: 1 }], method: 'card' }, admin);
  const b = await call('POST', '/api/sales', { items: [{ id: products[1].id, qty: 1 }], method: 'card' }, admin);
  assert.equal(Number(b.data.id.split('-')[2]), Number(a.data.id.split('-')[2]) + 1);
});

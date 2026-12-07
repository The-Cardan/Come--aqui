// Ventas y Factura: registra la venta, genera el número de factura y consulta el historial.
const { tx, one, all, run, getConfig, setConfig } = require('./db');
const { HttpError, r2 } = require('./http');
const { processPayment } = require('./payments');

const toDto = (v, items) => ({
  id: v.factura, dbId: v.id, order: v.numero_orden, date: v.fecha, uid: v.usuario_id, uname: v.cajero,
  type: v.tipo, note: v.nota, sub: v.subtotal, taxRate: v.tasa_impuesto, tax: v.impuesto, total: v.total,
  method: v.metodo_pago === 'efectivo' ? 'cash' : 'card', received: v.recibido, change: v.cambio,
  last4: v.tarjeta_ult4, sample: !!v.es_ejemplo,
  items: items.map(i => ({ id: i.producto_id, name: i.nombre, variant: i.presentacion, cat: i.categoria, price: i.precio, qty: i.cantidad })),
});

function withItems(rows) {
  if (!rows.length) return [];
  const ids = rows.map(r => r.id);
  const items = all(`SELECT * FROM detalle_venta WHERE venta_id IN (${ids.map(() => '?').join(',')}) ORDER BY id`, ...ids);
  return rows.map(v => toDto(v, items.filter(i => i.venta_id === v.id)));
}

/** Historial: el administrador ve todo; el cajero solo sus ventas. */
function list(user, { from } = {}) {
  const where = [], p = [];
  if (user.rol !== 'admin') { where.push('usuario_id = ?'); p.push(user.id); }
  if (from) { where.push('fecha >= ?'); p.push(from); }
  const rows = all(`SELECT * FROM ventas ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY fecha DESC LIMIT 1000`, ...p);
  return withItems(rows);
}

function get(user, invoice) {
  const v = one('SELECT * FROM ventas WHERE factura = ?', invoice);
  if (!v || (user.rol !== 'admin' && v.usuario_id !== user.id)) throw new HttpError(404, 'La venta no existe.');
  return withItems([v])[0];
}

/**
 * Registra una venta. Los precios y el impuesto se calculan en el servidor,
 * nunca se confía en los montos enviados por la interfaz.
 */
function create(user, b) {
  const lines = Array.isArray(b.items) ? b.items : [];
  if (!lines.length) throw new HttpError(400, 'La orden está vacía.');
  if (lines.length > 100) throw new HttpError(400, 'La orden tiene demasiados productos.');
  const type = b.type === 'Comer aquí' ? 'Comer aquí' : 'Para llevar';
  const note = String(b.note || '').trim().slice(0, 140);
  const method = b.method === 'card' || b.method === 'tarjeta' ? 'tarjeta' : b.method === 'cash' || b.method === 'efectivo' ? 'efectivo' : '';

  return tx(() => {
    const cfg = getConfig();
    const items = lines.map(l => {
      const qty = Number(l.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new HttpError(400, 'Cantidad inválida en la orden.');
      const p = one(`SELECT p.*, c.nombre AS categoria FROM productos p JOIN categorias c ON c.id = p.categoria_id WHERE p.id = ?`, Number(l.id));
      if (!p || !p.activo) throw new HttpError(400, 'Uno de los productos ya no está disponible. Actualiza el menú.');
      return { p, qty };
    });
    const sub = r2(items.reduce((s, i) => s + i.p.precio * i.qty, 0));
    const tax = r2(sub * cfg.tax / 100);
    const total = r2(sub + tax);
    const pay = processPayment({ method, total, received: b.received, last4: b.last4 });

    const invoice = `FAC-${new Date().getFullYear()}-${cfg.nextInvoice}`;
    const r = run(`INSERT INTO ventas (factura, numero_orden, fecha, usuario_id, cajero, tipo, nota, subtotal,
                   tasa_impuesto, impuesto, total, metodo_pago, recibido, cambio, tarjeta_ult4)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      invoice, cfg.nextOrder, new Date().toISOString(), user.id, user.nombre, type, note, sub,
      cfg.tax, tax, total, pay.method, pay.received, pay.change, pay.last4);
    const ventaId = Number(r.lastInsertRowid);
    const ins = 'INSERT INTO detalle_venta (venta_id, producto_id, nombre, presentacion, categoria, precio, cantidad) VALUES (?, ?, ?, ?, ?, ?, ?)';
    for (const { p, qty } of items) run(ins, ventaId, p.id, p.nombre, p.presentacion, p.categoria, p.precio, qty);
    setConfig('siguiente_factura', cfg.nextInvoice + 1);
    setConfig('siguiente_orden', cfg.nextOrder + 1);
    return get(user, invoice);
  });
}

const clearSamples = () => run('DELETE FROM ventas WHERE es_ejemplo = 1').changes;

module.exports = { list, get, create, clearSamples };

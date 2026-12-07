// Datos iniciales de la demostración: categorías, usuarios, menú y algunas ventas de ejemplo.
const { db, tx, one, run, setConfig } = require('./db');
const { hashPassword } = require('./auth');
const { r2 } = require('./http');

const CATEGORIES = ['Hamburguesas', 'Pizzas', 'Pollo', 'Pastas', 'Guarniciones', 'Bebidas'];
const USERS = [
  ['Ana Martínez', 'ana@comeaqui.com', 'admin123', 'admin'],
  ['Jorge López', 'jorge@comeaqui.com', 'cajero123', 'cajero'],
];
const PRODUCTS = [
  ['La Doble Smash', 'Hamburguesas', 'Regular', 11.5, 1],
  ['Bacon BBQ', 'Hamburguesas', 'Grande', 13.75, 0],
  ['Pizza Pepperoni', 'Pizzas', 'Mediana · 8 porciones', 17, 1],
  ['Pollo Crispy', 'Pollo', '3 piezas', 12.25, 0],
  ['Pasta Alfredo', 'Pastas', 'Bowl regular', 14.5, 0],
  ['Pasta con Camarones', 'Pastas', 'Bowl grande', 18.9, 1],
  ['Papas Crujientes', 'Guarniciones', 'Medianas', 4.25, 0],
  ['Aros de Cebolla', 'Guarniciones', '8 unidades', 4.75, 0],
  ['Refresco', 'Bebidas', '16 oz', 2.5, 0],
  ['Limonada Natural', 'Bebidas', '20 oz', 3.25, 0],
];

function seed({ samples = true } = {}) {
  tx(() => {
    CATEGORIES.forEach((c, i) => run('INSERT OR IGNORE INTO categorias (nombre, orden) VALUES (?, ?)', c, i + 1));
    for (const [n, e, p, r] of USERS)
      run('INSERT INTO usuarios (nombre, correo, clave_hash, rol) VALUES (?, ?, ?, ?)', n, e, hashPassword(p), r);
    for (const [n, c, v, price, pop] of PRODUCTS) {
      const cat = one('SELECT id FROM categorias WHERE nombre = ?', c);
      run('INSERT INTO productos (nombre, categoria_id, presentacion, precio, mas_pedido) VALUES (?, ?, ?, ?, ?)', n, cat.id, v, price, pop);
    }
    setConfig('nombre', 'Come Aquí');
    setConfig('lema', 'Sabor rápido, hecho bien.');
    setConfig('direccion', 'Santo Domingo, República Dominicana');
    setConfig('impuesto', 8);
    setConfig('moneda', '$');
    let order = 1043, inv = 1040;

    if (samples) {
      const prods = db.prepare('SELECT p.*, c.nombre AS categoria FROM productos p JOIN categorias c ON c.id = p.categoria_id ORDER BY p.id').all();
      const users = db.prepare('SELECT * FROM usuarios ORDER BY id').all();
      const now = Date.now();
      for (let i = 0; i < 9; i++) {
        const items = [];
        for (let j = 0; j < 1 + (i % 3); j++) items.push({ p: prods[(i * 3 + j * 4) % prods.length], qty: 1 + ((i + j) % 2) });
        const sub = r2(items.reduce((s, x) => s + x.p.precio * x.qty, 0)), tax = r2(sub * 0.08), total = r2(sub + tax);
        const u = users[i % 2], cash = i % 3 !== 1, rec = cash ? Math.ceil(total) : total;
        const r = run(`INSERT INTO ventas (factura, numero_orden, fecha, usuario_id, cajero, tipo, subtotal, tasa_impuesto,
                       impuesto, total, metodo_pago, recibido, cambio, es_ejemplo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)`,
          `FAC-${new Date().getFullYear()}-${inv++}`, order++, new Date(now - (9 - i) * 5.3 * 3600e3).toISOString(), u.id, u.nombre,
          i % 2 ? 'Comer aquí' : 'Para llevar', sub, 8, tax, total, cash ? 'efectivo' : 'tarjeta', rec, r2(rec - total));
        for (const { p, qty } of items)
          run('INSERT INTO detalle_venta (venta_id, producto_id, nombre, presentacion, categoria, precio, cantidad) VALUES (?,?,?,?,?,?,?)',
            Number(r.lastInsertRowid), p.id, p.nombre, p.presentacion, p.categoria, p.precio, qty);
      }
    }
    setConfig('siguiente_orden', order);
    setConfig('siguiente_factura', inv);
  });
}

/** Borra todo y vuelve a los datos iniciales. */
function reset() {
  db.exec(`DELETE FROM sesiones; DELETE FROM detalle_venta; DELETE FROM ventas; DELETE FROM productos;
           DELETE FROM usuarios; DELETE FROM categorias; DELETE FROM configuracion;
           DELETE FROM sqlite_sequence;`);
  seed();
}

module.exports = { seed, reset };

// Permite ejecutar: node src/seed.js --reset
if (require.main === module && process.argv.includes('--reset')) {
  require('./db').init();
  reset();
  console.log('Base de datos restablecida con los datos iniciales.');
}

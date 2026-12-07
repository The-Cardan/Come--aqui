// Gestión de Productos: catálogo del menú y categorías.
const { one, all, run } = require('./db');
const { HttpError, r2 } = require('./http');

const SELECT = `
  SELECT p.*, c.nombre AS categoria,
         COALESCE((SELECT SUM(d.cantidad) FROM detalle_venta d WHERE d.producto_id = p.id), 0) AS vendidos
  FROM productos p JOIN categorias c ON c.id = p.categoria_id`;

const toDto = p => ({
  id: p.id, name: p.nombre, cat: p.categoria, variant: p.presentacion, price: p.precio,
  popular: !!p.mas_pedido, active: !!p.activo, img: p.imagen || '', sold: p.vendidos,
});

const categories = () => all('SELECT id, nombre AS name FROM categorias ORDER BY orden, nombre');
const list = () => all(`${SELECT} ORDER BY c.orden, p.nombre`).map(toDto);
const get = id => { const p = one(`${SELECT} WHERE p.id = ?`, id); return p && toDto(p); };

function validate(b) {
  const name = String(b.name || '').trim();
  if (!name || name.length > 60) throw new HttpError(400, 'Escribe el nombre del producto (máx. 60 caracteres).');
  const price = r2(parseFloat(String(b.price).replace(',', '.')));
  if (!Number.isFinite(price) || price <= 0) throw new HttpError(400, 'Ingresa un precio válido mayor que 0.');
  const cat = one('SELECT id FROM categorias WHERE nombre = ?', String(b.cat || ''));
  if (!cat) throw new HttpError(400, 'Selecciona una categoría válida.');
  const img = String(b.img || '');
  if (img && !/^data:image\/(png|jpe?g|webp|gif);base64,/.test(img)) throw new HttpError(400, 'La imagen no es válida.');
  return {
    name, price, catId: cat.id, img: img || null,
    variant: String(b.variant || '').trim().slice(0, 40) || 'Regular',
    popular: b.popular ? 1 : 0, active: b.active === false ? 0 : 1,
  };
}

function create(b) {
  const v = validate(b);
  const r = run(`INSERT INTO productos (nombre, categoria_id, presentacion, precio, mas_pedido, activo, imagen)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`, v.name, v.catId, v.variant, v.price, v.popular, v.active, v.img);
  return get(Number(r.lastInsertRowid));
}

function update(id, b) {
  if (!one('SELECT id FROM productos WHERE id = ?', id)) throw new HttpError(404, 'El producto no existe.');
  const v = validate(b);
  run(`UPDATE productos SET nombre=?, categoria_id=?, presentacion=?, precio=?, mas_pedido=?, activo=?, imagen=? WHERE id=?`,
    v.name, v.catId, v.variant, v.price, v.popular, v.active, v.img, id);
  return get(id);
}

function remove(id) {
  const r = run('DELETE FROM productos WHERE id = ?', id);
  if (!r.changes) throw new HttpError(404, 'El producto no existe.');
}

module.exports = { categories, list, get, create, update, remove };

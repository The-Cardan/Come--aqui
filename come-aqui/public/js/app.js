// =============================================================
//  Come Aquí · Interfaz (POS)
//  Vistas: inicio de sesión, punto de venta, pago, factura,
//  productos, usuarios, historial y configuración.
// =============================================================
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const DEMO = { admin: { email: 'ana@comeaqui.com', pass: 'admin123', name: 'AM' }, cajero: { email: 'jorge@comeaqui.com', pass: 'cajero123', name: 'JL' } };

// Etiquetas de columnas para las tablas en pantallas pequeñas
new MutationObserver(() => { for (const c of document.querySelectorAll('.stack td:not([data-l])')) { let i = 0, p = c; while (p = p.previousElementSibling) i += p.colSpan; c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || ''; } }).observe(document, { childList: true, subtree: true });

/* ---------- Estado ---------- */
let db = { cfg: { cur: '$', tax: 8, name: 'Come Aquí', slogan: '', address: '', nextOrder: 1 }, cats: [], products: [], users: [], sales: [] };
let me = null, view = 'pos', cat = 'Todos', q = '', sort = 'pop', cart = [], note = '', otype = 'Para llevar', ostart = Date.now();
let pay = { m: 'cash', recv: '', last4: '', busy: false }, last = null, hr = '7', hq = '', demoPick = null, remember = true;

const fmt = n => db.cfg.cur + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ini = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const P = id => db.products.find(p => p.id === id);
const CATS = () => db.cats.map(c => c.name);
const isAdmin = () => me && me.role === 'admin';
const pic = (p, k = '') => p.img ? `<img src="${esc(p.img)}" alt="">` : art(p.cat, k + p.id);

const NAV = [['pos', 'Punto de venta', 'M4 6h16v12H4zM4 10h16M8 14h3', 0], ['productos', 'Productos', 'M12 3l8 4-8 4-8-4zM4 12l8 4 8-4M4 17l8 4 8-4', 1], ['usuarios', 'Usuarios', 'M9 8a3 3 0 1 0 0 .1M3 20a6 6 0 0 1 12 0M16 4a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6', 1], ['historial', 'Historial de ventas', 'M4 20V10M10 20V4M16 20v-8M22 20H2', 0], ['config', 'Configuración', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l2-1-1-3-2 .3-1.4-1.4.3-2-3-1-1 2h-2l-1-2-3 1 .3 2L5.8 8.3 4 8l-1 3 2 1v2l-2 1 1 3 2-.3 1.4 1.4-.3 2 3 1 1-2h2l1 2 3-1-.3-2 1.4-1.4 2 .3 1-3-2-1z', 1]];
const ico = d => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

const toast = (m, k = '') => { const t = document.createElement('div'); t.className = 'toast ' + k; t.textContent = m; $('#toasts').append(t); setTimeout(() => t.remove(), 3200); };
const fail = e => toast(e.message || String(e), 'bad');
const modal = (h, wide) => { $('#modal').innerHTML = h ? `<div class="modal" data-a="scrim"><div class="mbox ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${h}</div></div>` : ''; const f = $('#modal input:not([type=hidden]):not([type=checkbox]):not([type=file])'); if (f) f.focus(); };
const mhd = (eb, t) => `<div class="mhd"><div>${eb ? `<p class="eb">${eb}</p>` : ''}<h2>${t}</h2></div><button class="xb" data-a="close" aria-label="Cerrar"><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`;
let askYes = null;
const ask = (t, msg, label, fn) => { askYes = fn; modal(mhd('', esc(t)) + `<p style="margin:0 0 18px;color:var(--mute)">${esc(msg)}</p><div class="acts"><button class="btn" data-a="close">Cancelar</button><button class="btn cta" style="background:var(--bad);border-color:var(--bad)" data-a="yes">${esc(label)}</button></div>`); };
const busyBtn = (b, on, txt) => { if (!b) return; b.disabled = on; if (on) { b.dataset.t = b.innerHTML; b.innerHTML = `<span class="spin"></span> ${txt || 'Guardando…'}`; } else if (b.dataset.t) b.innerHTML = b.dataset.t; };

/* ---------- Carga de datos desde el servidor ---------- */
async function loadAll() {
  const [cfg, cats, products, sales] = await Promise.all([API.config(), API.categories(), API.products(), API.sales()]);
  Object.assign(db, { cfg, cats, products, sales });
  db.users = isAdmin() ? await API.users() : [];
}
const refresh = {
  products: async () => { db.products = await API.products(); },
  sales: async () => { db.sales = await API.sales(); },
  cfg: async () => { db.cfg = await API.config(); },
  users: async () => { db.users = isAdmin() ? await API.users() : []; },
};

/* ---------- Inicio de sesión ---------- */
function showLogin(msg) {
  $('#boot')?.remove();
  me = null; modal('');
  $('#app').classList.add('hide'); $('#login').classList.remove('hide');
  $('#heroart').outerHTML = `<svg class="hero" id="heroart" viewBox="0 0 200 120">${DR.Hamburguesas}</svg>`;
  $('#lerr').textContent = msg || '';
  renderDemos();
}
function renderDemos() {
  $('#demos').innerHTML = [['admin', 'Administrador', 'Acceso completo'], ['cajero', 'Cajero', 'Ventas y facturación']].map(([r, t, s]) =>
    `<button type="button" class="demo ${demoPick === r ? 'on' : ''}" data-a="demo" data-v="${r}"><span class="av">${DEMO[r].name}</span><span><b>${t}</b><small>${s}</small></span></button>`).join('');
}
async function doLogin(email, pass, rem) {
  const { token, user } = await API.login(email, pass, rem);
  Token.set(token, rem); remember = rem; me = user; view = 'pos';
  await loadAll();
  showApp();
}
API.onUnauthorized(msg => { if (me) { Token.clear(); showLogin(msg || 'Tu sesión expiró. Inicia sesión de nuevo.'); } });

/* ---------- Estructura de la app ---------- */
function showApp() {
  $('#boot')?.remove();
  $('#login').classList.add('hide'); $('#app').classList.remove('hide');
  $('#meav').textContent = ini(me.name); $('#mename').textContent = me.name; $('#merole').textContent = isAdmin() ? 'Administrador' : 'Cajero';
  $('#dva').classList.toggle('on', isAdmin()); $('#dvc').classList.toggle('on', !isAdmin());
  render();
}
function render() {
  const item = NAV.find(n => n[0] === view); if (item && item[3] && !isAdmin()) view = 'pos';
  $('#nav').innerHTML = NAV.filter(n => !n[3] || isAdmin()).map(([k, t, d]) => `<button data-a="nav" data-v="${k}" class="${view === k || (view === 'done' && k === 'pos') ? 'on' : ''}">${ico(d)}<span>${t}</span></button>`).join('');
  document.body.classList.remove('co');
  ({ pos: vPos, done: vDone, productos: vProd, usuarios: vUsers, historial: vHist, config: vCfg })[view]();
  window.scrollTo(0, 0);
}

/* ---------- Punto de venta ---------- */
function vPos() {
  const date = new Date().toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#view').innerHTML = `<div class="pos"><section class="menu">
  <header class="mh"><div><p class="date">${date}</p><h1>¿Qué vamos a servir hoy?</h1></div>
  <label class="search"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input class="inp" id="q" type="search" placeholder="Buscar en el menú…" value="${esc(q)}" aria-label="Buscar en el menú"></label></header>
  <div class="chips" id="chips"></div>
  <div class="lh"><div><h2 id="lt"></h2><p id="lc"></p></div><label>Ordenar: <select id="sort"><option value="pop">Más populares</option><option value="az">Nombre A–Z</option><option value="lo">Precio: menor a mayor</option><option value="hi">Precio: mayor a menor</option></select></label></div>
  <div class="grid" id="grid"></div></section>
  <div class="scrim" data-a="cartx"></div><aside class="order" id="order" aria-label="Orden actual"></aside>
  <button class="btn cta cartbar" data-a="carto" id="cartbar"></button></div>`;
  $('#sort').value = sort; renderMenu(); renderOrder();
}
function renderMenu() {
  const act = db.products.filter(p => p.active);
  cart = cart.filter(c => act.some(p => p.id === c.id));
  $('#chips').innerHTML = ['Todos', ...CATS()].map(c => { const n = c === 'Todos' ? act.length : act.filter(p => p.cat === c).length; return `<button class="chip ${cat === c ? 'on' : ''}" data-a="cat" data-v="${esc(c)}" aria-pressed="${cat === c}">${esc(c)}<i>${n}</i></button>`; }).join('');
  const qq = q.trim().toLowerCase();
  const list = act.filter(p => (cat === 'Todos' || p.cat === cat) && (!qq || (p.name + ' ' + p.cat + ' ' + p.variant).toLowerCase().includes(qq)));
  list.sort({ pop: (a, b) => (b.popular - a.popular) || (b.sold - a.sold), az: (a, b) => a.name.localeCompare(b.name), lo: (a, b) => a.price - b.price, hi: (a, b) => b.price - a.price }[sort]);
  $('#lt').textContent = cat === 'Todos' ? 'Todo el menú' : cat; $('#lc').textContent = list.length + (list.length === 1 ? ' producto disponible' : ' productos disponibles');
  $('#grid').innerHTML = list.length ? list.map(p => { const c = cart.find(x => x.id === p.id); return `<button class="pc ${c ? 'on' : ''}" data-a="add" data-v="${p.id}" aria-label="Agregar ${esc(p.name)}, ${fmt(p.price)}"><span class="ph">${pic(p)}${p.popular ? '<span class="tag">Más pedido</span>' : ''}${c ? `<span class="qb">${c.qty}</span>` : ''}</span><span class="pbd"><span class="pcat">${esc(p.cat)}</span><h3>${esc(p.name)}</h3><span class="var">${esc(p.variant)}</span><span class="pf"><b>${fmt(p.price)}</b><span class="addb">${c ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 5 5 9-10"/></svg>' : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>'}</span></span></span></button>`; }).join('') : `<div class="empty" style="grid-column:1/-1"><b>No encontramos productos</b><br>Prueba con otra búsqueda o categoría.</div>`;
}
const totals = () => { const lines = cart.map(c => ({ ...c, p: P(c.id) })).filter(c => c.p); const sub = r2(lines.reduce((s, c) => s + c.p.price * c.qty, 0)), tax = r2(sub * db.cfg.tax / 100); return { lines, sub, tax, total: r2(sub + tax), n: lines.reduce((s, c) => s + c.qty, 0) }; };
function renderOrder() {
  const t = totals();
  $('#order').innerHTML = `<div class="oh"><button class="xb x" data-a="cartx" aria-label="Cerrar orden"><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6 6 18"/></svg></button><p class="eb">Orden actual</p><h2>Mesa rápida <span>#${db.cfg.nextOrder}</span></h2>
  <div class="seg">${['Para llevar', 'Comer aquí'].map(o => `<button data-a="otype" data-v="${o}" class="${otype === o ? 'on' : ''}" aria-pressed="${otype === o}">${o}</button>`).join('')}<span class="tm" id="otm" title="Tiempo de la orden"></span></div></div>
  <div class="items">${t.lines.length ? t.lines.map(c => `<div class="li"><span class="th">${pic(c.p, 'o')}</span><div><b>${esc(c.p.name)}</b><small>${esc(c.p.variant)}</small><div class="qty"><button data-a="dec" data-v="${c.id}" aria-label="Disminuir">−</button><span>${c.qty}</span><button data-a="inc" data-v="${c.id}" aria-label="Aumentar">+</button></div></div><div class="lr"><button class="tr" data-a="del" data-v="${c.id}" aria-label="Eliminar ${esc(c.p.name)}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button><b>${fmt(c.p.price * c.qty)}</b></div></div>`).join('') : `<div class="oempty"><svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 4h2l2 12h11l2-8H6"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg><p><b style="color:var(--ink)">La orden está vacía</b><br>Toca un producto del menú para agregarlo.</p></div>`}</div>
  <div class="of"><label class="note"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg><input id="note" placeholder="Agregar nota a la orden" value="${esc(note)}" maxlength="140" aria-label="Nota de la orden"></label>
  <dl class="tot"><dt>Subtotal</dt><dd>${fmt(t.sub)}</dd><dt>Impuesto (${db.cfg.tax}%)</dt><dd>${fmt(t.tax)}</dd><dt class="gt">Total</dt><dd class="gt">${fmt(t.total)}</dd></dl>
  <button class="btn cta" data-a="pay" ${t.n ? '' : 'disabled'}><span>Continuar al pago</span><span>${fmt(t.total)} ›</span></button></div>`;
  const cb = $('#cartbar'); if (cb) cb.innerHTML = `<span>Ver orden${t.n ? ' (' + t.n + ')' : ''}</span><span>${fmt(t.total)} ›</span>`;
  tick();
}
const tick = () => { const e = $('#otm'); if (!e) return; const s = Math.floor((Date.now() - ostart) / 1000); e.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
setInterval(tick, 1000);
const resetOrder = () => { cart = []; note = ''; otype = 'Para llevar'; ostart = Date.now(); };

/* ---------- Pago ---------- */
function openPay() { pay = { m: 'cash', recv: '', last4: '', busy: false }; renderPay(); }
function renderPay() {
  const t = totals(), T = t.total;
  const qs = [...new Set([T, Math.ceil(T), Math.ceil(T / 10) * 10, Math.ceil(T / 50) * 50, Math.ceil(T / 100) * 100])].filter(v => v >= T).slice(0, 3);
  modal(mhd('Finalizar venta', 'Selecciona el método de pago') + `<div class="big"><p>Total a cobrar</p><strong>${fmt(T)}</strong><p>${t.n} artículo${t.n > 1 ? 's' : ''} · Impuestos incluidos</p></div>
  <div class="pms"><button class="pm ${pay.m === 'cash' ? 'on' : ''}" data-a="pm" data-v="cash"><span class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg></span><span><b>Efectivo</b><small>Registra el monto recibido</small></span></button>
  <button class="pm ${pay.m === 'card' ? 'on' : ''}" data-a="pm" data-v="card"><span class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg></span><span><b>Tarjeta</b><small>Pago simulado para demo</small></span></button></div>
  ${pay.m === 'cash' ? `<div class="pbox"><label class="fld" style="margin-bottom:0">Monto recibido<span class="money"><span>${esc(db.cfg.cur)}</span><input class="inp" id="recv" inputmode="decimal" placeholder="0.00" value="${esc(pay.recv)}"></span></label>
  <div class="quick">${qs.map(v => `<button data-a="quick" data-v="${v}">${v === T ? 'Exacto' : fmt(v)}</button>`).join('')}</div><div class="chg" id="chg"></div></div>`
    : `<div class="pbox"><label class="fld" style="margin-bottom:6px">Últimos 4 dígitos (opcional)<input class="inp" id="last4" inputmode="numeric" maxlength="4" placeholder="1234" value="${esc(pay.last4)}"></label><small style="color:var(--mute)">El cobro es simulado: no se procesa ningún pago real. Usa 0000 para simular un rechazo.</small></div>`}
  <button class="btn cta" style="width:100%;min-height:52px" data-a="confirm" id="cbtn" ${pay.busy ? 'disabled' : ''}>${pay.busy ? '<span class="spin"></span> Procesando pago…' : `Confirmar pago de ${fmt(T)}`}</button>`);
  updChange();
}
function updChange() {
  const e = $('#chg'); if (!e) return; const T = totals().total, v = parseFloat(String(pay.recv).replace(',', '.'));
  if (!pay.recv) { e.innerHTML = `<span>Cambio a devolver</span><b>${fmt(0)}</b>`; return; }
  if (isNaN(v) || v < T) { e.innerHTML = `<span>Falta por cobrar</span><b class="no">${fmt(isNaN(v) ? T : T - v)}</b>`; return; }
  e.innerHTML = `<span>Cambio a devolver</span><b>${fmt(v - T)}</b>`;
}
async function confirmPay() {
  if (pay.busy) return; const t = totals(); if (!t.n) { modal(''); return; }
  if (pay.m === 'cash') { const v = parseFloat(String(pay.recv).replace(',', '.')); if (isNaN(v) || v < t.total) { toast('El monto recibido no cubre el total.', 'bad'); $('#recv')?.focus(); return; } }
  pay.busy = true; renderPay();
  try {
    if (pay.m === 'card') await new Promise(r => setTimeout(r, 1200)); // simulación del terminal
    const sale = await API.createSale({ items: cart.map(c => ({ id: c.id, qty: c.qty })), note: note.trim(), type: otype, method: pay.m, received: pay.recv, last4: pay.last4 });
    last = sale; resetOrder(); pay.busy = false; modal('');
    await Promise.all([refresh.cfg(), refresh.products()]).catch(() => {});
    view = 'done'; render();
  } catch (e) {
    pay.busy = false; renderPay(); fail(e);
    if (e.status === 400 && /disponible/.test(e.message)) { await refresh.products().catch(() => {}); renderMenu(); renderOrder(); }
  }
}

/* ---------- Factura ---------- */
const when = iso => new Date(iso).toLocaleString('es-DO', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function receipt(s) {
  return `<div class="rc"><div class="rch"><span class="logo" style="width:40px;height:40px"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M4 19h16M5 16a7 7 0 0 1 14 0zM12 6V4M10 4h4"/></svg></span><b>${esc(db.cfg.name.toUpperCase())}</b><small>${esc(db.cfg.slogan)}<br>${esc(db.cfg.address)}</small></div>
  <dl class="kv"><dt>Factura</dt><dd>#${esc(s.id)}</dd><dt>Orden</dt><dd>#${esc(s.order)} · ${esc(s.type)}</dd><dt>Fecha</dt><dd>${when(s.date)}</dd><dt>Cajero</dt><dd>${esc(s.uname)}</dd></dl>
  <div class="rl">${s.items.map(i => `<div class="ri"><span class="q">${i.qty}×</span><span>${esc(i.name)}<small>${esc(i.variant)}</small></span><span class="p">${fmt(i.price * i.qty)}</span></div>`).join('')}</div>
  ${s.note ? `<p style="margin:10px 0 0;font-size:13px;color:var(--mute)">Nota: ${esc(s.note)}</p>` : ''}
  <dl class="tot" style="margin-top:12px"><dt>Subtotal</dt><dd>${fmt(s.sub)}</dd><dt>Impuesto (${s.taxRate}%)</dt><dd>${fmt(s.tax)}</dd><dt class="gt">Total</dt><dd class="gt">${fmt(s.total)}</dd>
  ${s.method === 'cash' ? `<dt>Recibido</dt><dd>${fmt(s.received)}</dd><dt>Cambio</dt><dd>${fmt(s.change)}</dd>` : ''}</dl>
  <div class="paid"><span>Pagado con ${s.method === 'cash' ? 'efectivo' : 'tarjeta' + (s.last4 ? ' ···· ' + esc(s.last4) : '')}</span><span>✓ PAGADO</span></div></div>`;
}
const receiptText = s => [db.cfg.name.toUpperCase(), db.cfg.slogan, '', 'Factura: #' + s.id, 'Orden: #' + s.order + ' · ' + s.type, 'Fecha: ' + when(s.date), 'Cajero: ' + s.uname, '----------------------------', ...s.items.map(i => `${i.qty}x ${i.name} (${i.variant})  ${fmt(i.price * i.qty)}`), '----------------------------', 'Subtotal: ' + fmt(s.sub), `Impuesto (${s.taxRate}%): ` + fmt(s.tax), 'TOTAL: ' + fmt(s.total), ...(s.method === 'cash' ? ['Recibido: ' + fmt(s.received), 'Cambio: ' + fmt(s.change)] : []), 'Pagado con ' + (s.method === 'cash' ? 'efectivo' : 'tarjeta')].join('\n');
function printReceipt(s) {
  const w = document.createElement('div'); w.id = 'printarea'; w.innerHTML = receipt(s); document.body.append(w);
  window.print(); setTimeout(() => w.remove(), 500);
}
function vDone() {
  if (!last) { view = 'pos'; return render(); }
  $('#view').innerHTML = `<div class="done"><div class="okc"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="m5 12 5 5 9-10"/></svg></div><h1>¡Venta completada!</h1><p>La factura se generó correctamente.</p>${receipt(last)}
  <div class="acts"><button class="btn" data-a="print" data-v="${esc(last.id)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/></svg>Imprimir factura</button><button class="btn cta" data-a="newsale">Nueva venta ›</button></div>
  <button class="link" data-a="copy" data-v="${esc(last.id)}" style="margin-top:6px">Copiar factura como texto</button></div>`;
}
const findSale = id => (last && last.id === id ? last : db.sales.find(x => x.id === id));

/* ---------- Productos (administrador) ---------- */
function vProd() {
  $('#view').innerHTML = `<div class="vw"><div class="vh"><div><h1>Productos</h1><p>${db.products.length} productos · ${db.products.filter(p => p.active).length} visibles en el menú</p></div><button class="btn cta" data-a="pnew">+ Nuevo producto</button></div>
  <div class="panel"><table class="stack"><thead><tr><th>Producto</th><th>Categoría</th><th class="n">Precio</th><th class="n">Vendidos</th><th>Estado</th><th class="n">Acciones</th></tr></thead><tbody>
  ${db.products.map(p => `<tr><td><div class="pn"><span class="th">${pic(p, 't')}</span><span><b>${esc(p.name)}</b><small>${esc(p.variant)}${p.popular ? ' · <span class="pill or">Más pedido</span>' : ''}</small></span></div></td><td>${esc(p.cat)}</td><td class="n"><b>${fmt(p.price)}</b></td><td class="n">${p.sold}</td><td><span class="pill ${p.active ? 'ok' : 'bad'}">${p.active ? 'Activo' : 'Oculto'}</span></td><td class="n"><button class="ib" data-a="pedit" data-v="${p.id}" aria-label="Editar ${esc(p.name)}">${ico('M4 20h4L19 9l-4-4L4 16z')}</button> <button class="ib d" data-a="pdel" data-v="${p.id}" aria-label="Eliminar ${esc(p.name)}">${ico('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13')}</button></td></tr>`).join('')}
  </tbody></table></div></div>`;
}
let editImg = null;
function prodForm(id) {
  const p = P(id) || { name: '', cat: CATS()[0], variant: '', price: '', popular: false, active: true, img: '' }; editImg = p.img || '';
  modal(mhd(id ? 'Editar producto' : 'Nuevo producto', id ? esc(p.name) : 'Agregar al menú') + `<form id="pf" data-v="${id || ''}" novalidate>
  <div class="photo"><span class="th" id="pimg">${pic({ ...p, id: 'f' })}</span><label class="btn" style="cursor:pointer">Subir foto<input type="file" accept="image/png,image/jpeg,image/webp" id="pfile" class="hide"></label>${p.img ? '<button type="button" class="link" data-a="pnoimg">Quitar foto</button>' : ''}</div>
  <label class="fld">Nombre<input class="inp" name="name" value="${esc(p.name)}" required maxlength="60"></label>
  <div class="g2"><label class="fld">Categoría<select class="inp" name="cat">${CATS().map(c => `<option ${c === p.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
  <label class="fld">Precio (${esc(db.cfg.cur)})<input class="inp" name="price" inputmode="decimal" value="${p.price}" required></label></div>
  <label class="fld">Presentación<input class="inp" name="variant" value="${esc(p.variant)}" placeholder="Regular, Grande, 16 oz…" maxlength="40"></label>
  <label class="chk"><input type="checkbox" name="popular" ${p.popular ? 'checked' : ''}> Marcar como “Más pedido”</label>
  <label class="chk"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Visible en el punto de venta</label>
  <p class="err" id="perr"></p><div class="acts"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn cta">Guardar</button></div></form>`);
}

/* ---------- Usuarios (administrador) ---------- */
function vUsers() {
  $('#view').innerHTML = `<div class="vw"><div class="vh"><div><h1>Usuarios</h1><p>Gestiona quién puede acceder al sistema y con qué permisos.</p></div><button class="btn cta" data-a="unew">+ Nuevo usuario</button></div>
  <div class="panel"><table class="stack"><thead><tr><th>Usuario</th><th>Rol</th><th class="n">Ventas</th><th>Estado</th><th class="n">Acciones</th></tr></thead><tbody>
  ${db.users.map(u => `<tr><td><div class="pn"><span class="av">${esc(ini(u.name))}</span><span><b>${esc(u.name)}${u.id === me.id ? ' (tú)' : ''}</b><small>${esc(u.email)}</small></span></div></td><td><span class="pill ${u.role === 'admin' ? 'or' : ''}">${u.role === 'admin' ? 'Administrador' : 'Cajero'}</span></td><td class="n">${u.sales}</td><td><span class="pill ${u.active ? 'ok' : 'bad'}">${u.active ? 'Activo' : 'Inactivo'}</span></td><td class="n"><button class="ib" data-a="uedit" data-v="${u.id}" aria-label="Editar ${esc(u.name)}">${ico('M4 20h4L19 9l-4-4L4 16z')}</button></td></tr>`).join('')}
  </tbody></table></div>
  <p class="sample">Permisos: el administrador accede a todo; el cajero solo a Punto de venta y a su propio historial. Las contraseñas se guardan cifradas.</p></div>`;
}
function userForm(id) {
  const u = db.users.find(x => x.id === id) || { name: '', email: '', role: 'cajero', active: true }; const self = id === me.id;
  modal(mhd(id ? 'Editar usuario' : 'Nuevo usuario', id ? esc(u.name) : 'Agregar acceso') + `<form id="uf" data-v="${id || ''}" novalidate>
  <label class="fld">Nombre completo<input class="inp" name="name" value="${esc(u.name)}" maxlength="60"></label>
  <label class="fld">Correo electrónico<input class="inp" name="email" type="email" value="${esc(u.email)}"></label>
  <label class="fld">${id ? 'Nueva contraseña (déjala vacía para no cambiarla)' : 'Contraseña'}<input class="inp" name="pass" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres"></label>
  <div class="g2"><label class="fld">Rol<select class="inp" name="role" ${self ? 'disabled' : ''}><option value="cajero" ${u.role === 'cajero' ? 'selected' : ''}>Cajero</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Administrador</option></select></label>
  <label class="chk" style="margin-top:20px"><input type="checkbox" name="active" ${u.active ? 'checked' : ''} ${self ? 'disabled' : ''}> Usuario activo</label></div>
  ${self ? '<p class="sample" style="margin-top:-6px">No puedes cambiar tu propio rol ni desactivarte.</p>' : ''}
  <p class="err" id="uerr"></p><div class="acts"><button type="button" class="btn" data-a="close">Cancelar</button><button class="btn cta">Guardar</button></div></form>`);
}

/* ---------- Historial ---------- */
function vHist() {
  const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const from = { hoy: start, '7': start - 6 * 864e5, todo: 0 }[hr];
  let list = db.sales.filter(s => new Date(s.date).getTime() >= from);
  const qq = hq.trim().toLowerCase(); if (qq) list = list.filter(s => (s.id + ' ' + s.uname + ' ' + s.items.map(i => i.name).join(' ')).toLowerCase().includes(qq));
  const tot = r2(list.reduce((s, x) => s + x.total, 0)), cash = r2(list.filter(s => s.method === 'cash').reduce((s, x) => s + x.total, 0));
  const top = {}; for (const s of list) for (const i of s.items) top[i.name] = (top[i.name] || 0) + i.qty;
  const tops = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = tops[0]?.[1] || 1;
  $('#view').innerHTML = `<div class="vw"><div class="vh"><div><h1>Historial de ventas</h1><p>${isAdmin() ? 'Todas las ventas del restaurante.' : 'Tus ventas registradas.'}</p></div>
  <div class="tools"><div class="seg" style="margin:0">${[['hoy', 'Hoy'], ['7', '7 días'], ['todo', 'Todo']].map(([k, t]) => `<button data-a="hr" data-v="${k}" class="${hr === k ? 'on' : ''}">${t}</button>`).join('')}</div><input class="inp" id="hq" type="search" placeholder="Buscar factura, cajero…" value="${esc(hq)}" style="width:220px" aria-label="Buscar ventas"></div></div>
  <div class="kpis"><div class="kpi"><p>Total vendido</p><b>${fmt(tot)}</b><small>${list.length} factura${list.length === 1 ? '' : 's'}</small></div><div class="kpi"><p>Ticket promedio</p><b>${fmt(list.length ? tot / list.length : 0)}</b><small>por venta</small></div><div class="kpi"><p>Efectivo</p><b>${fmt(cash)}</b><small>${tot ? Math.round(cash / tot * 100) : 0}% del total</small></div><div class="kpi"><p>Tarjeta</p><b>${fmt(r2(tot - cash))}</b><small>${tot ? 100 - Math.round(cash / tot * 100) : 0}% del total</small></div></div>
  <div class="two"><div class="panel">${list.length ? `<table class="stack"><thead><tr><th>Factura</th><th>Fecha</th><th>Cajero</th><th>Pago</th><th class="n">Total</th></tr></thead><tbody>${list.map(s => `<tr class="click" data-a="sale" data-v="${esc(s.id)}" tabindex="0"><td style="white-space:nowrap"><b>#${esc(s.id)}</b></td><td style="white-space:nowrap">${when(s.date)}</td><td>${esc(s.uname)}</td><td><span class="pill ${s.method === 'cash' ? 'ok' : 'or'}">${s.method === 'cash' ? 'Efectivo' : 'Tarjeta'}</span></td><td class="n"><b>${fmt(s.total)}</b></td></tr>`).join('')}</tbody></table>` : `<div class="empty" style="border:0">No hay ventas en este período.</div>`}</div>
  <div class="panel"><h2 class="ptitle">Más vendidos</h2><div class="bars">${tops.length ? tops.map(([n, v]) => `<div class="bar"><div><b>${esc(n)}</b><span>${v} u.</span></div><i><em style="width:${v / mx * 100}%"></em></i></div>`).join('') : '<p style="color:var(--mute);margin:0">Sin datos todavía.</p>'}</div></div></div>
  ${db.sales.some(s => s.sample) ? '<p class="sample">Incluye ventas de ejemplo para la demostración; el administrador puede borrarlas en Configuración.</p>' : ''}</div>`;
}

/* ---------- Configuración ---------- */
function vCfg() {
  const c = db.cfg;
  $('#view').innerHTML = `<div class="vw"><div class="vh"><div><h1>Configuración</h1><p>Datos del negocio que aparecen en la factura y en el cobro.</p></div></div>
  <form class="panel cfg" id="cf" novalidate><label class="fld">Nombre del negocio<input class="inp" name="name" value="${esc(c.name)}" maxlength="40"></label>
  <label class="fld">Lema<input class="inp" name="slogan" value="${esc(c.slogan)}" maxlength="60"></label>
  <label class="fld">Dirección<input class="inp" name="address" value="${esc(c.address)}" maxlength="80"></label>
  <div class="g2"><label class="fld">Impuesto (%)<input class="inp" name="tax" inputmode="decimal" value="${c.tax}"></label><label class="fld">Símbolo de moneda<input class="inp" name="cur" value="${esc(c.cur)}" maxlength="4"></label></div>
  <p class="err" id="cerr"></p><button class="btn cta">Guardar cambios</button></form>
  <div class="panel cfg" style="margin-top:18px"><h2 style="font-size:17px">Datos de la demostración</h2><p style="color:var(--mute);margin:6px 0 14px">Los datos se guardan en la base de datos del servidor. Puedes quitar las ventas de ejemplo o restablecer todo a los datos iniciales.</p>
  <div class="tools"><button class="btn" data-a="clrsample">Borrar ventas de ejemplo</button><button class="btn" style="color:var(--bad)" data-a="reset">Restablecer todo</button></div></div></div>`;
}

/* ---------- Acciones ---------- */
const A = {
  demo: v => { demoPick = v; $('#le').value = DEMO[v].email; $('#lp').value = DEMO[v].pass; $('#lerr').textContent = ''; renderDemos(); },
  forgot: () => toast('Pide al administrador que restablezca tu contraseña desde Usuarios.'),
  logout: async () => { try { await API.logout(); } catch { /* */ } Token.clear(); resetOrder(); $('#lp').value = ''; showLogin(); },
  switch: async v => { if ((v === 'admin') === isAdmin()) return; try { await API.logout().catch(() => {}); await doLogin(DEMO[v].email, DEMO[v].pass, remember); toast('Ahora como ' + (v === 'admin' ? 'Administrador' : 'Cajero') + ': ' + me.name); } catch (e) { fail(e); } },
  nav: async v => { view = v; render(); try { if (v === 'historial') { await refresh.sales(); if (view === 'historial') vHist(); } if (v === 'usuarios') { await refresh.users(); if (view === 'usuarios') vUsers(); } } catch (e) { fail(e); } },
  cat: v => { cat = v; renderMenu(); },
  add: v => { v = Number(v); const c = cart.find(x => x.id === v); if (c) { if (c.qty >= 99) return; c.qty++; } else cart.push({ id: v, qty: 1 }); renderMenu(); renderOrder(); },
  inc: v => A.add(v),
  dec: v => { v = Number(v); const c = cart.find(x => x.id === v); if (!c) return; c.qty--; if (c.qty < 1) cart = cart.filter(x => x !== c); renderMenu(); renderOrder(); },
  del: v => { v = Number(v); cart = cart.filter(x => x.id !== v); renderMenu(); renderOrder(); toast('Producto eliminado de la orden'); },
  otype: v => { otype = v; renderOrder(); },
  carto: () => document.body.classList.add('co'), cartx: () => document.body.classList.remove('co'),
  pay: () => { if (!totals().n) return toast('Agrega al menos un producto.', 'bad'); openPay(); },
  pm: v => { if (pay.busy) return; pay.m = v; renderPay(); },
  quick: v => { pay.recv = Number(v).toFixed(2); const i = $('#recv'); if (i) i.value = pay.recv; updChange(); },
  confirm: confirmPay,
  newsale: () => { last = null; view = 'pos'; render(); },
  print: v => { const s = findSale(v); if (s) printReceipt(s); },
  copy: v => { const s = findSale(v); if (!s) return; try { navigator.clipboard.writeText(receiptText(s)).then(() => toast('Factura copiada al portapapeles', 'ok'), () => toast('No se pudo copiar', 'bad')); } catch { toast('No se pudo copiar', 'bad'); } },
  close: () => { if (!pay.busy) modal(''); },
  scrim: (v, b, e) => { if (e.target === b && !pay.busy) modal(''); },
  yes: () => { const f = askYes; askYes = null; modal(''); f && f(); },
  pnew: () => prodForm(), pedit: v => prodForm(Number(v)),
  pdel: v => { const p = P(Number(v)); if (!p) return; ask('¿Eliminar “' + p.name + '”?', 'Dejará de aparecer en el menú. Las facturas anteriores se conservan.', 'Eliminar', async () => { try { await API.deleteProduct(p.id); await refresh.products(); render(); toast('Producto eliminado', 'ok'); } catch (e) { fail(e); } }); },
  pnoimg: () => { editImg = ''; const f = $('#pf'); $('#pimg').innerHTML = art(f.cat.value, 'f'); },
  unew: () => userForm(), uedit: v => userForm(Number(v)),
  hr: v => { hr = v; vHist(); },
  sale: v => { const s = findSale(v); if (s) modal(mhd('Detalle de venta', 'Factura #' + esc(s.id)) + receipt(s) + `<div class="acts"><button class="btn" data-a="print" data-v="${esc(s.id)}">Imprimir</button><button class="btn cta" data-a="close">Cerrar</button></div>`, 1); },
  clrsample: () => ask('¿Borrar ventas de ejemplo?', 'Se quitarán solo las ventas de demostración; las ventas reales se conservan.', 'Borrar', async () => { try { const r = await API.clearSamples(); await Promise.all([refresh.sales(), refresh.products()]); toast(`${r.deleted} ventas de ejemplo borradas`, 'ok'); } catch (e) { fail(e); } }),
  reset: () => ask('¿Restablecer todo?', 'Se borrarán todas las ventas, productos y usuarios creados y se volverá a los datos iniciales. Tendrás que iniciar sesión de nuevo.', 'Restablecer', async () => { try { await API.reset(); Token.clear(); resetOrder(); showLogin(); toast('Datos restablecidos. Inicia sesión de nuevo.', 'ok'); } catch (e) { fail(e); } }),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const f = A[b.dataset.a]; if (f) f(b.dataset.v, b, e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#modal').innerHTML) A.close(); else document.body.classList.remove('co'); }
  if (e.key === 'Enter' && e.target.matches('tr[data-a]')) e.target.click();
  if (e.key === 'Enter' && e.target.id === 'recv') confirmPay();
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { q = t.value; renderMenu(); }
  else if (t.id === 'note') note = t.value;
  else if (t.id === 'recv') { pay.recv = t.value; updChange(); }
  else if (t.id === 'last4') pay.last4 = t.value;
  else if (t.id === 'hq') { hq = t.value; const pos = t.selectionStart; vHist(); const n = $('#hq'); n.focus(); n.setSelectionRange(pos, pos); }
  else if (t.id === 'le' || t.id === 'lp') $('#lerr').textContent = '';
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'sort') { sort = t.value; renderMenu(); }
  if (t.id === 'pfile' && t.files[0]) {
    const fr = new FileReader();
    fr.onload = () => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), s = Math.min(1, 480 / Math.max(im.width, im.height)); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); editImg = c.toDataURL('image/jpeg', 0.82); $('#pimg').innerHTML = `<img src="${editImg}" alt="">`; }; im.onerror = () => toast('No se pudo leer la imagen.', 'bad'); im.src = fr.result; };
    fr.readAsDataURL(t.files[0]);
  }
  if (t.name === 'cat' && t.closest('#pf') && !editImg) $('#pimg').innerHTML = art(t.value, 'f');
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f)), btn = f.querySelector('button.cta');
  if (f.id === 'lf') {
    const em = $('#le').value.trim(), pw = $('#lp').value;
    if (!em || !pw) { $('#lerr').textContent = 'Completa el correo y la contraseña.'; (em ? $('#lp') : $('#le')).focus(); return; }
    busyBtn(btn, true, 'Validando…');
    try { await doLogin(em, pw, $('#lrem').checked); toast('Bienvenido, ' + me.name.split(' ')[0], 'ok'); }
    catch (err) { $('#lerr').textContent = err.message; }
    finally { busyBtn(btn, false); }
    return;
  }
  busyBtn(btn, true);
  try {
    if (f.id === 'pf') {
      const id = Number(f.dataset.v) || null, body = { name: d.name, cat: d.cat, variant: d.variant, price: d.price, popular: !!d.popular, active: !!d.active, img: editImg };
      if (id) await API.updateProduct(id, body); else await API.createProduct(body);
      await refresh.products(); modal(''); render(); toast(id ? 'Producto actualizado' : 'Producto agregado al menú', 'ok');
    }
    if (f.id === 'uf') {
      const id = Number(f.dataset.v) || null, body = { name: d.name, email: d.email, pass: d.pass, role: d.role, active: !!d.active };
      const u = id ? await API.updateUser(id, body) : await API.createUser(body);
      if (id === me.id) me = u;
      await refresh.users(); modal(''); showApp(); toast(id ? 'Usuario actualizado' : 'Usuario creado', 'ok');
    }
    if (f.id === 'cf') {
      db.cfg = await API.saveConfig(d); $('#cerr').textContent = ''; toast('Configuración guardada', 'ok');
    }
  } catch (err) {
    const box = f.querySelector('.err'); if (box) box.textContent = err.message; else fail(err);
  } finally { busyBtn(btn, false); }
});

/* ---------- Arranque ---------- */
(async () => {
  if (!Token.get()) return showLogin();
  try { me = (await API.me()).user; await loadAll(); showApp(); }
  catch { Token.clear(); showLogin(); }
})();
}

// Cliente de la API: todas las llamadas de la interfaz al servidor pasan por aquí.
const TOKEN_KEY = 'comeaqui.token';

const Token = {
  get() { try { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set(t, remember) {
    try { this.clear(); (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t); } catch { /* sin almacenamiento */ }
  },
  clear() { try { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); } catch { /* */ } },
};

let onUnauthorized = () => {};

async function api(method, url, body) {
  const headers = { Accept: 'application/json' };
  const t = Token.get();
  if (t) headers.Authorization = 'Bearer ' + t;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error('No hay conexión con el servidor. Verifica que esté encendido.');
  }
  let data = null;
  try { data = await res.json(); } catch { /* respuesta vacía */ }
  if (!res.ok) {
    if (res.status === 401 && !url.endsWith('/login')) onUnauthorized(data?.error);
    const err = new Error(data?.error || 'Ocurrió un error inesperado.');
    err.status = res.status;
    throw err;
  }
  return data;
}

const API = {
  login: (email, password, remember) => api('POST', '/api/auth/login', { email, password, remember }),
  logout: () => api('POST', '/api/auth/logout'),
  me: () => api('GET', '/api/auth/me'),
  config: () => api('GET', '/api/config'),
  saveConfig: c => api('PUT', '/api/config', c),
  categories: () => api('GET', '/api/categories'),
  products: () => api('GET', '/api/products'),
  createProduct: p => api('POST', '/api/products', p),
  updateProduct: (id, p) => api('PUT', '/api/products/' + id, p),
  deleteProduct: id => api('DELETE', '/api/products/' + id),
  users: () => api('GET', '/api/users'),
  createUser: u => api('POST', '/api/users', u),
  updateUser: (id, u) => api('PUT', '/api/users/' + id, u),
  sales: from => api('GET', '/api/sales' + (from ? '?from=' + encodeURIComponent(from) : '')),
  createSale: s => api('POST', '/api/sales', s),
  clearSamples: () => api('DELETE', '/api/sales/samples'),
  reset: () => api('POST', '/api/admin/reset'),
  onUnauthorized: fn => { onUnauthorized = fn; },
};

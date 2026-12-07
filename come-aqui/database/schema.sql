-- =============================================================
--  Come Aquí · Sistema de ventas y facturación (POS)
--  Esquema de base de datos (SQLite)
--  Se ejecuta automáticamente al iniciar el servidor.
-- =============================================================

PRAGMA foreign_keys = ON;

-- Usuarios del sistema (administradores y cajeros)
CREATE TABLE IF NOT EXISTS usuarios (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT    NOT NULL,
  correo        TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  clave_hash    TEXT    NOT NULL,
  rol           TEXT    NOT NULL CHECK (rol IN ('admin', 'cajero')),
  activo        INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  creado_en     TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Sesiones activas (token de acceso)
CREATE TABLE IF NOT EXISTS sesiones (
  token         TEXT    PRIMARY KEY,
  usuario_id    INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_en     TEXT    NOT NULL,
  creado_en     TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Categorías del menú
CREATE TABLE IF NOT EXISTS categorias (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT    NOT NULL UNIQUE,
  orden         INTEGER NOT NULL DEFAULT 0
);

-- Productos del menú
CREATE TABLE IF NOT EXISTS productos (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT    NOT NULL,
  categoria_id  INTEGER NOT NULL REFERENCES categorias(id),
  presentacion  TEXT    NOT NULL DEFAULT 'Regular',
  precio        REAL    NOT NULL CHECK (precio > 0),
  mas_pedido    INTEGER NOT NULL DEFAULT 0 CHECK (mas_pedido IN (0, 1)),
  activo        INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  imagen        TEXT,                       -- foto en formato data URL (opcional)
  creado_en     TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Ventas (encabezado de la factura)
CREATE TABLE IF NOT EXISTS ventas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  factura       TEXT    NOT NULL UNIQUE,    -- ej. FAC-2026-1049
  numero_orden  INTEGER NOT NULL,
  fecha         TEXT    NOT NULL,           -- ISO 8601 (UTC)
  usuario_id    INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  cajero        TEXT    NOT NULL,           -- nombre del cajero al momento de la venta
  tipo          TEXT    NOT NULL CHECK (tipo IN ('Para llevar', 'Comer aquí')),
  nota          TEXT    NOT NULL DEFAULT '',
  subtotal      REAL    NOT NULL,
  tasa_impuesto REAL    NOT NULL,
  impuesto      REAL    NOT NULL,
  total         REAL    NOT NULL,
  metodo_pago   TEXT    NOT NULL CHECK (metodo_pago IN ('efectivo', 'tarjeta')),
  recibido      REAL    NOT NULL,
  cambio        REAL    NOT NULL DEFAULT 0,
  tarjeta_ult4  TEXT    NOT NULL DEFAULT '',
  es_ejemplo    INTEGER NOT NULL DEFAULT 0
);

-- Detalle de cada venta (copia del producto al momento de vender)
CREATE TABLE IF NOT EXISTS detalle_venta (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id      INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  producto_id   INTEGER REFERENCES productos(id) ON DELETE SET NULL,
  nombre        TEXT    NOT NULL,
  presentacion  TEXT    NOT NULL,
  categoria     TEXT    NOT NULL,
  precio        REAL    NOT NULL,
  cantidad      INTEGER NOT NULL CHECK (cantidad > 0)
);

-- Configuración del negocio (clave / valor)
CREATE TABLE IF NOT EXISTS configuracion (
  clave         TEXT PRIMARY KEY,
  valor         TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ventas_fecha   ON ventas(fecha);
CREATE INDEX IF NOT EXISTS idx_ventas_usuario ON ventas(usuario_id);
CREATE INDEX IF NOT EXISTS idx_detalle_venta  ON detalle_venta(venta_id);
CREATE INDEX IF NOT EXISTS idx_productos_cat  ON productos(categoria_id);

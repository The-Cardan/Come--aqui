-- =============================================================
--  Come Aquí · Esquema equivalente para MySQL / MariaDB
--  (Referencia para el informe o si desean migrar a MySQL.
--   La aplicación incluida usa SQLite y no necesita este archivo.)
-- =============================================================

CREATE DATABASE IF NOT EXISTS come_aqui CHARACTER SET utf8mb4 COLLATE utf8mb4_spanish_ci;
USE come_aqui;

CREATE TABLE usuarios (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(60)  NOT NULL,
  correo      VARCHAR(120) NOT NULL UNIQUE,
  clave_hash  VARCHAR(255) NOT NULL,
  rol         ENUM('admin','cajero') NOT NULL,
  activo      TINYINT(1)   NOT NULL DEFAULT 1,
  creado_en   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sesiones (
  token       CHAR(64) PRIMARY KEY,
  usuario_id  INT NOT NULL,
  expira_en   DATETIME NOT NULL,
  creado_en   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE categorias (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  nombre  VARCHAR(40) NOT NULL UNIQUE,
  orden   INT NOT NULL DEFAULT 0
);

CREATE TABLE productos (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(60)   NOT NULL,
  categoria_id  INT           NOT NULL,
  presentacion  VARCHAR(40)   NOT NULL DEFAULT 'Regular',
  precio        DECIMAL(10,2) NOT NULL CHECK (precio > 0),
  mas_pedido    TINYINT(1)    NOT NULL DEFAULT 0,
  activo        TINYINT(1)    NOT NULL DEFAULT 1,
  imagen        MEDIUMTEXT    NULL,
  creado_en     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (categoria_id) REFERENCES categorias(id)
);

CREATE TABLE ventas (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  factura       VARCHAR(20)   NOT NULL UNIQUE,
  numero_orden  INT           NOT NULL,
  fecha         DATETIME      NOT NULL,
  usuario_id    INT           NULL,
  cajero        VARCHAR(60)   NOT NULL,
  tipo          ENUM('Para llevar','Comer aquí') NOT NULL,
  nota          VARCHAR(140)  NOT NULL DEFAULT '',
  subtotal      DECIMAL(10,2) NOT NULL,
  tasa_impuesto DECIMAL(5,2)  NOT NULL,
  impuesto      DECIMAL(10,2) NOT NULL,
  total         DECIMAL(10,2) NOT NULL,
  metodo_pago   ENUM('efectivo','tarjeta') NOT NULL,
  recibido      DECIMAL(10,2) NOT NULL,
  cambio        DECIMAL(10,2) NOT NULL DEFAULT 0,
  tarjeta_ult4  CHAR(4)       NOT NULL DEFAULT '',
  es_ejemplo    TINYINT(1)    NOT NULL DEFAULT 0,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  INDEX idx_ventas_fecha (fecha)
);

CREATE TABLE detalle_venta (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  venta_id      INT           NOT NULL,
  producto_id   INT           NULL,
  nombre        VARCHAR(60)   NOT NULL,
  presentacion  VARCHAR(40)   NOT NULL,
  categoria     VARCHAR(40)   NOT NULL,
  precio        DECIMAL(10,2) NOT NULL,
  cantidad      INT           NOT NULL CHECK (cantidad > 0),
  FOREIGN KEY (venta_id)    REFERENCES ventas(id)    ON DELETE CASCADE,
  FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE SET NULL
);

CREATE TABLE configuracion (
  clave  VARCHAR(40) PRIMARY KEY,
  valor  VARCHAR(255) NOT NULL
);

INSERT INTO categorias (nombre, orden) VALUES
 ('Hamburguesas',1),('Pizzas',2),('Pollo',3),('Pastas',4),('Guarniciones',5),('Bebidas',6);

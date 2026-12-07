# Come Aquí · Sistema de ventas y facturación (POS)

Aplicación web para un restaurante de comida rápida: los usuarios inician sesión según su rol, el cajero toma la orden, cobra en efectivo o con tarjeta (simulada) y el sistema genera la factura. El administrador gestiona productos, usuarios, configuración y reportes de ventas.

Proyecto Integrador II · Facultad de Ingeniería de Software
Carlos Daniel Morillo Encarnación (SD-2022-02339) · Carlos Daniel Dotel Navarro (SD-2023-04873)

---

## 1. Requisitos

- **Node.js 22.13 o superior** (se recomienda la versión LTS más reciente: https://nodejs.org).
- No hace falta instalar nada más: el proyecto **no usa dependencias externas** (ni `npm install`).
  La base de datos es **SQLite**, incluida en Node.js (`node:sqlite`).

Para comprobar tu versión: `node -v`

## 2. Cómo ejecutarlo

```bash
# 1. Descomprime la carpeta y entra en ella
cd come-aqui

# 2. Inicia el servidor
npm start

# 3. Abre en el navegador
http://localhost:3000
```

En Windows también puedes hacer doble clic en **`iniciar.bat`**.

La primera vez se crea la base de datos `database/comeaqui.db` con el menú, los usuarios y algunas ventas de ejemplo.

### Usuarios de demostración

| Rol            | Correo               | Contraseña |
|----------------|----------------------|------------|
| Administradora | ana@comeaqui.com     | admin123   |
| Cajero         | jorge@comeaqui.com   | cajero123  |

En la pantalla de inicio también están los botones de acceso rápido de la demostración.

### Comandos útiles

| Comando            | Qué hace                                                    |
|--------------------|-------------------------------------------------------------|
| `npm start`        | Inicia el servidor en el puerto 3000                        |
| `npm test`         | Ejecuta las pruebas automáticas de la API                   |
| `npm run reset-db` | Borra la base de datos y vuelve a los datos iniciales       |

Para usar otro puerto: `PORT=8080 npm start` (en Windows PowerShell: `$env:PORT=8080; npm start`).

## 3. Funcionalidades

**Autenticación y permisos**
- Inicio de sesión con correo y contraseña, validación de campos vacíos y mensaje de error.
- Contraseñas guardadas cifradas (scrypt con sal) y sesiones con token que expiran.
- Bloqueo de 5 minutos tras 5 intentos fallidos.
- Permisos por rol: el **administrador** accede a todo; el **cajero** solo a Punto de venta e Historial (únicamente sus ventas). Los permisos se validan en el servidor.

**Punto de venta (cajero)**
- Menú por categorías, buscador y orden por popularidad, precio o nombre.
- Carrito: aumentar, disminuir o eliminar productos, nota de la orden, “Para llevar / Comer aquí”.
- Subtotal, impuesto (configurable, 8 % por defecto) y total.

**Pago y facturación**
- Efectivo: monto recibido, botones de monto rápido, cálculo del cambio y bloqueo si el monto no alcanza.
- Tarjeta: cobro simulado. Con los últimos 4 dígitos **0000** se simula un **rechazo** (flujo alternativo).
- El servidor vuelve a calcular precios, impuesto y total; nunca confía en los montos enviados por el navegador.
- Factura con número consecutivo (`FAC-AAAA-####`), detalle, totales y método de pago. Se puede imprimir o copiar como texto.

**Administración**
- Productos: crear, editar, ocultar, eliminar, marcar “Más pedido” y subir foto.
- Usuarios: crear, editar, cambiar rol, activar o desactivar (siempre queda al menos un administrador).
- Historial: filtros (hoy / 7 días / todo), búsqueda, total vendido, ticket promedio, efectivo vs. tarjeta y productos más vendidos.
- Configuración: nombre, lema y dirección del negocio, impuesto y moneda; borrar ventas de ejemplo o restablecer todo.

## 4. Arquitectura

Arquitectura cliente-servidor en tres capas:

```
Navegador (Interfaz POS)          Servidor Node.js                     Base de datos
public/index.html  ──fetch──▶  server.js  ──▶  src/api.js (Controlador) ──▶ SQLite
public/js/app.js     JSON       ├─ src/auth.js      (Autenticación)         database/comeaqui.db
public/js/api.js                ├─ src/products.js  (Gestión de Productos)
                                ├─ src/payments.js  (Procesador de Pagos)
                                ├─ src/sales.js     (Ventas y Factura)
                                └─ src/users.js     (Usuarios)
```

### Relación con los diagramas UML del informe

| Participante del diagrama de secuencia | Archivo                                     |
|----------------------------------------|---------------------------------------------|
| Usuario                                | Cajero o administrador en el navegador      |
| Interfaz (POS)                         | `public/index.html`, `public/js/app.js`     |
| Autenticación                          | `src/auth.js`                               |
| Gestión de Productos                   | `src/products.js`                           |
| Carrito                                | Estado `cart` en `public/js/app.js`         |
| Procesador de Pagos                    | `src/payments.js`                           |
| Ventas                                 | `src/sales.js` → tablas `ventas`, `detalle_venta` |
| Factura                                | Número en `src/sales.js`, vista `receipt()` en `app.js` |

El diagrama de actividades se cumple así: inicio de sesión → ¿credenciales válidas? (si no, vuelve a pedirlas) → según el rol, rama **Administrador** (gestionar productos, usuarios, precios y reportes) o rama **Cajero** (seleccionar productos → gestionar carrito → revisar orden → ¿proceder con el pago? → pago en efectivo o tarjeta → registro de la venta → generación de la factura).

## 5. Estructura de carpetas

```
come-aqui/
├── server.js               Servidor HTTP: API + archivos de la interfaz
├── package.json
├── iniciar.bat             Inicio rápido en Windows
├── src/
│   ├── api.js              Rutas de la API REST (controlador)
│   ├── auth.js             Login, sesiones, contraseñas y permisos
│   ├── db.js               Conexión a SQLite y transacciones
│   ├── http.js             Utilidades (JSON, errores, lectura del cuerpo)
│   ├── payments.js         Procesador de pagos (simulado)
│   ├── products.js         Productos y categorías
│   ├── sales.js            Ventas, detalle e historial
│   ├── seed.js             Datos iniciales y restablecimiento
│   └── users.js            Usuarios
├── database/
│   ├── schema.sql          Esquema SQLite (lo usa la aplicación)
│   └── schema_mysql.sql    Esquema equivalente para MySQL (referencia)
├── public/
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── api.js          Cliente de la API
│       ├── app.js          Lógica de la interfaz
│       └── ilustraciones.js Dibujos de los platos
└── tests/api.test.js       Pruebas automáticas
```

## 6. Base de datos

| Tabla           | Contenido                                                              |
|-----------------|------------------------------------------------------------------------|
| `usuarios`      | Nombre, correo (único), contraseña cifrada, rol, activo                |
| `sesiones`      | Token de acceso, usuario y fecha de expiración                         |
| `categorias`    | Hamburguesas, Pizzas, Pollo, Pastas, Guarniciones, Bebidas             |
| `productos`     | Nombre, categoría, presentación, precio, “más pedido”, activo, foto    |
| `ventas`        | Factura, orden, fecha, cajero, tipo, nota, subtotal, impuesto, total, método de pago, recibido, cambio |
| `detalle_venta` | Productos de cada venta (copia de nombre y precio al momento de vender) |
| `configuracion` | Datos del negocio, impuesto, moneda y consecutivos                     |

Relaciones: `productos → categorias` (N:1), `ventas → usuarios` (N:1), `detalle_venta → ventas` (N:1, borrado en cascada), `detalle_venta → productos` (N:1, se conserva la venta si el producto se elimina).

Para ver o consultar la base de datos puedes abrir `database/comeaqui.db` con **DB Browser for SQLite** (gratuito).

## 7. API REST

Todas las rutas (excepto el login) requieren el encabezado `Authorization: Bearer <token>`.

| Método | Ruta                    | Rol    | Descripción                       |
|--------|-------------------------|--------|-----------------------------------|
| POST   | `/api/auth/login`       | —      | Inicia sesión `{email, password, remember}` |
| POST   | `/api/auth/logout`      | Todos  | Cierra la sesión                  |
| GET    | `/api/auth/me`          | Todos  | Usuario de la sesión actual       |
| GET    | `/api/config`           | Todos  | Configuración del negocio         |
| PUT    | `/api/config`           | Admin  | Actualiza la configuración        |
| GET    | `/api/categories`       | Todos  | Categorías del menú               |
| GET    | `/api/products`         | Todos  | Menú con unidades vendidas        |
| POST   | `/api/products`         | Admin  | Crea un producto                  |
| PUT    | `/api/products/:id`     | Admin  | Edita un producto                 |
| DELETE | `/api/products/:id`     | Admin  | Elimina un producto               |
| GET    | `/api/users`            | Admin  | Lista de usuarios                 |
| POST   | `/api/users`            | Admin  | Crea un usuario                   |
| PUT    | `/api/users/:id`        | Admin  | Edita un usuario                  |
| GET    | `/api/sales`            | Todos  | Historial (el cajero ve solo las suyas) |
| GET    | `/api/sales/:factura`   | Todos  | Detalle de una factura            |
| POST   | `/api/sales`            | Todos  | Registra una venta `{items:[{id,qty}], method, received, last4, type, note}` |
| DELETE | `/api/sales/samples`    | Admin  | Borra las ventas de ejemplo       |
| POST   | `/api/admin/reset`      | Admin  | Restablece todos los datos        |

Códigos de respuesta: `400` datos inválidos, `401` sin sesión, `402` pago rechazado, `403` sin permiso, `404` no existe, `409` registro duplicado, `429` demasiados intentos.

## 8. Pruebas

`npm test` levanta el servidor con una base de datos temporal y verifica: login correcto e incorrecto, protección de rutas, permisos del cajero, cálculo de impuesto y cambio, pago insuficiente, tarjeta rechazada, historial por cajero, CRUD de productos y consecutivo de facturas.

## 9. Notas

- El pago con tarjeta es **simulado**: no se conecta a ningún banco ni se guardan datos de tarjetas (solo los últimos 4 dígitos, opcionales).
- Para usar MySQL en lugar de SQLite, el esquema equivalente está en `database/schema_mysql.sql`; habría que cambiar `src/db.js` por un conector como `mysql2`.

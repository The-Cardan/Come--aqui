// Procesador de Pagos (simulado para la demostración).
//  - Efectivo: valida que el monto recibido cubra el total y calcula el cambio.
//  - Tarjeta: aprueba el cobro de forma simulada. Para probar el flujo de rechazo,
//    usa los últimos 4 dígitos "0000".
const { HttpError, r2 } = require('./http');

function processPayment({ method, total, received, last4 }) {
  if (method === 'efectivo') {
    const r = r2(parseFloat(String(received).replace(',', '.')));
    if (!Number.isFinite(r) || r < total)
      throw new HttpError(400, 'El monto recibido no cubre el total de la venta.');
    if (r > total + 100000) throw new HttpError(400, 'El monto recibido no es válido.');
    return { method, received: r, change: r2(r - total), last4: '' };
  }
  if (method === 'tarjeta') {
    const l4 = String(last4 || '').replace(/\D/g, '').slice(-4);
    if (l4 === '0000') throw new HttpError(402, 'Pago con tarjeta rechazado (simulación). Intenta otro método.');
    return { method, received: total, change: 0, last4: l4 };
  }
  throw new HttpError(400, 'Selecciona un método de pago válido.');
}

module.exports = { processPayment };

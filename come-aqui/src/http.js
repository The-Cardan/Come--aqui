// Utilidades HTTP: respuestas JSON, lectura del cuerpo y errores controlados.

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

/** Lee y convierte el cuerpo JSON de la petición (máx. 3 MB, por las fotos). */
function readBody(req, limit = 3 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > limit) {
        reject(new HttpError(413, 'La información enviada es demasiado grande.'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new HttpError(400, 'Formato de datos inválido.')); }
    });
    req.on('error', reject);
  });
}

const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

module.exports = { HttpError, json, readBody, r2 };

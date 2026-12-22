// Servidor de Mi Gym: archivos estáticos + API en /api/. Solo módulos nativos de Node 24.
// Uso: node server/server.mjs   (o npm start)

import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDb, hacerCopiaDelDia } from './db.mjs';
import {
  comprobarCredenciales,
  crearSesion,
  buscarSesion,
  borrarSesion,
  crearLimitador,
  limpiarSesionesVencidas,
  SESION_DIAS,
} from './auth.mjs';
import { servirEstatico } from './static.mjs';

const MAX_CUERPO = 5 * 1024 * 1024;
const COOKIE = 'gym_sesion';
const DIA_MS = 24 * 60 * 60 * 1000;

class ErrorHttp extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.status = status;
  }
}

function leerCookie(req, nombre) {
  for (const par of (req.headers.cookie || '').split(';')) {
    const i = par.indexOf('=');
    if (i > 0 && par.slice(0, i).trim() === nombre) return par.slice(i + 1).trim();
  }
  return null;
}

// IP de quien hace el pedido, para el límite de intentos.
// - CF-Connecting-IP solo vale si la app está detrás del proxy de Cloudflare (TRUST_CLOUDFLARE=1):
//   sin el proxy, cualquiera puede mandar esa cabecera inventada.
// - Si no, el ÚLTIMO valor de X-Forwarded-For: lo agrega el proxy de Coolify (Traefik), el más
//   cercano, y el que hace el pedido no lo puede elegir. Los valores de más a la izquierda sí.
function ipDe(req, trustCloudflare) {
  if (trustCloudflare) {
    const cf = req.headers['cf-connecting-ip'];
    if (cf) return String(cf).trim();
  }
  const xff = req.headers['x-forwarded-for'];
  if (xff) {
    const partes = String(xff).split(',').map((x) => x.trim()).filter(Boolean);
    if (partes.length) return partes[partes.length - 1];
  }
  return req.socket.remoteAddress || 'desconocida';
}

// Lee el cuerpo entero. Si pasa de 5 MB sigue vaciando el pedido (sin guardarlo)
// para poder contestar 413 sin cortar la conexión.
function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    const largo = Number(req.headers['content-length']);
    let excedido = Number.isFinite(largo) && largo > MAX_CUERPO;
    let total = 0;
    const trozos = [];
    req.on('data', (c) => {
      total += c.length;
      if (excedido || total > MAX_CUERPO) {
        excedido = true;
        return;
      }
      trozos.push(c);
    });
    req.on('end', () => {
      if (excedido) reject(new ErrorHttp(413, 'Los datos son demasiado grandes (máximo 5 MB).'));
      else resolve(Buffer.concat(trozos).toString('utf8'));
    });
    req.on('error', reject);
  });
}

async function leerJson(req) {
  const texto = await leerCuerpo(req);
  try {
    return JSON.parse(texto || '{}');
  } catch {
    throw new ErrorHttp(400, 'El pedido no es un JSON válido.');
  }
}

export function createServer({ dataDir, appOrigin, production = false, trustCloudflare = false } = {}) {
  if (!dataDir) throw new Error('Falta dataDir');
  const origen = appOrigin || 'http://localhost:3000';
  const db = openDb(dataDir);
  const limitador = crearLimitador();

  const cabeceras = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
  };
  if (production) cabeceras['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';

  // Copia al arrancar y cada 24 h.
  function copiar() {
    try {
      hacerCopiaDelDia(db, dataDir);
      limpiarSesionesVencidas(db);
    } catch (err) {
      console.error('No se pudo hacer la copia:', err);
    }
  }
  copiar();
  const reloj = setInterval(copiar, DIA_MS);
  reloj.unref();

  function cookieSesion(token, maxAge) {
    return (
      `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}` +
      (production ? '; Secure' : '')
    );
  }

  function json(res, status, cuerpo, extra = {}) {
    const texto = JSON.stringify(cuerpo);
    res.writeHead(status, {
      ...cabeceras,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(texto),
      'Cache-Control': 'no-store',
      ...extra,
    });
    res.end(texto);
  }

  function sinContenido(res, extra = {}) {
    res.writeHead(204, { ...cabeceras, 'Cache-Control': 'no-store', ...extra });
    res.end();
  }

  // Sesión válida del pedido; si hace falta la extiende y renueva la cookie.
  function sesionDe(req, res) {
    const token = leerCookie(req, COOKIE);
    const s = buscarSesion(db, token);
    if (!s) return null;
    if (s.extendida) res.setHeader('Set-Cookie', cookieSesion(token, SESION_DIAS * 86400));
    return s;
  }

  function exigirSesion(req, res) {
    const s = sesionDe(req, res);
    if (!s) throw new ErrorHttp(401, 'Tenés que entrar de nuevo.');
    return s;
  }

  async function api(req, res, pathname) {
    const metodo = req.method;

    if (metodo === 'POST' || metodo === 'PUT') {
      if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] || '')) {
        throw new ErrorHttp(415, 'El pedido tiene que ser JSON.');
      }
      const o = req.headers.origin;
      if (o !== undefined && o !== origen) throw new ErrorHttp(403, 'Origen no permitido.');
    }

    if (pathname === '/api/salud' && metodo === 'GET') {
      try {
        db.prepare('SELECT 1').get();
      } catch {
        return json(res, 503, { error: 'La base no responde.' });
      }
      return json(res, 200, { ok: true });
    }

    if (pathname === '/api/entrar' && metodo === 'POST') {
      const cuerpo = await leerJson(req);
      const usuario = typeof cuerpo.usuario === 'string' ? cuerpo.usuario.trim().toLowerCase().slice(0, 40) : '';
      const clave = typeof cuerpo.clave === 'string' ? cuerpo.clave : '';
      const ip = ipDe(req, trustCloudflare);
      if (limitador.bloqueado(usuario, ip)) {
        throw new ErrorHttp(429, 'Demasiados intentos. Probá de nuevo en unos minutos.');
      }
      if (!comprobarCredenciales(db, usuario, clave)) {
        limitador.fallo(usuario, ip);
        throw new ErrorHttp(401, 'Usuario o contraseña incorrectos.');
      }
      limitador.acierto(usuario);
      const token = crearSesion(db, usuario);
      return json(res, 200, { usuario }, { 'Set-Cookie': cookieSesion(token, SESION_DIAS * 86400) });
    }

    if (pathname === '/api/salir' && metodo === 'POST') {
      await leerCuerpo(req);
      borrarSesion(db, leerCookie(req, COOKIE));
      return sinContenido(res, { 'Set-Cookie': cookieSesion('', 0) });
    }

    if (pathname === '/api/yo' && metodo === 'GET') {
      return json(res, 200, { usuario: exigirSesion(req, res).usuario });
    }

    if (pathname === '/api/estado' && metodo === 'GET') {
      const { usuario } = exigirSesion(req, res);
      const fila = db.prepare('SELECT rev, estado, actualizado FROM estados WHERE usuario = ?').get(usuario);
      if (!fila) return json(res, 200, { rev: 0, estado: null, actualizado: null });
      return json(res, 200, { rev: fila.rev, estado: JSON.parse(fila.estado), actualizado: fila.actualizado });
    }

    if (pathname === '/api/estado' && metodo === 'PUT') {
      const { usuario } = exigirSesion(req, res);
      const cuerpo = await leerJson(req);
      const { baseRev, estado } = cuerpo;
      if (!Number.isInteger(baseRev) || baseRev < 0) {
        throw new ErrorHttp(400, 'Falta la versión base (baseRev).');
      }
      if (estado === null || typeof estado !== 'object' || Array.isArray(estado)) {
        throw new ErrorHttp(400, 'El estado tiene que ser un objeto.');
      }
      const texto = JSON.stringify(estado);
      const ahora = new Date().toISOString();
      // Atómico: leer rev, comparar y escribir dentro de una transacción.
      db.exec('BEGIN IMMEDIATE');
      try {
        const fila = db.prepare('SELECT rev, estado, actualizado FROM estados WHERE usuario = ?').get(usuario);
        const revActual = fila ? fila.rev : 0;
        if (baseRev !== revActual) {
          db.exec('ROLLBACK');
          return json(res, 409, {
            rev: revActual,
            estado: fila ? JSON.parse(fila.estado) : null,
            actualizado: fila ? fila.actualizado : null,
          });
        }
        const nueva = revActual + 1;
        db.prepare(
          `INSERT INTO estados (usuario, rev, estado, actualizado) VALUES (?, ?, ?, ?)
           ON CONFLICT(usuario) DO UPDATE SET rev = excluded.rev, estado = excluded.estado, actualizado = excluded.actualizado`
        ).run(usuario, nueva, texto, ahora);
        db.exec('COMMIT');
        return json(res, 200, { rev: nueva, actualizado: ahora });
      } catch (err) {
        try { db.exec('ROLLBACK'); } catch { /* ya cerrada */ }
        throw err;
      }
    }

    throw new ErrorHttp(404, 'No encontrado.');
  }

  const server = http.createServer(async (req, res) => {
    let pathname;
    try {
      pathname = new URL(req.url, 'http://localhost').pathname;
    } catch {
      res.writeHead(400, { ...cabeceras, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Solicitud inválida');
      return;
    }
    try {
      if (pathname === '/api' || pathname.startsWith('/api/')) {
        await api(req, res, pathname);
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { ...cabeceras, Allow: 'GET, HEAD' });
        res.end();
        return;
      }
      servirEstatico(req, res, pathname, cabeceras);
    } catch (err) {
      if (res.headersSent) {
        res.end();
        return;
      }
      if (err instanceof ErrorHttp) {
        // Si el pedido trae cuerpo sin leer, se descarta para no dejar la conexión colgada.
        req.resume();
        json(res, err.status, { error: err.message });
      } else {
        console.error(err);
        json(res, 500, { error: 'Error interno del servidor.' });
      }
    }
  });

  server.on('close', () => {
    clearInterval(reloj);
    try { db.close(); } catch { /* ya cerrada */ }
  });
  server.db = db;
  server.dataDir = dataDir;
  return server;
}

// ---- Arranque directo ----

const directo = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (directo) {
  const production = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;
  const dataDir = path.resolve(process.env.DATA_DIR || (production ? '/data' : './.data'));
  const appOrigin =
    process.env.APP_ORIGIN || (production ? 'https://gym.crossar.com.ar' : `http://localhost:${port}`);

  const trustCloudflare = process.env.TRUST_CLOUDFLARE === '1';
  const server = createServer({ dataDir, appOrigin, production, trustCloudflare });
  server.listen(port, () => {
    console.log(`Mi Gym escuchando en el puerto ${port}`);
    console.log(`Datos: ${dataDir} · Origen: ${appOrigin}${production ? ' · producción' : ''}`);
  });

  let cerrando = false;
  const cerrar = (senal) => {
    if (cerrando) return;
    cerrando = true;
    console.log(`${senal} recibido, cerrando…`);
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => {
      server.closeAllConnections();
    }, 5000).unref();
    setTimeout(() => process.exit(0), 10000).unref();
  };
  process.on('SIGTERM', () => cerrar('SIGTERM'));
  process.on('SIGINT', () => cerrar('SIGINT'));
}

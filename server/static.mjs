// Archivos estáticos de la app: solo una lista blanca, nada más.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ARCHIVOS = new Set(['index.html', 'manifest.webmanifest', 'sw.js']);
const CARPETAS = new Set(['js', 'css', 'fonts', 'icons', 'media', 'vendor']);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bin': 'application/octet-stream',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

// Devuelve la ruta absoluta del archivo permitido, o null (→ 404).
export function resolverEstatico(rawPathname) {
  let pathname;
  try {
    pathname = decodeURIComponent(rawPathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0') || pathname.includes('\\')) return null;
  if (pathname === '/') pathname = '/index.html';
  const partes = pathname.split('/').slice(1);
  if (partes.some((p) => p === '' || p === '.' || p === '..' || p.startsWith('.'))) return null;
  const permitido =
    (partes.length === 1 && ARCHIVOS.has(partes[0])) ||
    (partes.length > 1 && CARPETAS.has(partes[0]));
  if (!permitido) return null;
  const abs = path.resolve(ROOT, ...partes);
  if (!abs.startsWith(ROOT + path.sep)) return null;
  return abs;
}

export function servirEstatico(req, res, pathname, cabecerasBase) {
  const abs = resolverEstatico(pathname);
  let info = null;
  if (abs) {
    try {
      info = fs.statSync(abs);
    } catch {
      info = null;
    }
  }
  if (!abs || !info || !info.isFile()) {
    res.writeHead(404, { ...cabecerasBase, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
    return;
  }
  const nombre = path.basename(abs);
  const sinCache = !/^\/(fonts|icons|media)\//.test('/' + path.relative(ROOT, abs).split(path.sep).join('/'));
  const cuerpo = fs.readFileSync(abs);
  res.writeHead(200, {
    ...cabecerasBase,
    'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream',
    'Content-Length': cuerpo.length,
    'Cache-Control': sinCache ? 'no-cache' : 'public, max-age=3600',
  });
  res.end(req.method === 'HEAD' ? undefined : cuerpo);
}

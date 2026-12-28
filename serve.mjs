// Servidor estático local de Mi Gym. Solo módulos nativos de Node.
// Uso: node serve.mjs   (o npm start). Puerto: variable PORT o 5173.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 5173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.bin': 'application/octet-stream',
};

function sendText(res, status, text) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(text);
}

const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Cache-Control': 'no-cache' });
      res.end();
      return;
    }

    const url = new URL(req.url, 'http://localhost');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';

    // Ningún segmento puede ser "..", y la ruta final tiene que quedar dentro de ROOT.
    if (pathname.split(/[\\/]/).includes('..')) {
      sendText(res, 404, 'No encontrado');
      return;
    }
    const filePath = path.resolve(ROOT, '.' + pathname);
    if (!filePath.startsWith(ROOT + path.sep)) {
      sendText(res, 404, 'No encontrado');
      return;
    }

    const info = await stat(filePath);
    if (!info.isFile()) {
      sendText(res, 404, 'No encontrado');
      return;
    }

    const body = await readFile(filePath);
    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': body.length,
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (err) {
    if (err && (err.code === 'ENOENT' || err.code === 'ENOTDIR')) {
      sendText(res, 404, 'No encontrado');
    } else if (err instanceof URIError) {
      sendText(res, 400, 'Solicitud inválida');
    } else {
      console.error(err);
      sendText(res, 500, 'Error interno');
    }
  }
});

server.listen(PORT, () => {
  console.log(`Mi Gym sirviendo ${ROOT}`);
  console.log(`Abrí http://localhost:${PORT}`);
});

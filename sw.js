// Service worker de Mi Gym.
// Estrategia: red primero con 3 s de espera; si falla o tarda, la caché.
// Lo que llega bien de la red actualiza la caché.

const CACHE_VERSION = 'v8';
const CACHE = 'mi-gym-' + CACHE_VERSION;
const NETWORK_TIMEOUT_MS = 3000;

// Rutas relativas a este archivo (sw.js está en la raíz del proyecto).
const BASE = new URL('./', self.location).href;
const SHELL_PATHS = [
  './',
  'index.html',
  'css/app.css',
  'js/app.js',
  'js/stats.js',
  'js/state.js',
  'js/store.js',
  'js/library.js',
  'js/routine.js',
  'js/sync.js',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon.svg',
  'fonts/barlow-condensed-600.woff2',
  'fonts/barlow-condensed-700.woff2',
  'fonts/inter-latin.woff2',
];
const SHELL_URLS = SHELL_PATHS.map((p) => new URL(p, BASE).href);
const INDEX_URL = new URL('index.html', BASE).href;
// La API (perfiles y respaldo) nunca pasa por el service worker: ni caché ni respuesta propia.
const API_URL = new URL('api/', BASE).href;

function isApi(url) {
  return url.href.startsWith(API_URL) || url.pathname.startsWith('/api/') || url.pathname === '/api';
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Cada archivo por separado: si uno falla (todavía no existe, por ejemplo),
      // el resto se guarda igual y la instalación no se rompe.
      await Promise.all(
        SHELL_URLS.map(async (url) => {
          try {
            const res = await fetch(url, { cache: 'reload' });
            if (res.ok) await cache.put(url, res);
          } catch (err) {
            // Sin conexión o archivo ausente: se omite.
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // La API, lo que no sea GET y lo de otros orígenes pasan sin tocarlos.
  if (isApi(url)) return;
  if (req.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  event.respondWith(handleGet(event, req));
});

async function handleGet(event, req) {
  const cache = await caches.open(CACHE);

  // Red, actualizando la caché cuando la respuesta llega bien.
  const network = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    })
    .catch(() => undefined);

  // Carrera entre la red y un temporizador de 3 s.
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(undefined), NETWORK_TIMEOUT_MS);
  });
  const fromNetwork = await Promise.race([network, timeout]);
  clearTimeout(timer);
  if (fromNetwork) return fromNetwork;

  // La red no respondió a tiempo: copia en caché.
  const cached = await cache.match(req);
  if (cached) return cached;

  // Navegación sin copia propia: la app de siempre.
  if (req.mode === 'navigate') {
    const shell = await cache.match(INDEX_URL);
    if (shell) return shell;
  }

  // Último recurso: esperar a la red sin límite.
  const late = await network;
  if (late) return late;
  return Response.error();
}

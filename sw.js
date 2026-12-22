// Service worker de Mi Gym.
// Estrategia: red primero con 3 s de espera; si falla o tarda, la caché.
// Lo que llega bien de la red actualiza la caché.

const CACHE_VERSION = 'v10';
const CACHE = 'mi-gym-' + CACHE_VERSION;
// Animaciones (GIF): caché aparte que NO se borra al subir CACHE_VERSION,
// así una actualización de la app no vuelve a bajar unos 5 MB.
const MEDIA_CACHE = 'mi-gym-media-v1';
const NETWORK_TIMEOUT_MS = 3000;

// Rutas relativas a este archivo (sw.js está en la raíz del proyecto).
const BASE = new URL('./', self.location).href;
const MEDIA_PREFIX = new URL('media/', BASE).pathname;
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
  'js/media.js',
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
  // Los GIF se bajan en paralelo con la app, sin que skipWaiting espere por ellos.
  // guardarGifs nunca rechaza, así que un fallo no rompe la instalación.
  event.waitUntil(guardarGifs());
});

// Lee js/media.js como texto (el service worker es clásico, no puede importarlo)
// y guarda en MEDIA_CACHE cada GIF que todavía no esté, uno por uno.
async function guardarGifs() {
  try {
    const res = await fetch(new URL('js/media.js', BASE).href, { cache: 'reload' });
    if (!res.ok) return;
    const texto = await res.text();
    const rutas = new Set(texto.match(/media\/ejercicios\/[^'"`\s)]+\.gif/g) || []);
    const mediaCache = await caches.open(MEDIA_CACHE);
    for (const ruta of rutas) {
      const url = new URL(ruta, BASE).href;
      try {
        if (await mediaCache.match(url)) continue;
        const gif = await fetch(url, { cache: 'reload' });
        if (gif.ok) await mediaCache.put(url, gif);
      } catch (err) {
        // Sin conexión o GIF ausente: se omite y se sigue con el próximo.
      }
    }
  } catch (err) {
    // Sin conexión o lista ilegible: no hay GIF guardados, la app sigue igual.
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // Se borran las cachés viejas de la app y las de animaciones de otra versión;
      // se conserva MEDIA_CACHE vigente.
      await Promise.all(
        keys
          .filter((k) => k !== CACHE && k !== MEDIA_CACHE)
          .map((k) => caches.delete(k))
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

// Animaciones bajo media/: primero MEDIA_CACHE; si no están, red y se guardan.
function esMedia(req) {
  return new URL(req.url).pathname.startsWith(MEDIA_PREFIX);
}

async function handleMedia(req) {
  const mediaCache = await caches.open(MEDIA_CACHE);
  const guardada = await mediaCache.match(req);
  if (guardada) return guardada;
  try {
    const res = await fetch(req);
    if (res.ok) mediaCache.put(req, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    return Response.error();
  }
}

async function handleGet(event, req) {
  if (esMedia(req)) return handleMedia(req);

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

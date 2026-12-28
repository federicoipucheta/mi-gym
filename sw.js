// Service worker de Mi Gym.
// Estrategia: red primero con 3 s de espera; si falla o tarda, la caché.
// Lo que llega bien de la red actualiza la caché.

const CACHE_VERSION = 'v13';
const CACHE = 'mi-gym-' + CACHE_VERSION;
// Recursos pesados (maniquí 3D y miniaturas): caché aparte que NO se borra al subir
// CACHE_VERSION, así una actualización de la app no vuelve a bajar los archivos del maniquí.
const ASSETS_CACHE = 'mi-gym-3d-v1';
const NETWORK_TIMEOUT_MS = 3000;

// Rutas relativas a este archivo (sw.js está en la raíz del proyecto).
const BASE = new URL('./', self.location).href;
const VENDOR_PREFIX = new URL('vendor/', BASE).pathname;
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

// Archivos fijos del maniquí 3D (vendor/open-exercises-3d/).
const MANIQUI_PATHS = [
  'vendor/open-exercises-3d/player.js',
  'vendor/open-exercises-3d/body.bin',
  'vendor/open-exercises-3d/parts.bin',
];
const MANIQUI_URLS = MANIQUI_PATHS.map((p) => new URL(p, BASE).href);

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
  // El maniquí y las miniaturas se bajan en paralelo con la app, sin que skipWaiting espere por ellos.
  // guardarRecursos3D nunca rechaza, así que un fallo no rompe la instalación.
  event.waitUntil(guardarRecursos3D());
});

// Lee js/media.js como texto (el service worker es clásico, no puede importarlo)
// y guarda en ASSETS_CACHE el maniquí 3D y cada miniatura que todavía no esté, uno por uno.
async function guardarRecursos3D() {
  try {
    const res = await fetch(new URL('js/media.js', BASE).href, { cache: 'reload' });
    if (!res.ok) return;
    const texto = await res.text();
    const miniaturas = new Set(texto.match(/media\/miniaturas\/[^'"`\s)]+\.webp/g) || []);
    const urls = [...MANIQUI_URLS, ...[...miniaturas].map((ruta) => new URL(ruta, BASE).href)];
    const assetsCache = await caches.open(ASSETS_CACHE);
    for (const url of urls) {
      try {
        if (await assetsCache.match(url)) continue;
        const archivo = await fetch(url, { cache: 'reload' });
        if (archivo.ok) await assetsCache.put(url, archivo);
      } catch (err) {
        // Sin conexión o archivo ausente: se omite y se sigue con el próximo.
      }
    }
  } catch (err) {
    // Sin conexión o lista ilegible: no hay recursos guardados, la app sigue igual.
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // Se borran las cachés viejas de la app y la de animaciones GIF de versiones anteriores
      // (mi-gym-media-v1); se conserva ASSETS_CACHE vigente.
      await Promise.all(
        keys
          .filter((k) => k !== CACHE && k !== ASSETS_CACHE)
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

// Maniquí y miniaturas (bajo vendor/ y media/): primero ASSETS_CACHE; si no están, red y se guardan.
function esAsset(req) {
  const ruta = new URL(req.url).pathname;
  return ruta.startsWith(VENDOR_PREFIX) || ruta.startsWith(MEDIA_PREFIX);
}

async function handleAsset(req) {
  const assetsCache = await caches.open(ASSETS_CACHE);
  // ignoreSearch: 'player.js?reintento=N' (reintento de la interfaz) usa la copia de 'player.js'.
  const guardada = await assetsCache.match(req, { ignoreSearch: true });
  if (guardada) return guardada;
  try {
    const res = await fetch(req);
    if (res.ok) {
      // Se guarda con la URL sin query para no acumular copias.
      const limpia = new URL(req.url);
      limpia.search = '';
      assetsCache.put(limpia.href, res.clone()).catch(() => {});
    }
    return res;
  } catch (err) {
    return Response.error();
  }
}

async function handleGet(event, req) {
  if (esAsset(req)) return handleAsset(req);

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

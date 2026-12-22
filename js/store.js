// Almacenamiento en el navegador: IndexedDB, con localStorage como respaldo para el estado.

const DB_NAME = 'mi-gym';
const LS_KEY = 'mi-gym-state';
const LS_META = 'mi-gym-sync';
const SAVE_DELAY = 200;

let dbPromise = null;
let dbFailed = false;
let pending = null;
let timer = null;
let writing = Promise.resolve();
let onSaveError = () => {};

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      dbFailed = true;
      resolve(null);
      return;
    }
    let req;
    try {
      req = indexedDB.open(DB_NAME, 1);
    } catch {
      dbFailed = true;
      resolve(null);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos');
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => { dbFailed = true; resolve(null); };
    req.onblocked = () => { dbFailed = true; resolve(null); };
  });
  return dbPromise;
}

/** Ejecuta una operación sobre un almacén y espera a que termine la transacción. */
function run(db, store, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    let result;
    const req = fn(tx.objectStore(store));
    if (req) req.onsuccess = () => { result = req.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transacción cancelada'));
  });
}

function readLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function loadState() {
  const db = await openDb();
  if (db) {
    try {
      const s = await run(db, 'kv', 'readonly', (st) => st.get('state'));
      if (s) return s;
    } catch {
      dbFailed = true;
    }
  }
  return readLocal();
}

async function writeNow() {
  const state = pending;
  pending = null;
  if (!state) return;
  const db = await openDb();
  if (db) {
    try {
      await run(db, 'kv', 'readwrite', (st) => st.put(state, 'state'));
      return;
    } catch {
      dbFailed = true;
    }
  }
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch (err) {
    onSaveError(err);
  }
}

function enqueue() {
  writing = writing.then(writeNow, writeNow);
  return writing;
}

export function saveState(state) {
  pending = state;
  clearTimeout(timer);
  timer = setTimeout(enqueue, SAVE_DELAY);
}

/** Guarda ya lo pendiente. Se puede llamar sin nada pendiente. */
export function flush() {
  clearTimeout(timer);
  timer = null;
  return enqueue().catch(() => {});
}

/**
 * Borra el estado guardado (al cerrar sesión). Cancela lo que estuviera por guardarse,
 * espera a que termine lo que se estaba escribiendo y recién ahí borra.
 */
export async function clearState() {
  clearTimeout(timer);
  timer = null;
  pending = null;
  await writing.catch(() => {});
  const db = await openDb();
  if (db) {
    try { await run(db, 'kv', 'readwrite', (st) => st.delete('state')); } catch { /* se intenta igual en localStorage */ }
  }
  try { localStorage.removeItem(LS_KEY); } catch { /* sin localStorage */ }
}

/* ---------- Datos de la sincronización: { usuario, rev, base, at, held } ---------- */

export async function loadMeta() {
  const db = await openDb();
  if (db) {
    try {
      const m = await run(db, 'kv', 'readonly', (st) => st.get('sync'));
      if (m) return m;
    } catch { /* se prueba en localStorage */ }
  }
  try {
    const raw = localStorage.getItem(LS_META);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Guarda ya (sin espera): la sincronización depende de que quede escrito antes de seguir. */
export async function saveMeta(meta) {
  const db = await openDb();
  if (db) {
    try {
      await run(db, 'kv', 'readwrite', (st) => st.put(meta, 'sync'));
      return;
    } catch { /* se prueba en localStorage */ }
  }
  localStorage.setItem(LS_META, JSON.stringify(meta));
}

export async function clearMeta() {
  const db = await openDb();
  if (db) {
    try { await run(db, 'kv', 'readwrite', (st) => st.delete('sync')); } catch { /* sigue */ }
  }
  try { localStorage.removeItem(LS_META); } catch { /* sin localStorage */ }
}

export function setSaveErrorHandler(fn) {
  onSaveError = typeof fn === 'function' ? fn : () => {};
}

export function photosAvailable() {
  return typeof indexedDB !== 'undefined' && !dbFailed;
}

async function photoDb() {
  const db = await openDb();
  if (!db) throw new Error('Las fotos no están disponibles en este navegador.');
  return db;
}

export async function putPhoto(blob) {
  const db = await photoDb();
  const id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await run(db, 'photos', 'readwrite', (st) => st.put(blob, id));
  return id;
}

export async function getPhoto(id) {
  const db = await openDb();
  if (!db || !id) return undefined;
  try {
    return await run(db, 'photos', 'readonly', (st) => st.get(id));
  } catch {
    return undefined;
  }
}

export async function deletePhoto(id) {
  const db = await photoDb();
  await run(db, 'photos', 'readwrite', (st) => st.delete(id));
}

export async function clearPhotos() {
  const db = await photoDb();
  await run(db, 'photos', 'readwrite', (st) => st.clear());
}

export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) return !!(await navigator.storage.persist());
  } catch {
    // sin soporte: se devuelve false
  }
  return false;
}

// Sincronización con el perfil en el servidor (PLAN.md 13.3 y 13.4).
// El teléfono sigue siendo la fuente de trabajo: guarda todo localmente y, con internet,
// sube el estado entero en segundo plano. Guarda aparte `{ usuario, rev, base }`: `base` es el
// estado que acordó con el servidor la última vez, y sirve para combinar en tres vías.
// Sin DOM: lo que necesita del navegador (fetch, almacenamiento, conexión) se inyecta.

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* ---------- Combinación en tres vías ---------- */

// Secciones que se combinan entrada por entrada: un nivel (por id o día de la semana)…
const FLAT = ['exercises', 'plan', 'days'];
// …y dos niveles (por fecha y, dentro, por ejercicio).
const NESTED = ['log', 'notes'];

/** JSON con las claves ordenadas: dos valores iguales dan el mismo texto. `undefined` → ''. */
export function canon(v) {
  if (v === undefined) return '';
  return JSON.stringify(v, (key, val) => {
    if (!isObj(val)) return val;
    const out = {};
    for (const k of Object.keys(val).sort()) out[k] = val[k];
    return out;
  });
}

export function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

const same = (a, b) => canon(a) === canon(b);

/**
 * Combina una entrada por clave: si lo local es igual a la base, gana lo remoto; si no, gana lo
 * local (lo que cambió este teléfono). Que falte una entrada cuenta como un valor más: un borrado
 * es un cambio.
 */
function mergeMap(base, local, remote) {
  const b = isObj(base) ? base : {};
  const l = isObj(local) ? local : {};
  const r = isObj(remote) ? remote : {};
  const out = {};
  const keys = new Set([...Object.keys(l), ...Object.keys(r), ...Object.keys(b)]);
  for (const k of keys) {
    const lv = has(l, k) ? l[k] : undefined;
    const bv = has(b, k) ? b[k] : undefined;
    const rv = has(r, k) ? r[k] : undefined;
    const pick = same(lv, bv) ? rv : lv;
    if (pick !== undefined) out[k] = clone(pick);
  }
  return out;
}

/**
 * Combina en tres vías el estado de la app. Pura: no toca sus argumentos.
 * - `exercises[id]`, `plan[día]`, `days[día]`, `log[fecha][ejercicio]` y `notes[fecha][ejercicio]`
 *   se deciden por separado (ver mergeMap).
 * - Lo demás (`v`, `demo`…) sale de lo local; si lo local no lo tiene, de lo remoto.
 * `base` puede ser null: entonces todo lo que tenga el teléfono gana, y se suma lo que solo
 * tenga el servidor. El resultado hay que pasarlo por `migrate` antes de usarlo.
 */
export function mergeStates(base, local, remote) {
  const b = isObj(base) ? base : {};
  const l = isObj(local) ? local : {};
  const r = isObj(remote) ? remote : {};
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    if (FLAT.includes(k) || NESTED.includes(k)) continue;
    out[k] = clone(has(l, k) ? l[k] : r[k]);
  }
  for (const k of FLAT) out[k] = mergeMap(b[k], l[k], r[k]);
  for (const k of NESTED) {
    const bm = isObj(b[k]) ? b[k] : {};
    const lm = isObj(l[k]) ? l[k] : {};
    const rm = isObj(r[k]) ? r[k] : {};
    const section = {};
    for (const date of new Set([...Object.keys(lm), ...Object.keys(rm), ...Object.keys(bm)])) {
      const day = mergeMap(bm[date], lm[date], rm[date]);
      if (Object.keys(day).length) section[date] = day;
    }
    out[k] = section;
  }
  return out;
}

/**
 * true si el teléfono tiene registros propios: series (aunque sean borradores), comentarios o
 * ejercicios creados. La rutina sola no cuenta, porque la carga la app. El ejemplo no cuenta.
 */
export function hasOwnData(state) {
  if (!isObj(state) || state.demo === true) return false;
  const filled = (m) => isObj(m) && Object.values(m).some((day) => isObj(day) && Object.keys(day).length > 0);
  return filled(state.log) || filled(state.notes)
    || (isObj(state.exercises) && Object.values(state.exercises).some((ex) => ex && ex.custom === true));
}

/* ---------- Cliente de la API ---------- */

export class ApiError extends Error {
  /** `status` 0 = no hubo respuesta (sin conexión, o tardó demasiado). */
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const MESSAGES = {
  0: 'Sin conexión.',
  401: 'Tu sesión venció. Entrá de nuevo.',
  413: 'Tus datos pasan el máximo que acepta el servidor (5 MB).',
  429: 'Demasiados intentos. Esperá unos minutos y probá de nuevo.',
};

/**
 * Pedidos al servidor, del mismo origen (la cookie de sesión viaja sola).
 * `root`: dónde está la API, relativo a la página (`api/` → `/api/`).
 */
export function createApi({ fetch: fetchFn = (...a) => globalThis.fetch(...a), root = 'api/', timeout = 20000 } = {}) {
  async function call(method, path, body) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), timeout) : 0;
    try {
      let res;
      try {
        res = await fetchFn(root + path, {
          method,
          credentials: 'same-origin',
          cache: 'no-store',
          headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: ctrl ? ctrl.signal : undefined,
        });
      } catch {
        throw new ApiError(0, MESSAGES[0]);
      }
      let data = null;
      if (res.status !== 204) {
        try { data = await res.json(); } catch { data = null; }
      }
      return { status: res.status, data };
    } finally {
      clearTimeout(t);
    }
  }

  function fail({ status, data }) {
    const msg = (isObj(data) && typeof data.error === 'string' && data.error)
      || MESSAGES[status]
      || `El servidor respondió con un error (${status}).`;
    return new ApiError(status, msg);
  }

  return {
    /** `{ usuario }` o ApiError (401 usuario o clave incorrectos, 429 demasiados intentos). */
    async login(usuario, clave) {
      const r = await call('POST', 'entrar', { usuario, clave });
      if (r.status === 200 && isObj(r.data) && typeof r.data.usuario === 'string') return { usuario: r.data.usuario };
      if (r.status === 401 && !(isObj(r.data) && r.data.error)) throw new ApiError(401, 'Usuario o contraseña incorrectos.');
      throw fail(r);
    },
    async logout() {
      const r = await call('POST', 'salir', {});
      if (r.status !== 204 && r.status !== 200) throw fail(r);
    },
    async me() {
      const r = await call('GET', 'yo');
      if (r.status === 200 && isObj(r.data) && typeof r.data.usuario === 'string') return { usuario: r.data.usuario };
      throw fail(r);
    },
    /** `{ rev, estado, actualizado }`; perfil nuevo: rev 0 y estado null. */
    async getState() {
      const r = await call('GET', 'estado');
      if (r.status === 200 && isObj(r.data) && Number.isInteger(r.data.rev)) {
        return { rev: r.data.rev, estado: isObj(r.data.estado) ? r.data.estado : null, actualizado: r.data.actualizado ?? null };
      }
      throw fail(r);
    },
    /** `{ rev, actualizado }` si se guardó; `{ conflict: true, rev, estado, actualizado }` con 409. */
    async putState(baseRev, estado) {
      const r = await call('PUT', 'estado', { baseRev, estado });
      if (r.status === 200 && isObj(r.data) && Number.isInteger(r.data.rev)) {
        return { rev: r.data.rev, actualizado: r.data.actualizado ?? null };
      }
      if (r.status === 409 && isObj(r.data) && Number.isInteger(r.data.rev)) {
        return { conflict: true, rev: r.data.rev, estado: isObj(r.data.estado) ? r.data.estado : null, actualizado: r.data.actualizado ?? null };
      }
      throw fail(r);
    },
  };
}

/* ---------- Ciclo de sincronización ---------- */

const RETRY_MIN = 15000;
const RETRY_MAX = 5 * 60 * 1000;
const MAX_ROUNDS = 6;           // vueltas por ciclo (subir, combinar, volver a subir…) antes de cortar
const FRESH_MS = 30000;         // al volver a primer plano no se pregunta si se habló hace menos

/** Se cerró la sesión mientras había un pedido en camino: lo que llegue se descarta. */
class Stopped extends Error {}

/**
 * Motor de sincronización. Un solo pedido a la vez; si llega otro cambio mientras sube, al
 * terminar vuelve a subir. Nunca bloquea: todo es en segundo plano y los errores quedan en
 * `status()`.
 *
 * Opciones:
 * - `api`: createApi().
 * - `storage`: `{ saveMeta(meta), clearMeta() }` (promesas).
 * - `getState()`: el estado vivo de la app.
 * - `adopt(next)`: la app reemplaza su estado por `next` (lo migra, aplica la rutina, lo guarda
 *   en el teléfono y redibuja). Puede devolver una promesa; se espera antes de guardar la `base`,
 *   para que nunca quede guardada una base más nueva que el estado.
 * - `onChange(status)`, `onUnauthorized()`.
 * - `isOnline()`, `now()`, `setTimer`, `clearTimer`, `delay` (espera después de cada cambio), `warn`.
 */
export function createSync({
  api,
  storage,
  getState,
  adopt,
  onChange = () => {},
  onUnauthorized = () => {},
  isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false,
  now = () => Date.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  delay = 5000,
  warn = (...args) => console.warn(...args),
} = {}) {
  let meta = null;              // { usuario, rev, base, at, held }; rev null = todavía no se habló con el servidor
  let expired = false;          // el servidor respondió 401: hace falta entrar de nuevo
  let kind = 'off';             // off | nosession | demo | syncing | ok | offline | error
  let message = '';
  let running = null;
  let again = false;
  let timer = 0;
  let retryMs = 0;
  let epoch = 0;                // cambia al cerrar sesión: corta los ciclos que estaban en camino
  let lastContact = 0;          // última vez que el servidor respondió (en memoria)

  function status() {
    return { kind, message, at: meta?.at ?? null, pending: hasPending(), usuario: meta?.usuario ?? null };
  }

  function set(k, msg = '') {
    if (k === kind && msg === message) return;
    kind = k;
    message = msg;
    try { onChange(status()); } catch (err) { console.error(err); }
  }

  /** Lo que el teléfono tendría que subir (el estado real; durante el ejemplo, el guardado aparte). */
  function realState() {
    const st = getState();
    if (st && st.demo === true) return meta && meta.held !== undefined ? meta.held : null;
    return st;
  }

  function hasPending() {
    if (!meta) return false;
    const st = realState();
    if (!st) return false;
    if (meta.rev === null) return true;
    return canon(st) !== canon(meta.base ?? undefined);
  }

  async function saveMeta() {
    try {
      await storage.saveMeta(meta);
    } catch (err) {
      warn('No se pudo guardar la sincronización:', err);
    }
  }

  /** Corta si se cerró la sesión mientras se esperaba algo. */
  function check(my) {
    if (my !== epoch) throw new Stopped();
  }

  /** Reemplaza el estado de la app por `next` si es distinto del actual. */
  async function adoptIfDifferent(next, my) {
    check(my);
    if (canon(next) !== canon(getState())) await adopt(next);
    check(my);
  }

  /** Incorpora lo que tiene el servidor combinándolo con lo de este teléfono. */
  async function absorb(remote, my) {
    if (!remote.estado) {
      // El servidor no tiene nada (perfil vacío o recreado): se sube lo del teléfono, no se borra.
      meta = { ...meta, rev: remote.rev, base: null };
      await saveMeta();
      return;
    }
    const cur = getState();
    if (cur.demo === true) return;               // se pasó al ejemplo mientras tanto: se espera
    // Si la versión del servidor es más vieja que la última que acordamos, se restauró una copia:
    // lo del servidor no es "lo más nuevo". Se combina sin base (se suma todo y en conflicto gana
    // el teléfono), así no se borran del teléfono las sesiones posteriores a esa copia.
    const restored = Number.isInteger(meta.rev) && remote.rev < meta.rev;
    const merged = mergeStates(restored ? null : (meta.base ?? null), cur, remote.estado);
    await adoptIfDifferent(merged, my);
    meta = { ...meta, rev: remote.rev, base: clone(remote.estado) };
    await saveMeta();
  }

  /** Primera vez en este teléfono: reglas de PLAN.md 13.4. */
  async function firstContact(my) {
    const remote = await api.getState();
    check(my);
    lastContact = now();
    const cur = getState();
    if (cur.demo === true) return;
    if (remote.rev > 0 && remote.estado) {
      // Si el teléfono no tiene registros propios se toma lo del servidor; si los dos tienen,
      // se combinan con base vacía (en conflicto gana el teléfono).
      const next = hasOwnData(cur) ? mergeStates(null, cur, remote.estado) : clone(remote.estado);
      await adoptIfDifferent(next, my);
      meta = { ...meta, rev: remote.rev, base: clone(remote.estado), at: now() };
    } else {
      meta = { ...meta, rev: remote.rev, base: null };
    }
    await saveMeta();
  }

  async function cycle(my) {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      check(my);
      if (!meta || !meta.usuario) return set('off');
      if (expired) return set('nosession', MESSAGES[401]);
      const st = getState();
      if (!st) return;
      if (st.demo === true) return set('demo');
      if (!isOnline()) return set('offline');

      if (meta.rev === null) {
        set('syncing');
        await firstContact(my);
        continue;
      }

      const snap = clone(st);
      if (canon(snap) !== canon(meta.base ?? undefined)) {
        set('syncing');
        const res = await api.putState(meta.rev, snap);
        check(my);
        lastContact = now();
        if (res.conflict) {
          await absorb(res, my);
          continue;
        }
        meta = { ...meta, rev: res.rev, base: snap, at: now() };
        await saveMeta();
        continue;                                  // por si cambió algo mientras subía
      }

      set('syncing');
      const remote = await api.getState();
      check(my);
      lastContact = now();
      if (remote.rev !== meta.rev || (!remote.estado && meta.base)) {
        await absorb(remote, my);
        continue;
      }
      // Solo se confirma: la hora queda en memoria para no reescribir la base en cada vuelta.
      meta = { ...meta, at: now() };
      retryMs = 0;
      return set('ok');
    }
    // Muchas vueltas seguidas (otro teléfono subiendo a la vez): se reintenta en un rato.
    retry();
    set('ok');
  }

  function retry() {
    retryMs = Math.min(RETRY_MAX, retryMs ? retryMs * 2 : RETRY_MIN);
    schedule(retryMs);
  }

  async function cycleSafe() {
    const my = epoch;
    try {
      await cycle(my);
    } catch (err) {
      if (err instanceof Stopped || my !== epoch) return;
      const code = err && err.status;
      if (code === 401) {
        expired = true;
        set('nosession', MESSAGES[401]);
        try { onUnauthorized(); } catch (e) { console.error(e); }
      } else if (code === 0) {
        set('offline');
        retry();
      } else {
        warn('Sincronización:', err);
        set('error', (err && err.message) || 'No se pudo respaldar.');
        retry();
      }
    }
  }

  /** Sincroniza ya. Si ya hay un ciclo en marcha, se encadena otro al terminar. */
  function syncNow() {
    clearTimer(timer);
    timer = 0;
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      try {
        do {
          again = false;
          await cycleSafe();
        } while (again);
      } finally {
        running = null;
      }
    })();
    return running;
  }

  /** Sincroniza dentro de `ms` (por defecto, la espera después de un cambio). */
  function schedule(ms = delay) {
    if (!meta || !meta.usuario) return;
    if (running && ms <= delay) {
      again = true;
      return;
    }
    clearTimer(timer);
    timer = setTimer(() => {
      timer = 0;
      syncNow();
    }, ms);
  }

  /** Olvida la sesión en memoria y corta lo que estuviera en camino (sin pedidos ni almacenamiento). */
  function stop() {
    epoch += 1;
    clearTimer(timer);
    timer = 0;
    meta = null;
    expired = false;
    set('off');
  }

  return {
    status,
    hasPending,
    syncNow,
    schedule,
    stop,
    /** Al volver a primer plano: sube si hay algo pendiente, o pregunta si hace rato que no se habla. */
    wake() {
      if (!meta || expired) return;
      if (hasPending() || now() - lastContact > FRESH_MS || kind === 'offline' || kind === 'error') syncNow();
    },
    /** Arranca con lo guardado en el teléfono (o null si nunca se entró). */
    init(saved) {
      meta = isObj(saved) && typeof saved.usuario === 'string' && saved.usuario
        ? {
          usuario: saved.usuario,
          rev: Number.isInteger(saved.rev) ? saved.rev : null,
          base: saved.base ?? null,
          at: saved.at ?? null,
          ...(saved.held !== undefined ? { held: saved.held } : {}),
        }
        : null;
      expired = false;
      set(meta ? 'ok' : 'off');
    },
    user: () => meta?.usuario ?? null,
    isExpired: () => expired,
    /**
     * Después de entrar con éxito. Si el teléfono tenía datos de otro usuario devuelve
     * `{ switched: true }`: la app tiene que haber borrado lo local antes (ver stop()).
     */
    async signIn(usuario) {
      expired = false;
      if (meta && meta.usuario === usuario) {
        set('ok');
        return { switched: false };
      }
      const switched = !!meta;
      epoch += 1;
      meta = { usuario, rev: null, base: null, at: null };
      await saveMeta();
      set('ok');
      return { switched };
    },
    /**
     * Cierra la sesión en el servidor (si se puede) y olvida todo lo de la sincronización.
     * Devuelve true si el servidor confirmó la salida.
     */
    async signOut() {
      stop();
      let closed = false;
      try {
        await api.logout();
        closed = true;
      } catch { /* sin conexión: queda la cookie hasta que venza o se reintente */ }
      try { await storage.clearMeta(); } catch { /* nada */ }
      return closed;
    },
    /** Al cargar el ejemplo: guarda aparte el estado real para devolverlo al salir. */
    async holdForDemo(real) {
      if (!meta) return;
      meta = { ...meta, held: clone(real) };
      await saveMeta();
    },
    /** Al salir del ejemplo: el estado real guardado aparte, o lo último acordado con el servidor. */
    takeHeld() {
      if (!meta) return null;
      const real = meta.held !== undefined ? meta.held : meta.base;
      return real ? clone(real) : null;
    },
    /** Al importar, borrar todo o salir del ejemplo: lo guardado aparte ya no sirve. */
    async dropHeld() {
      if (!meta || meta.held === undefined) return;
      const { held, ...rest } = meta;
      meta = rest;
      await saveMeta();
    },
  };
}

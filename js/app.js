// Interfaz de Mi Gym: rutas por hash, pantallas y eventos.
// Toda la lógica de datos vive en state.js; acá solo se dibuja y se reacciona.

import {
  toISO, isISO, addDays, weekday, mondayOf, dayName, dayLetter,
  fmtDate, fmtDateLong, fmtDateTiny, fmtGap,
  fmtNum, fmtInt, parseNum, fmtDiff, plural,
  doneSets, sessionStats, compareStats, setDiff, history, previousSession, fmtSets, niceScale,
} from './stats.js';
import {
  freshState, migrate, demoState, dayExercises, getSets, hasStored,
  setField, stepField, toggleDone, addSet, removeLastSet,
  togglePlan, movePlan, addExercise, updateExercise, deleteExercise,
  exportData, importData,
  dayTitle, targetFor, planLabels, applyRoutine,
  NOTE_CHIPS, getNote, setNote, pendingNote, setNoteDone,
} from './state.js';
import { ROUTINES } from './routine.js';
import {
  loadState, saveState, flush, setSaveErrorHandler, clearState, loadMeta, saveMeta, clearMeta,
  photosAvailable, putPhoto, getPhoto, deletePhoto, clearPhotos, requestPersistence,
} from './store.js';
import { createApi, createSync } from './sync.js';
import { GROUPS, BASE_EXERCISES, hasFigure, figureSVG } from './library.js';
import { mediaFor, MEDIA_CREDIT, PLAYER_BASE } from './media.js';

/* ---------- Constantes ---------- */

const TOP = ['hoy', 'progreso', 'biblioteca', 'ajustes'];
const TOP_LABEL = { hoy: 'Hoy', progreso: 'Progreso', biblioteca: 'Biblioteca', ajustes: 'Ajustes' };
const TABS = ['registrar', 'tecnica', 'historial'];
const TAB_LABEL = { registrar: 'Registrar', tecnica: 'Técnica', historial: 'Historial' };
const NAV = [
  ['hoy', 'Hoy', 'dumbbell'],
  ['progreso', 'Progreso', 'trend'],
  ['biblioteca', 'Biblioteca', 'list'],
  ['ajustes', 'Ajustes', 'sliders'],
];
const METRICS = [
  { key: 'maxKg', label: 'Peso máx.', long: 'Peso máximo' },
  { key: 'volume', label: 'Volumen', long: 'Volumen total', big: true },
  { key: 'reps', label: 'Repeticiones', long: 'Repeticiones totales' },
  { key: 'sets', label: 'Series', long: 'Series hechas' },
  { key: 'e1rm', label: '1RM est.', long: '1RM estimado' },
];
const WEIGHT_STEPS = [0.5, 1, 1.25, 2, 2.5, 5, 10];
const REST_STEP = 15;
const REST_MAX = 600;
const PHOTO_MAX_SIDE = 1280;
const CHART_SESSIONS = 12;
const SPARK_SESSIONS = 8;

const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  dumbbell: '<path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
  note: '<path d="M4 5h16v11H9l-5 4V5z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  rotate: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
};

/* ---------- Estado de la interfaz (no se guarda) ---------- */

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');

let state = null;
let saveDisabled = false;
let persistenceAsked = false;
let installPrompt = null;
let firstRender = true;
let lastToday = today();

const ui = {
  route: { name: 'hoy' },
  date: lastToday,              // día seleccionado en Hoy
  back: { hash: '#hoy', label: 'Hoy' },
  canPop: false,
  editPlan: false,
  confirm: null,
  addTo: null,                  // día de la semana al que se agregan ejercicios desde la Biblioteca
  query: '',
  group: '',
  newEx: false,
  newName: '',
  newGroup: GROUPS[0],
  listEdit: null,               // 'cues' | 'errors'
  metric: 'maxKg',
  histSel: null,                // { id, date }
  pendingImport: null,
  importError: '',
  focusAfter: null,
  noteEdit: null,               // { id, date }: nota "para la próxima" que se está editando arriba
  noteNext: true,               // si el comentario nuevo va "para la próxima" (hasta que tenga texto)
  login: null,                  // { reason: 'first' | 'expired' | 'out' } mientras se muestra la entrada
  loginUser: '',
  loginError: '',
  loginInvalid: false,          // el error es de los datos escritos (no de la conexión)
  loginBusy: false,
  showPass: false,
  logoutBusy: false,
  animFull: null,               // id del ejercicio con el maniquí en pantalla completa
};

/* ---------- Perfil y respaldo (sync.js) ---------- */

// Si el cierre de sesión no llegó al servidor, se reintenta al abrir y no se entra sola.
const LOGOUT_KEY = 'mi-gym-salir';

const api = createApi();
const sync = createSync({
  api,
  storage: { saveMeta, clearMeta },
  getState: () => state,
  adopt: adoptState,
  onChange: () => { if (!ui.login && ui.route.name === 'ajustes') render(); },
  onUnauthorized: () => showLogin('expired'),
});

// Maniquí 3D de Técnica (Open Exercises 3D). Hay un solo reproductor vivo a la vez: se crea al
// abrir Técnica de un ejercicio con maniquí y se destruye al salir (ver sync3d).
const stage3d = {
  holder: null,                 // nodo del escenario donde vive el canvas (no lo toca el redibujo)
  canvas: null,
  player: null,
  id: null,                     // ejercicio que muestra
  token: 0,                     // cambia en cada arranque o cierre: descarta cargas viejas
  status: 'idle',               // 'loading' | 'ready' | 'error'
  playing: true,
  slow: false,
  focus: null,                  // músculo resaltado (slug del catálogo)
};
let stageHintSeen = false;      // "Arrastrá para girar" se oculta al primer toque
let playerModule = null;        // promesa del import() de player.js (1,3 MB): solo una vez
let playerFails = 0;            // el navegador recuerda un import() fallido: al reintentar se cambia la dirección

let timer = null;               // { endAt, total, exId }
let timerInterval = 0;

const scrollMemory = new Map();
const photoURLs = new Map();    // id → objectURL, o null si la foto no está
const photoLoading = new Set();

/* ---------- Utilidades ---------- */

function today() {
  return toISO(new Date());
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

function icon(name, size = 20, stroke = 2) {
  return `<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
}

function norm(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function fmtClock(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function yearSuffix(iso) {
  return iso.slice(0, 4) !== today().slice(0, 4) ? ` de ${iso.slice(0, 4)}` : '';
}

function fmtDateY(iso) {
  return fmtDate(iso) + (iso.slice(0, 4) !== today().slice(0, 4) ? ` ${iso.slice(0, 4)}` : '');
}

function exHash(id, tab, date) {
  return `#ej/${encodeURIComponent(id)}/${tab}${date ? '/' + date : ''}`;
}

function safeDecode(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}

function planOf(wd) {
  return (state.plan[wd] || []).filter((id) => state.exercises[id]);
}

/** "3 × 6–8", o "3 × 10" si el objetivo es un número fijo de repeticiones. */
function fmtTarget(t) {
  return `${t.sets} × ${t.min === t.max ? t.min : `${t.min}–${t.max}`}`;
}

/**
 * Carga los días de la rutina del usuario que entró (routine.js) que falten. Solo los que traen
 * un `rev` más nuevo que el del día: si otro teléfono con una versión más nueva de la app ya
 * subió la rutina nueva, esta no la pisa con la vieja. Devuelve los días de la semana que cargó.
 */
function loadRoutine(target) {
  const user = sync.user();
  if (!user || !Object.prototype.hasOwnProperty.call(ROUTINES, user)) return [];
  try {
    const newer = {};
    for (const [wd, day] of Object.entries(ROUTINES[user] || {})) {
      if (day && Number.isFinite(day.rev) && day.rev > (target.days?.[wd]?.rev || 0)) newer[wd] = day;
    }
    return applyRoutine(target, newer);
  } catch (err) {
    console.error(err);
    return [];
  }
}

function dayHasDone(date) {
  const day = state.log[date];
  return !!day && Object.values(day).some((sets) => doneSets(sets).length > 0);
}

function isPristine() {
  return Object.values(state.plan).every((ids) => !ids || !ids.length)
    && Object.values(state.log).every((day) => !day || !Object.keys(day).length);
}

function hasUserData() {
  return !isPristine() || Object.values(state.exercises).some((ex) => ex.custom);
}

function quiet(p) {
  try { Promise.resolve(p).catch(() => {}); } catch { /* nada */ }
}

let toastTimer = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
}

function persist() {
  if (saveDisabled) return;
  saveState(state);
  sync.schedule();
  if (!persistenceAsked) {
    persistenceAsked = true;
    quiet(requestPersistence());
  }
}

function commit() {
  persist();
  render();
}

function canUsePhotos() {
  try { return !!photosAvailable(); } catch { return false; }
}

/** El maniquí 3D del ejercicio (ver media.js), o null. Los ejercicios propios no tienen. */
function mediaOf(ex) {
  if (!ex || ex.custom) return null;
  let m = null;
  try { m = mediaFor(ex.id); } catch { return null; }
  return m && typeof m.model === 'string' && m.model && typeof m.thumb === 'string' && m.thumb ? m : null;
}

function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/**
 * Miniatura de 76 px para las listas: la imagen quieta del maniquí (fondo transparente) sobre
 * fondo oscuro. Sin maniquí: un recuadro gris del mismo tamaño, para que la lista no quede
 * desalineada. La marca (1, 2, A1…) va encima.
 */
function thumbHTML(ex, tag = '') {
  const m = mediaOf(ex);
  const inner = m
    ? `<img src="${esc(m.thumb)}" alt="" width="76" height="76" loading="lazy" decoding="async">`
    : icon('dumbbell', 26, 2);
  return `<span class="thumb${m ? '' : ' thumb-none'}">${inner}${tag}</span>`;
}

/* ---------- Rutas ---------- */

function parseRoute() {
  const parts = location.hash.replace(/^#/, '').split('/').map(safeDecode);
  if (parts[0] === 'ej' && parts[1] && state.exercises[parts[1]]) {
    return {
      name: 'ej',
      id: parts[1],
      tab: TABS.includes(parts[2]) ? parts[2] : 'registrar',
      date: isISO(parts[3]) ? parts[3] : null,
    };
  }
  return { name: TOP.includes(parts[0]) ? parts[0] : 'hoy' };
}

function onHashChange(initial = false) {
  const prev = ui.route;
  const r = parseRoute();
  ui.animFull = null;
  if (r.name === 'ej') {
    if (prev.name !== 'ej') {
      ui.back = !initial && TOP.includes(prev.name)
        ? { hash: '#' + prev.name, label: TOP_LABEL[prev.name] }
        : { hash: '#hoy', label: 'Hoy' };
      ui.canPop = !initial;
    }
    if (prev.name !== 'ej' || prev.id !== r.id) {
      ui.listEdit = null;
      ui.histSel = null;
      ui.noteEdit = null;
      ui.noteNext = true;
    }
  } else {
    ui.canPop = false;
    if (r.name !== 'biblioteca') {
      ui.addTo = null;
      ui.newEx = false;
    }
  }
  if (r.name !== prev.name || r.id !== prev.id) {
    ui.confirm = null;
    ui.importError = '';
    ui.pendingImport = null;
  }
  ui.route = r;
  render();
}

function cur() {
  const r = ui.route;
  if (r.name !== 'ej' || !state.exercises[r.id]) return {};
  return { id: r.id, date: r.date || ui.date, ex: state.exercises[r.id] };
}

/* ---------- Dibujo con reconciliación mínima ----------
   Se compara el HTML nuevo con el DOM actual nodo por nodo y solo se cambia lo distinto.
   Así no se pierde el foco, la posición del scroll ni lo que el usuario está escribiendo. */

function sameNode(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return false;
  if (a.nodeType !== 1) return true;
  return a.getAttribute('data-key') === b.getAttribute('data-key');
}

function morphElement(a, b) {
  for (let k = a.attributes.length - 1; k >= 0; k--) {
    const name = a.attributes[k].name;
    if (!b.hasAttribute(name)) a.removeAttribute(name);
  }
  for (const { name, value } of b.attributes) {
    if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  }
  const focused = a === document.activeElement;
  switch (a.nodeName) {
    case 'INPUT':
      if (a.type === 'checkbox' || a.type === 'radio') {
        a.checked = b.hasAttribute('checked');
      } else if (a.type !== 'file' && !focused && !a.hasAttribute('data-keep-value')) {
        // data-keep-value: el valor lo maneja solo el usuario (la contraseña no se dibuja).
        const v = b.getAttribute('value') ?? '';
        if (a.value !== v) a.value = v;
      }
      return;
    case 'TEXTAREA': {
      const v = b.textContent;
      if (a.defaultValue !== v) a.defaultValue = v;
      if (!focused && a.value !== v) a.value = v;
      return;
    }
    case 'SELECT': {
      morphChildren(a, b);
      const v = b.getAttribute('data-value');
      if (!focused && v !== null && a.value !== v) a.value = v;
      return;
    }
    default:
      morphChildren(a, b);
  }
}

function morphChildren(from, to) {
  let a = from.firstChild;
  let b = to.firstChild;
  while (b) {
    const nextB = b.nextSibling;
    if (!a) {
      from.appendChild(b);
      b = nextB;
      continue;
    }
    const nextA = a.nextSibling;
    if (sameNode(a, b)) {
      // data-keep: lo maneja el código a mano (el canvas del maniquí); el redibujo no lo toca.
      if (a.nodeType === 1 && !a.hasAttribute('data-keep')) morphElement(a, b);
      else if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    } else {
      from.replaceChild(b, a);
    }
    a = nextA;
    b = nextB;
  }
  while (a) {
    const next = a.nextSibling;
    from.removeChild(a);
    a = next;
  }
}

function patch(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;

  const oldScrollers = new Set(app.querySelectorAll('[data-scroll]'));
  oldScrollers.forEach((el) => scrollMemory.set(el.dataset.scroll, el.scrollTop));
  const active = document.activeElement;
  const hadFocus = !!active && active !== document.body && app.contains(active);
  const focusKey = hadFocus ? active.getAttribute('data-focus') : null;
  const oldKey = app.firstElementChild ? app.firstElementChild.getAttribute('data-key') : null;

  morphChildren(app, tpl.content);

  for (const el of app.querySelectorAll('[data-scroll]')) {
    if (!oldScrollers.has(el)) el.scrollTop = scrollMemory.get(el.dataset.scroll) || 0;
  }

  const newKey = app.firstElementChild ? app.firstElementChild.getAttribute('data-key') : null;
  let target = null;
  if (ui.focusAfter) {
    target = document.getElementById(ui.focusAfter);
    ui.focusAfter = null;
  } else if (hadFocus && !active.isConnected) {
    if (focusKey) target = app.querySelector(`[data-focus="${CSS.escape(focusKey)}"]:not(:disabled)`);
    if (!target && oldKey !== newKey) target = app.querySelector('h1');
  } else if (!firstRender && !hadFocus && oldKey !== newKey) {
    target = app.querySelector('h1');
  }
  if (target) target.focus({ preventScroll: target.nodeName === 'H1' });
  firstRender = false;
}

function render() {
  if (!state) return;
  if (ui.login) {
    patch(viewLogin());
    return;
  }
  let r = ui.route;
  if (r.name === 'ej' && !state.exercises[r.id]) r = { name: 'hoy' };
  if (ui.animFull && (r.name !== 'ej' || r.id !== ui.animFull || r.tab !== 'tecnica' || !mediaOf(state.exercises[r.id])
    || stage3d.id !== r.id || stage3d.status !== 'ready')) {
    ui.animFull = null;
  }
  let screen;
  switch (r.name) {
    case 'ej': screen = viewExercise(r); break;
    case 'progreso': screen = viewProgreso(); break;
    case 'biblioteca': screen = viewBiblioteca(); break;
    case 'ajustes': screen = viewAjustes(); break;
    default: screen = viewHoy();
  }
  const html = screen
    + `<div class="rest-slot"${ui.animFull ? ' inert' : ''}>${restBarHTML(r.name === 'ej')}</div>`
    + (r.name === 'ej' ? '' : navHTML(r.name))
    + (ui.animFull ? animFullHTML(state.exercises[ui.animFull]) : '');
  patch(html);
  sync3d();
}

/* ---------- Piezas comunes ---------- */

function navHTML(current) {
  const links = NAV.map(([key, label, ic]) => `
    <a class="tab" href="#${key}" data-action="nav"${key === current ? ' aria-current="page"' : ''}>
      ${icon(ic, 22)}<span>${label}</span>
    </a>`).join('');
  return `<nav class="tabbar" aria-label="Secciones de la app">${links}</nav>`;
}

function topHeader(eyebrow, title, actions = '', extra = '') {
  return `
    <header class="head">
      <div class="head-row">
        <div class="head-titles">
          <p class="eyebrow">${eyebrow}</p>
          <h1 class="title" tabindex="-1">${title}</h1>
        </div>
        ${actions ? `<div class="head-actions">${actions}</div>` : ''}
      </div>
      ${extra}
    </header>`;
}

function confirmBox(textHTML, okLabel, okAction, danger = false) {
  return `
    <div class="confirm" role="group" aria-label="Confirmación">
      <p>${textHTML}</p>
      <div class="row">
        <button type="button" class="btn btn-ghost" data-action="cancel-confirm" data-focus="confirm">Cancelar</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-accent'}" data-action="${okAction}">${okLabel}</button>
      </div>
    </div>`;
}

function askButton(key, label, cls) {
  return `<button type="button" class="btn ${cls}" data-action="ask" data-confirm="${key}" data-focus="confirm">${label}</button>`;
}

function restBarHTML(atBottom) {
  if (!timer) return '';
  const left = Math.max(0, timer.endAt - Date.now());
  const ex = state.exercises[timer.exId];
  return `
    <section class="restbar${atBottom ? ' at-bottom' : ''}" aria-label="Descanso">
      <div class="restbar-row">
        <div class="restbar-info">
          <span class="restbar-label">Descanso${ex ? ' · ' + esc(ex.name) : ''}</span>
          <span class="rest-time" id="rest-time" role="timer">${fmtClock(Math.ceil(left / 1000))}</span>
        </div>
        <div class="restbar-actions">
          <button type="button" class="btn btn-sm btn-ghost" data-action="timer-add">+15 s</button>
          <button type="button" class="btn btn-sm btn-accent" data-action="timer-skip">Saltar</button>
        </div>
      </div>
      <div class="rest-track"><div class="rest-fill" id="rest-fill" style="transform: scaleX(${(left / timer.total).toFixed(4)})"></div></div>
    </section>`;
}

/* ---------- Hoy ---------- */

function viewHoy() {
  const t = today();
  const date = ui.date;
  const wd = weekday(date);
  const plan = planOf(wd);
  const ids = dayExercises(state, date).filter((id) => state.exercises[id]);
  const editing = ui.editPlan && plan.length > 0;
  const rel = date === t ? 'Hoy · ' : date === addDays(t, 1) ? 'Mañana · ' : date === addDays(t, -1) ? 'Ayer · ' : '';

  const monday = mondayOf(date);
  let week = '';
  for (let k = 0; k < 7; k++) {
    const d = addDays(monday, k);
    const w = k + 1;
    const planned = planOf(w).length;
    const did = dayHasDone(d);
    const info = [
      planned ? `${planned} ${plural(planned, 'ejercicio', 'ejercicios')}` : 'sin ejercicios',
      did ? 'con series hechas' : '',
    ].filter(Boolean).join(', ');
    const dot = did ? ' dot-done' : planned ? ' dot-plan' : '';
    week += `
      <button type="button" class="day${d === t ? ' is-today' : ''}" data-action="pick-day" data-date="${d}"
        aria-pressed="${d === date}"${d === t ? ' aria-current="date"' : ''}
        aria-label="${dayName(w)} ${fmtDateLong(d)}, ${info}">
        <span class="day-letter" aria-hidden="true">${dayLetter(w)}</span>
        <span class="day-num" aria-hidden="true">${Number(d.slice(8))}</span>
        <span class="dot${dot}" aria-hidden="true"></span>
      </button>`;
  }

  const actions = `
    ${date !== t ? '<button type="button" class="btn btn-sm btn-ghost" data-action="go-today">Hoy</button>' : ''}
    <button type="button" class="icon-btn" data-action="week" data-dir="-1" aria-label="Semana anterior">${icon('back', 22)}</button>
    <button type="button" class="icon-btn" data-action="week" data-dir="1" aria-label="Semana siguiente">${icon('next', 22)}</button>`;

  const header = topHeader(
    esc(rel + fmtDateLong(date) + yearSuffix(date)),
    esc(dayName(wd)),
    actions,
    `<div class="week" role="group" aria-label="Días de la semana">${week}</div>`,
  );

  let body = '';
  if (state.demo) body += demoNotice();

  if (isPristine() && !state.demo) {
    body += `
      <section class="card welcome">
        <h2>Armá tu rutina</h2>
        <p>Elegí qué ejercicios hacés cada día de la semana. En el gimnasio, registrá cada serie con su peso y sus repeticiones, y la próxima vez vas a ver si mejoraste.</p>
        <button type="button" class="btn btn-accent" data-action="add-exercise">${icon('plus', 18, 2.4)}<span>Agregar ejercicio</span></button>
        ${ui.confirm === 'demo-load'
          ? confirmBox(sync.user() ? DEMO_LOAD_LINKED : 'Los datos de ejemplo reemplazan tus ejercicios propios.', 'Cargar ejemplo', 'do-demo-load')
          : '<button type="button" class="btn btn-ghost" data-action="demo-load" data-focus="confirm">Probar con datos de ejemplo</button>'}
      </section>`;
  } else {
    let complete = 0;
    let notes = 0;
    const labels = planLabels(state, wd);
    // Si algún ejercicio del día tiene maniquí, todos llevan miniatura (gris si no tienen).
    const thumbs = ids.some((id) => mediaOf(state.exercises[id]));
    const cards = ids.map((id) => {
      const card = hoyCard(id, date, plan, editing, wd, labels[id], thumbs);
      if (card.complete) complete += 1;
      if (card.note) notes += 1;
      return card.html;
    }).join('');
    const summary = ids.length
      ? `${ids.length} ${plural(ids.length, 'ejercicio', 'ejercicios')} · ${complete} ${plural(complete, 'completo', 'completos')}`
      : 'Día de descanso';
    const title = plan.length ? dayTitle(state, wd) : '';
    body += `
      <div class="list-head">
        <div class="list-titles">
          ${title ? `<h2 class="day-plan">${esc(title)}</h2>` : ''}
          <p class="list-summary">${summary}</p>
          ${notes ? `<p class="list-notes">${notes} ${plural(notes, 'nota tuya', 'notas tuyas')} para ${date === today() ? 'hoy' : 'este día'}</p>` : ''}
        </div>
        ${plan.length ? `<button type="button" class="btn btn-sm btn-quiet" data-action="plan-edit" aria-pressed="${editing}">Editar</button>` : ''}
      </div>
      ${ids.length ? `<ul class="cards">${cards}</ul>` : '<p class="empty">Este día no tiene ejercicios cargados. Agregá los que vas a entrenar.</p>'}
      <button type="button" class="btn btn-dashed" data-action="add-exercise">${icon('plus', 18, 2.4)}<span>Agregar ejercicio</span></button>`;
  }

  return `
    <div class="screen" data-key="hoy">
      ${header}
      <main class="scroll" data-scroll="hoy">${body}</main>
    </div>`;
}

function hoyCard(id, date, plan, editing, wd, label, thumbs) {
  const ex = state.exercises[id];
  const sets = getSets(state, date, id);
  const done = doneSets(sets);
  const prev = previousSession(state.log, id, date);
  const target = targetFor(state, date, id);
  const tag = label
    ? `<span class="ex-tag${target?.superset ? ' ex-tag-super' : ''}">${esc(label)}</span>`
    : '';
  const complete = done.length > 0 && done.length === sets.length;
  const status = complete ? ' complete' : done.length ? ' partial' : '';
  const pos = plan.indexOf(id);
  const name = esc(ex.name);
  const pending = pendingNote(state, id, date);
  const note = pending && !pending.doneHere ? pending : null;

  const controls = editing && pos >= 0 ? `
    <div class="ex-card-edit">
      <button type="button" class="icon-btn icon-btn-line" data-action="plan-move" data-id="${esc(id)}" data-dir="-1"
        data-focus="move:${esc(id)}" aria-label="Subir ${name}"${pos === 0 ? ' disabled' : ''}>${icon('up', 20, 2.2)}</button>
      <button type="button" class="icon-btn icon-btn-line" data-action="plan-move" data-id="${esc(id)}" data-dir="1"
        data-focus="move:${esc(id)}" aria-label="Bajar ${name}"${pos === plan.length - 1 ? ' disabled' : ''}>${icon('down', 20, 2.2)}</button>
      <button type="button" class="btn btn-sm btn-danger-ghost" data-action="plan-remove" data-id="${esc(id)}"
        aria-label="Quitar ${name} del ${dayName(wd).toLowerCase()}">Quitar</button>
    </div>` : '';

  const thumb = thumbs
    ? thumbHTML(ex, label ? `<span class="thumb-tag${target?.superset ? ' thumb-tag-super' : ''}">${esc(label)}</span>` : '')
    : '';

  const html = `
    <li class="ex-card${status}" data-key="${esc(id)}">
      <a class="ex-card-link${thumbs ? ' has-thumb' : ''}" href="${esc(exHash(id, 'registrar', date))}">
        ${thumb}
        <span class="ex-card-body">
        <span class="ex-card-top">
          <span class="ex-ident">
            <span class="ex-name">${thumbs ? '' : tag}${name}</span>
            <span class="ex-group">${esc(target?.zone || ex.group)}</span>
          </span>
          <span class="ex-progress">
            <span class="ex-progress-num">${done.length}/${sets.length}</span>
            <span class="ex-progress-label">series</span>
          </span>
        </span>
        <span class="stat-row">
          ${target ? `
          <span class="stat stat-goal">
            <span class="stat-label">Objetivo</span>
            <span class="stat-value">${esc(fmtTarget(target))}</span>
          </span>` : ''}
          <span class="stat">
            <span class="stat-label">${prev ? 'Última vez · ' + esc(fmtDateY(prev.date)) : 'Última vez'}</span>
            <span class="stat-value">${prev ? esc(fmtSets(prev.sets)) : '<span class="muted">Primera vez</span>'}</span>
          </span>
        </span>
        ${note ? `
        <span class="ex-note">${icon('note', 14, 2.4)}<span>${esc(note.text)}</span></span>` : ''}
        ${done.length ? `
        <span class="stat stat-today">
          <span class="stat-label">${date === today() ? 'Hoy' : 'Ese día'}</span>
          <span class="stat-value">${esc(fmtSets(done))}</span>
        </span>` : ''}
        </span>
      </a>
      ${controls}
    </li>`;
  return { html, complete, note: !!note };
}

// Con sesión, el ejemplo no pisa lo real: se guarda aparte y vuelve al salir (ver do-demo-load).
const DEMO_LOAD_LINKED = 'Mientras mirás el ejemplo, tus datos quedan guardados aparte y no se respalda nada. Al salir, vuelven.';
const DEMO_EXIT_LINKED = 'Se borran los datos de ejemplo y vuelven los tuyos.';

function demoNotice() {
  return `
    <section class="notice" aria-label="Datos de ejemplo">
      <p><strong>Estás viendo datos de ejemplo.</strong> Probá registrar series y mirá el historial y el progreso.${sync.user() ? ' Nada de esto se sube a tu perfil.' : ''}</p>
      ${ui.confirm === 'demo-exit'
        ? confirmBox(sync.user() ? DEMO_EXIT_LINKED : 'Se borran los datos de ejemplo y queda tu rutina, sin ningún registro.', 'Sí, empezar', 'do-demo-exit')
        : askButton('demo-exit', sync.user() ? 'Volver a mis datos' : 'Empezar con mis datos', 'btn-sm btn-accent')}
    </section>`;
}

/* ---------- Ejercicio ---------- */

function viewExercise(r) {
  const ex = state.exercises[r.id];
  const date = r.date || ui.date;
  const t = today();

  let sub = esc(ex.group);
  if (r.tab === 'registrar') {
    sub += date === t
      ? ' · hoy'
      : ` · <span class="accent">registrando el ${esc(fmtDateY(date))}</span>`;
  }

  const tabs = TABS.map((tab) => `
    <a href="${esc(exHash(r.id, tab, r.date))}" data-replace${tab === r.tab ? ' aria-current="page"' : ''}>${TAB_LABEL[tab]}</a>`).join('');

  let body;
  if (r.tab === 'tecnica') body = viewTecnica(ex);
  else if (r.tab === 'historial') body = viewHistorial(ex);
  else body = viewRegistrar(ex, date);

  return `
    <div class="screen" data-key="ej/${esc(r.id)}"${ui.animFull ? ' inert' : ''}>
      <header class="head head-ex">
        <a class="back" href="${esc(ui.back.hash)}" data-action="back">${icon('back', 20, 2.2)}<span>${esc(ui.back.label)}</span></a>
        <div class="head-titles">
          <h1 class="title title-ex" tabindex="-1">${esc(ex.name)}</h1>
          <p class="sub">${sub}</p>
        </div>
        <nav class="segmented" aria-label="Secciones del ejercicio">${tabs}</nav>
      </header>
      <main class="scroll scroll-ex" data-key="${r.tab}/${date}">${body}</main>
    </div>`;
}

/* ----- Registrar ----- */

function viewRegistrar(ex, date) {
  const id = ex.id;
  const sets = getSets(state, date, id);
  const stored = hasStored(state, date, id);
  const prev = previousSession(state.log, id, date);

  const rows = sets.map((s, i) => setRow(ex, s, i, prev)).join('');

  let ghosts = '';
  if (prev && prev.sets.length > sets.length) {
    for (let i = sets.length; i < prev.sets.length; i++) {
      const p = prev.sets[i];
      ghosts += `
        <li class="set set-ghost">
          <p>La vez anterior hiciste una serie ${i + 1}: ${esc(fmtNum(p.kg))} kg × ${p.reps}</p>
          ${i === sets.length ? `<button type="button" class="btn btn-sm btn-ghost" data-action="add-prev-set" data-i="${i}" aria-label="Agregar la serie ${i + 1} con ${esc(fmtNum(p.kg))} kg × ${p.reps}">Agregar</button>` : ''}
        </li>`;
    }
  }

  const target = targetFor(state, date, id);

  const hint = stored ? '' : `<p class="hint">${prev
    ? 'Arrancás con lo mismo que la vez anterior. Ajustá lo que cambie y marcá cada serie al terminarla.'
    : target
      ? `Arrancás con las ${target.sets} series del objetivo. Poné el peso que uses y marcá cada serie al terminarla.`
      : 'Ajustá peso y repeticiones y marcá cada serie al terminarla.'}</p>`;

  const rest = ex.rest || 0;
  const step = ex.step || 2.5;

  return `
    ${pendingNoteCard(id, date)}
    ${goalCard(id, date, target)}
    ${compareCard(sets, prev, date)}
    ${hint}
    <ol class="sets" aria-label="Series">${rows}${ghosts}</ol>
    <div class="set-buttons">
      <button type="button" class="btn btn-dashed" data-action="add-set">${icon('plus', 18, 2.4)}<span>Agregar serie</span></button>
      <button type="button" class="btn btn-ghost" data-action="remove-set"${sets.length <= 1 ? ' disabled' : ''}>Quitar última</button>
    </div>
    ${commentCard(id, date)}
    <section class="card" aria-label="Ajustes del ejercicio">
      <div class="setting">
        <span class="setting-label" id="rest-label">Descanso<small>Arranca al marcar una serie</small></span>
        <div class="mini-stepper" role="group" aria-labelledby="rest-label">
          <button type="button" class="icon-btn icon-btn-line" data-action="rest" data-dir="-1" aria-label="Menos descanso"${rest <= 0 ? ' disabled' : ''}>${icon('minus', 18, 2.4)}</button>
          <output class="mini-value">${rest > 0 ? fmtClock(rest) : 'No'}</output>
          <button type="button" class="icon-btn icon-btn-line" data-action="rest" data-dir="1" aria-label="Más descanso"${rest >= REST_MAX ? ' disabled' : ''}>${icon('plus', 18, 2.4)}</button>
        </div>
      </div>
      <div class="setting">
        <span class="setting-label" id="step-label">Paso del peso<small>Lo que suma o resta cada toque</small></span>
        <div class="mini-stepper" role="group" aria-labelledby="step-label">
          <button type="button" class="icon-btn icon-btn-line" data-action="wstep" data-dir="-1" aria-label="Paso más chico"${step <= WEIGHT_STEPS[0] ? ' disabled' : ''}>${icon('minus', 18, 2.4)}</button>
          <output class="mini-value">${esc(fmtNum(step))} kg</output>
          <button type="button" class="icon-btn icon-btn-line" data-action="wstep" data-dir="1" aria-label="Paso más grande"${step >= WEIGHT_STEPS[WEIGHT_STEPS.length - 1] ? ' disabled' : ''}>${icon('plus', 18, 2.4)}</button>
        </div>
      </div>
    </section>`;
}

/* ----- Comentarios ----- */

/** La nota "para la próxima" que quedó de una vez anterior: va arriba de todo en Registrar. */
function pendingNoteCard(id, date) {
  const p = pendingNote(state, id, date);
  if (!p) return '';
  if (p.doneHere) {
    return `
      <section class="note-done" aria-label="Nota cumplida">
        <p>${icon('check', 18, 2.6)}<span>Nota cumplida. Queda guardada en el historial.</span></p>
        <button type="button" class="link" data-action="note-undo" data-date="${p.date}">Deshacer</button>
      </section>`;
  }
  const label = `Tu nota del ${esc(fmtDateY(p.date))}`;
  const editing = ui.noteEdit && ui.noteEdit.id === id && ui.noteEdit.date === p.date;
  if (editing) {
    return `
      <section class="note-card" aria-label="${label}">
        <label class="note-label" for="note-edit">${icon('edit', 16, 2.2)}<span>${label}</span></label>
        <textarea id="note-edit" class="note-text" rows="3" data-note-edit="${p.date}">${esc(p.text)}</textarea>
        <div class="note-actions">
          <button type="button" class="btn btn-sm btn-ghost" data-action="note-edit-cancel">Cancelar</button>
          <button type="button" class="btn btn-sm btn-accent" data-action="note-edit-save" data-date="${p.date}">Guardar</button>
        </div>
        <p class="hint">Si la dejás vacía, se borra.</p>
      </section>`;
  }
  return `
    <section class="note-card" aria-label="${label}">
      <p class="note-label">${icon('arrowUp', 16, 2.4)}<span>${label}</span></p>
      <p class="note-body">${esc(p.text)}</p>
      <div class="note-actions">
        <button type="button" class="btn btn-sm btn-accent" data-action="note-done" data-date="${p.date}">${icon('check', 18, 2.6)}<span>Lo hice</span></button>
        <button type="button" class="icon-btn note-edit-btn" data-action="note-edit" data-date="${p.date}" aria-label="Editar la nota">${icon('edit', 18, 2.2)}</button>
      </div>
    </section>`;
}

/** Comentario de esta sesión: para verlo la próxima vez o solo como registro del día. */
function commentCard(id, date) {
  const note = getNote(state, date, id);
  const next = note ? note.next : ui.noteNext;
  const chips = NOTE_CHIPS.map((c) => `
    <button type="button" class="chip chip-sm" data-action="note-chip" data-chip="${c.id}">${esc(c.label)}</button>`).join('');
  return `
    <section class="card comment" aria-labelledby="comment-label">
      <div class="card-head">
        <label class="card-title" id="comment-label" for="comment-text">${next ? 'Comentario para la próxima' : 'Comentario de este día'}</label>
        <span class="comment-saved">Se guarda solo</span>
      </div>
      <div class="chips" role="group" aria-label="Atajos">${chips}</div>
      <textarea id="comment-text" class="note-text" rows="3" data-note="${date}"
        placeholder="Ej.: subir peso la semana que viene, molestia en el hombro…">${esc(note ? note.text : '')}</textarea>
      <label class="check">
        <input type="checkbox" data-note-next${next ? ' checked' : ''}>
        <span>Mostrármelo arriba la próxima vez</span>
      </label>
    </section>`;
}

/** Texto de cada atajo, con el peso de hoy cuando sirve. */
function chipText(chip, ex, sets) {
  const done = sets.filter((s) => s.done);
  const top = Math.max(0, ...(done.length ? done : sets).map((s) => s.kg));
  const step = ex.step || 2.5;
  switch (chip) {
    case 'subir': return top > 0 ? `Subir a ${fmtNum(top + step)} kg.` : 'Subir la dificultad.';
    case 'mantener': return top > 0 ? `Mantener ${fmtNum(top)} kg.` : 'Mantener.';
    case 'bajar': return top > step ? `Bajar a ${fmtNum(top - step)} kg.` : 'Bajar el peso.';
    case 'reps': return 'Mismo peso, buscar 1 rep más por serie.';
    case 'molestia': return 'Molestia en ';
    default: return '';
  }
}

/** Guarda lo escrito en el comentario de la sesión. Devuelve true si cambió algo. */
function commitNoteInput(el) {
  const { id } = cur();
  if (!id || !el.dataset.note) return false;
  const date = el.dataset.note;
  const before = getNote(state, date, id);
  if ((before ? before.text : '') === el.value.trim()) return false;
  setNote(state, date, id, before ? { text: el.value } : { text: el.value, next: ui.noteNext });
  persist();
  return true;
}

/** Objetivo del día para el ejercicio: series × repeticiones, zona y con quién va en superserie. */
function goalCard(id, date, target) {
  if (!target) return '';
  const wd = weekday(date);
  const reps = target.min === target.max ? `${target.min}` : `${target.min} a ${target.max}`;
  let pair = '';
  if (target.superset) {
    const labels = planLabels(state, wd);
    const others = planOf(wd)
      .filter((other) => other !== id && targetFor(state, date, other)?.superset === target.superset)
      .map((other) => `${esc(state.exercises[other].name)} (${esc(labels[other])})`);
    if (others.length) {
      pair = `<p class="goal-note"><strong>Superserie ${esc(labels[id] || target.superset)}.</strong> Se alterna con ${others.join(' y ')}.</p>`;
    }
  }
  return `
    <section class="card goal" aria-label="Objetivo de este día">
      <div class="goal-main">
        <span class="stat-label">Objetivo${dayTitle(state, wd) ? ' · ' + esc(dayTitle(state, wd)) : ''}</span>
        <span class="goal-value">${target.sets} ${plural(target.sets, 'serie', 'series')} de ${reps} reps</span>
      </div>
      ${target.zone ? `<p class="goal-note">${esc(target.zone)}</p>` : ''}
      ${pair}
    </section>`;
}

function compareCard(sets, prev, date) {
  if (!prev) {
    return `
      <section class="card">
        <p class="compare-first">Primera vez que registrás este ejercicio. Lo de hoy va a ser tu referencia la próxima vez.</p>
      </section>`;
  }
  const before = sessionStats(prev.sets);
  const now = sessionStats(sets);
  const d = compareStats(now, before);
  const anyDone = now.sets > 0;
  const allDone = anyDone && sets.every((s) => s.done);
  const gap = fmtGap(prev.date, date);
  const nowLabel = date === today() ? 'Hoy' : 'Este día';

  const kg = (v) => (v > 0 ? esc(fmtNum(v)) : '–');
  const vol = (v) => (v > 0 ? esc(fmtInt(v)) : '–');
  const diff = (n, show, big = false) => {
    if (!show) return '<td class="na">–</td>';
    const r = big ? Math.round(n) : Math.round(n * 100) / 100;
    if (!r) return '<td class="same">igual</td>';
    return `<td class="${r > 0 ? 'up' : 'down'}">${esc(fmtDiff(r, '', big))}</td>`;
  };

  return `
    <section class="card" aria-labelledby="cmp-title">
      <h2 class="card-title" id="cmp-title">Última vez · ${esc(fmtDateY(prev.date))}${gap ? ' · ' + esc(gap) : ''}</h2>
      <table class="cmp">
        <thead>
          <tr>
            <th scope="col"><span class="visually-hidden">Sesión</span></th>
            <th scope="col">Series</th>
            <th scope="col">Reps</th>
            <th scope="col">Peso máx.<span class="th-unit">kg</span></th>
            <th scope="col">Volumen<span class="th-unit">kg</span></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Antes</th>
            <td>${before.sets}</td><td>${before.reps}</td><td>${kg(before.maxKg)}</td><td>${vol(before.volume)}</td>
          </tr>
          <tr class="now">
            <th scope="row">${nowLabel}</th>
            <td>${now.sets}</td><td>${now.reps}</td><td>${kg(now.maxKg)}</td><td>${vol(now.volume)}</td>
          </tr>
          <tr class="diff">
            <th scope="row">Diferencia</th>
            ${diff(d.sets, allDone)}${diff(d.reps, allDone)}${diff(d.maxKg, anyDone)}${diff(Math.round(now.volume) - Math.round(before.volume), allDone, true)}
          </tr>
        </tbody>
      </table>
      ${anyDone && !allDone ? '<p class="hint">Series, reps y volumen se comparan cuando marcás todas las series.</p>' : ''}
    </section>`;
}

function setRow(ex, s, i, prev) {
  const n = i + 1;
  const p = prev ? prev.sets[i] : null;
  let chips = '';
  if (prev) {
    if (!p) {
      chips = '<span class="pill">serie nueva</span>';
    } else {
      const d = setDiff(s, p);
      if (d.kg) chips += `<span class="pill ${d.kg > 0 ? 'up' : 'down'}">${esc(fmtDiff(d.kg, 'kg'))}</span>`;
      if (d.reps) chips += `<span class="pill ${d.reps > 0 ? 'up' : 'down'}">${esc(fmtDiff(d.reps, plural(d.reps, 'rep', 'reps')))}</span>`;
      if (!chips) chips = '<span class="pill same">igual</span>';
    }
  }
  const step = esc(fmtNum(ex.step || 2.5));
  return `
    <li class="set${s.done ? ' is-done' : ''}">
      <div class="set-head">
        <p class="set-title"><span class="set-n">Serie ${n}</span>${p ? ` · antes ${esc(fmtNum(p.kg))} kg × ${p.reps}` : ''}</p>
        ${chips ? `<p class="set-diff">${chips}</p>` : ''}
      </div>
      <div class="set-controls">
        <div class="stepper stepper-kg">
          <button type="button" class="step-btn" data-action="step" data-i="${i}" data-field="kg" data-dir="-1" aria-label="Restar ${step} kg a la serie ${n}"${s.kg <= 0 ? ' disabled' : ''}>${icon('minus', 18, 2.4)}</button>
          <label class="step-value">
            <input class="num" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" spellcheck="false"
              data-field="kg" data-i="${i}" value="${esc(fmtNum(s.kg))}" aria-label="Peso de la serie ${n}, en kilos">
            <span class="unit" aria-hidden="true">kg</span>
          </label>
          <button type="button" class="step-btn" data-action="step" data-i="${i}" data-field="kg" data-dir="1" aria-label="Sumar ${step} kg a la serie ${n}">${icon('plus', 18, 2.4)}</button>
        </div>
        <div class="stepper stepper-reps">
          <button type="button" class="step-btn" data-action="step" data-i="${i}" data-field="reps" data-dir="-1" aria-label="Una repetición menos en la serie ${n}"${s.reps <= 1 ? ' disabled' : ''}>${icon('minus', 18, 2.4)}</button>
          <label class="step-value">
            <input class="num" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="done" spellcheck="false"
              data-field="reps" data-i="${i}" value="${s.reps}" aria-label="Repeticiones de la serie ${n}">
            <span class="unit" aria-hidden="true">reps</span>
          </label>
          <button type="button" class="step-btn" data-action="step" data-i="${i}" data-field="reps" data-dir="1" aria-label="Una repetición más en la serie ${n}">${icon('plus', 18, 2.4)}</button>
        </div>
        <button type="button" class="done-btn" data-action="done" data-i="${i}" aria-pressed="${!!s.done}" aria-label="Serie ${n} hecha">${icon('check', 26, 2.6)}</button>
      </div>
    </li>`;
}

/* ----- Técnica ----- */

function viewTecnica(ex) {
  const m = mediaOf(ex);
  // Con maniquí no se muestran figuras ni fotos (las fotos guardadas no se borran).
  if (m) {
    return `
      ${stageBlock(ex, m)}
      ${musclesCard(ex, m)}
      ${cueSection(ex, 'cues', true)}
      ${cueSection(ex, 'errors', true)}
      <p class="foot">${esc(MEDIA_CREDIT)}</p>`;
  }
  const canPhoto = canUsePhotos();
  const custom = ex.custom ? customSection(ex) : '';
  return `
    <div class="figs">
      ${figColumn(ex, 'ok', canPhoto)}
      ${figColumn(ex, 'bad', canPhoto)}
    </div>
    ${canPhoto ? '' : '<p class="hint">Las fotos propias no están disponibles en este navegador porque no permite guardarlas. Los dibujos y las claves funcionan igual.</p>'}
    ${cueSection(ex, 'cues')}
    ${cueSection(ex, 'errors')}
    ${custom}`;
}

function figColumn(ex, kind, canPhoto) {
  const ok = kind === 'ok';
  const photoId = ok ? ex.photoOk : ex.photoBad;
  const inputId = `photo-${kind}`;
  const caption = ok ? 'Así sí' : 'Así no';

  let media = '';
  if (photoId) {
    const url = photoURL(photoId);
    if (url) media = `<img src="${esc(url)}" alt="Tu foto de ${esc(ex.name)}: ${ok ? 'cómo se hace bien' : 'cómo no hacerlo'}">`;
    else if (url === undefined) media = '<div class="fig-empty"><span>Cargando foto…</span></div>';
  }
  if (!media && ex.figure && safeHasFigure(ex.figure)) {
    const label = `${caption}: ${ex.name}. Los números corresponden a la lista de ${ok ? 'claves' : 'errores'}.`;
    media = safeFigure(ex.figure, kind, label);
  }
  if (!media) {
    media = canPhoto
      ? `<label class="fig-empty" for="${inputId}">${icon('camera', 28, 1.8)}<span>Agregá una foto</span></label>`
      : `<div class="fig-empty">${icon('camera', 28, 1.8)}<span>Sin imagen</span></div>`;
  }

  const actions = canPhoto ? `
    <div class="fig-actions">
      <label class="btn btn-sm btn-ghost file-btn">
        <span>${photoId ? 'Cambiar foto' : 'Agregar foto'}<span class="visually-hidden"> de ${caption.toLowerCase()}</span></span>
        <input type="file" accept="image/*" class="visually-hidden" id="${inputId}" data-photo="${kind}">
      </label>
      ${photoId ? `<button type="button" class="btn btn-sm btn-quiet" data-action="photo-remove" data-kind="${kind}">Quitar foto<span class="visually-hidden"> de ${caption.toLowerCase()}</span></button>` : ''}
    </div>` : '';

  return `
    <div class="fig-col">
      <figure class="fig ${kind}">
        <figcaption>${icon(ok ? 'check' : 'x', 16, 3)}<span>${caption}</span></figcaption>
        <div class="fig-media">${media}</div>
      </figure>
      ${actions}
    </div>`;
}

function safeHasFigure(key) {
  try { return !!hasFigure(key); } catch { return false; }
}

function safeFigure(key, kind, label) {
  try { return figureSVG(key, kind, label) || ''; } catch { return ''; }
}

/** Estado del maniquí para dibujar la pantalla de este ejercicio (antes de arrancar: cargando). */
function stageView(ex) {
  const live = stage3d.id === ex.id ? stage3d : null;
  const status = live ? live.status : 'loading';
  return {
    status,
    ready: status === 'ready',
    playing: live && status === 'ready' ? live.playing : !prefersReducedMotion(),
    slow: live ? live.slow : false,
    focus: live ? live.focus : null,
  };
}

/**
 * Escenario del maniquí. El canvas lo pone sync3d dentro de .stage-gl (data-keep: el redibujo no
 * lo toca, así no se pierde el reproductor). .stage-gl tiene que ser el primer hijo del escenario.
 */
function stageBlock(ex, m) {
  const v = stageView(ex);
  const name = esc(ex.name);
  let layer = '';
  if (v.status === 'loading') {
    layer = '<p class="stage-msg" role="status">Cargando el maniquí…</p>';
  } else if (v.status === 'error') {
    layer = `
      <img class="stage-still" src="${esc(m.thumb)}" alt="${name}, imagen quieta" decoding="async">
      <p class="stage-msg stage-msg-error" role="status">Este teléfono no puede mostrar el maniquí 3D</p>`;
  } else {
    layer = (stageHintSeen ? '' : `<span class="stage-hint">${icon('rotate', 14, 2.2)}<span>Arrastrá para girar</span></span>`)
      + `<button type="button" class="anim-full-btn" id="anim-open" data-action="anim-full" data-focus="anim"
          aria-label="Ver el maniquí en pantalla completa">${icon('expand', 20, 2)}</button>`;
  }
  const controls = v.status === 'error' ? '' : `
    <div class="stage-controls" role="group" aria-label="Controles del maniquí">
      ${playButtons(v)}
      <span class="stage-sep" aria-hidden="true"></span>
      <button type="button" class="stage-btn" data-action="p3d-look" data-deg="0"${v.ready ? '' : ' disabled'}>Frente</button>
      <button type="button" class="stage-btn" data-action="p3d-look" data-deg="90"${v.ready ? '' : ' disabled'}>Costado</button>
      <button type="button" class="stage-btn" data-action="p3d-look" data-deg="180"${v.ready ? '' : ' disabled'}>Atrás</button>
    </div>`;
  return `
    <section class="anim" aria-label="Maniquí 3D de ${name}">
      <div class="stage" data-key="stage/${esc(ex.id)}">
        <div class="stage-gl" data-keep data-key="gl/${esc(ex.id)}"></div>
        ${layer}
      </div>
      ${controls}
      ${m.approx ? '<p class="anim-credit">Maniquí aproximado: no está este ejercicio exacto</p>' : ''}
    </section>`;
}

/** Pausa/Reproducir y Cámara lenta: debajo del escenario y en la pantalla completa. */
function playButtons(v, where = 'stage') {
  const off = v.ready ? '' : ' disabled';
  return `
      <button type="button" class="stage-btn" data-action="p3d-play" data-focus="p3d-play-${where}"${off}>${icon(v.playing ? 'pause' : 'play', 16, 2.4)}<span>${v.playing ? 'Pausa' : 'Reproducir'}</span></button>
      <button type="button" class="stage-btn" data-action="p3d-slow" data-focus="p3d-slow-${where}" aria-pressed="${v.slow}"${off}>Cámara lenta</button>`;
}

function musclesCard(ex, m) {
  const v = stageView(ex);
  const names = (list) => (Array.isArray(list) ? list.filter(Boolean) : []);
  const primary = names(m.primary);
  const secondary = names(m.secondary);
  if (!primary.length && !secondary.length) return '';
  // Los nombres y los slugs van en el mismo orden; si no coinciden, los chips quedan quietos.
  const slugsOf = (list, len) => (Array.isArray(list) && list.length === len ? list : null);
  const slugs = {
    main: slugsOf(m.muscles && m.muscles.primary, primary.length),
    sec: slugsOf(m.muscles && m.muscles.secondary, secondary.length),
  };
  const touchable = v.status !== 'error' && (!!slugs.main || !!slugs.sec);
  const group = (key, label, list, cls) => list.length ? `
    <div class="muscle-group">
      <p class="muscle-label" id="ml-${key}">${label}</p>
      <ul class="muscle-list" aria-labelledby="ml-${key}">${list.map((x, i) => {
        const slug = touchable && slugs[key] ? slugs[key][i] : null;
        return slug
          ? `<li><button type="button" class="muscle ${cls}" data-action="p3d-muscle" data-slug="${esc(slug)}" data-focus="mus-${esc(slug)}" aria-pressed="${v.focus === slug}">${esc(x)}</button></li>`
          : `<li class="muscle ${cls}">${esc(x)}</li>`;
      }).join('')}</ul>
    </div>` : '';
  return `
    <section class="card muscles" aria-labelledby="h-muscles">
      <h2 class="card-title-lg" id="h-muscles">Músculos que trabaja</h2>
      ${group('main', primary.length > 1 ? 'Principales' : 'Principal', primary, 'muscle-main')}
      ${group('sec', secondary.length > 1 ? 'Secundarios' : 'Secundario', secondary, 'muscle-sec')}
      ${touchable ? '<p class="hint">Tocá un músculo para verlo resaltado. Tocalo otra vez para volver.</p>' : ''}
    </section>`;
}

/**
 * Pantalla completa: el mismo canvas pasa a .anim-overlay-stage (data-keep). Se cierra tocando
 * fuera del maniquí, con Escape o con Atrás; arrastrar sobre el maniquí lo gira y no la cierra.
 */
function animFullHTML(ex) {
  if (!mediaOf(ex)) return '';
  const name = esc(ex.name);
  return `
    <div class="anim-overlay" role="dialog" aria-modal="true" aria-label="Maniquí 3D de ${name} en pantalla completa" data-action="anim-close" data-key="anim-overlay">
      <div class="anim-overlay-stage" data-keep data-key="full3d"></div>
      <div class="anim-overlay-controls">${playButtons(stageView(ex), 'full')}</div>
      <p class="anim-overlay-hint">Arrastrá para girar · Tocá afuera para cerrar</p>
      <button type="button" class="anim-close" id="anim-close" data-action="anim-close" aria-label="Cerrar la pantalla completa">${icon('x', 22, 2.4)}</button>
    </div>`;
}

/* ----- Reproductor 3D ----- */

function loadPlayerModule() {
  if (!playerModule) {
    const url = new URL(PLAYER_BASE + 'player.js' + (playerFails ? `?reintento=${playerFails}` : ''), document.baseURI).href;
    playerModule = import(url).catch((err) => {
      playerModule = null;       // sin conexión: se vuelve a intentar la próxima vez que se abra Técnica
      playerFails += 1;
      throw err;
    });
  }
  return playerModule;
}

let webgl2 = null;
function hasWebGL2() {
  if (webgl2 === null) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      webgl2 = !!gl;
      const lose = gl && gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();   // la prueba no ocupa un contexto
    } catch {
      webgl2 = false;
    }
  }
  return webgl2;
}

/** Después de cada dibujo: arranca, mueve o destruye el reproductor según lo que hay en pantalla. */
function sync3d() {
  const holder = app.querySelector('.stage-gl');
  if (stage3d.holder && stage3d.holder !== holder) stop3d();
  if (!holder) return;
  if (!stage3d.holder) {
    const { ex } = cur();
    const m = mediaOf(ex);
    if (m) start3d(holder, ex, m);
    return;
  }
  const c = stage3d.canvas;
  if (!c) return;
  const slot = ui.animFull ? app.querySelector('.anim-overlay-stage') : null;
  const target = slot || holder;
  if (c.parentNode !== target) target.appendChild(c);
}

async function start3d(holder, ex, m) {
  const token = ++stage3d.token;
  const canvas = document.createElement('canvas');
  canvas.className = 'stage-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Maniquí 3D haciendo ${ex.name}. Arrastrá para girarlo.`);
  canvas.addEventListener('pointerdown', () => {
    if (stageHintSeen) return;
    stageHintSeen = true;
    render();
  });
  holder.appendChild(canvas);
  Object.assign(stage3d, {
    holder, canvas, player: null, id: ex.id, status: 'loading', playing: true, slow: false, focus: null,
  });
  try {
    await null;                  // el resto, fuera del dibujo que llamó a sync3d
    // Sin WebGL 2 ni se baja player.js (y three.js no llena la consola de errores).
    if (!hasWebGL2()) throw new Error('Este navegador no tiene WebGL 2');
    const mod = await loadPlayerModule();
    if (token !== stage3d.token) return;
    const exercise = mod.byId(m.model);
    if (!exercise) throw new Error(`No está el modelo ${m.model}`);
    const player = await mod.createPlayer(canvas, exercise, { base: new URL(PLAYER_BASE, document.baseURI).href });
    if (token !== stage3d.token) {
      player.destroy();
      return;
    }
    stage3d.player = player;
    stage3d.status = 'ready';
    stage3d.playing = !!player.playing;  // con "reducir movimiento" arranca en pausa
    if (stage3d.slow) player.speed = 0.4;
    if (stage3d.focus) player.focus(stage3d.focus);
  } catch (err) {
    if (token !== stage3d.token) return;
    console.warn('Maniquí 3D:', err);
    stage3d.status = 'error';
    stage3d.focus = null;
    canvas.remove();
    stage3d.canvas = null;
  }
  render();
}

function stop3d() {
  stage3d.token += 1;
  if (stage3d.player) {
    try { stage3d.player.destroy(); } catch (err) { console.error(err); }
  }
  if (stage3d.canvas) stage3d.canvas.remove();
  Object.assign(stage3d, {
    holder: null, canvas: null, player: null, id: null, status: 'idle', playing: true, slow: false, focus: null,
  });
}

function cueSection(ex, kind, withMedia = false) {
  const isCues = kind === 'cues';
  const title = withMedia ? (isCues ? 'Así sí' : 'Así no') : (isCues ? 'Claves de la técnica' : 'Errores a evitar');
  const items = (isCues ? ex.cues : ex.errors) || [];
  const editing = ui.listEdit === kind;
  const taId = `ta-${kind}`;

  let content;
  if (editing) {
    content = `
      <label class="visually-hidden" for="${taId}">${title}, un texto por línea</label>
      <textarea id="${taId}" data-key="${taId}" rows="5" autocapitalize="sentences">${esc(items.join('\n'))}</textarea>
      <p class="hint">${withMedia ? 'Un texto por línea.' : 'Un texto por línea. Los números de los dibujos siguen este orden.'}</p>
      <div class="row">
        <button type="button" class="btn btn-ghost" data-action="list-cancel" data-focus="list-${kind}">Cancelar</button>
        <button type="button" class="btn btn-accent" data-action="list-save" data-list="${kind}" data-focus="list-${kind}">Guardar</button>
      </div>`;
  } else if (items.length) {
    content = withMedia
      ? `<ol class="cue-text">${items.map((txt) => `<li>${esc(txt)}</li>`).join('')}</ol>`
      : `<ol class="cues${isCues ? '' : ' bad'}">${items.map((txt, i) => `<li><span class="cue-n">${i + 1}</span><span>${esc(txt)}</span></li>`).join('')}</ol>`;
  } else {
    content = `<p class="muted">${isCues ? 'Todavía no hay claves.' : 'Todavía no hay errores anotados.'} Tocá Editar para agregar los tuyos.</p>`;
  }

  if (withMedia) {
    const label = isCues ? 'Editar la lista Así sí' : 'Editar la lista Así no';
    return `
      <section class="cue-card ${isCues ? 'ok' : 'bad'}" aria-labelledby="h-${kind}">
        <div class="card-head">
          <h2 class="cue-card-title" id="h-${kind}">${icon(isCues ? 'check' : 'x', 18, 2.6)}<span>${title}</span></h2>
          ${editing ? '' : `<button type="button" class="btn btn-sm btn-quiet" data-action="list-edit" data-list="${kind}" data-focus="list-${kind}" aria-label="${label}">Editar</button>`}
        </div>
        ${content}
      </section>`;
  }

  return `
    <section class="card" aria-labelledby="h-${kind}">
      <div class="card-head">
        <h2 class="card-title ${isCues ? 'ok' : 'bad'}" id="h-${kind}">${title}</h2>
        ${editing ? '' : `<button type="button" class="btn btn-sm btn-quiet" data-action="list-edit" data-list="${kind}" data-focus="list-${kind}" aria-label="Editar ${title.toLowerCase()}">Editar</button>`}
      </div>
      ${content}
    </section>`;
}

function customSection(ex) {
  const options = GROUPS.map((g) => `<option value="${esc(g)}"${g === ex.group ? ' selected' : ''}>${esc(g)}</option>`).join('');
  return `
    <section class="card" aria-labelledby="h-custom">
      <h2 class="card-title" id="h-custom">Ejercicio propio</h2>
      <label class="field"><span>Nombre</span>
        <input type="text" data-exfield="name" value="${esc(ex.name)}" maxlength="60" autocomplete="off" autocapitalize="sentences">
      </label>
      <label class="field"><span>Grupo</span>
        <select data-exfield="group" data-value="${esc(ex.group)}">${options}</select>
      </label>
      ${ui.confirm === 'ex-delete'
        ? confirmBox(`Se borra «${esc(ex.name)}» de la biblioteca y de tu rutina, con sus fotos. No se puede deshacer.`, 'Eliminar', 'do-ex-delete', true)
        : askButton('ex-delete', 'Eliminar ejercicio', 'btn-danger-ghost')}
    </section>`;
}

function photoURL(id) {
  if (photoURLs.has(id)) return photoURLs.get(id);
  if (!photoLoading.has(id)) {
    photoLoading.add(id);
    Promise.resolve()
      .then(() => getPhoto(id))
      .then((blob) => photoURLs.set(id, blob ? URL.createObjectURL(blob) : null))
      .catch(() => photoURLs.set(id, null))
      .finally(() => {
        photoLoading.delete(id);
        render();
      });
  }
  return undefined;
}

function dropPhotoURL(id) {
  const url = photoURLs.get(id);
  if (url) URL.revokeObjectURL(url);
  photoURLs.delete(id);
}

function dropAllPhotoURLs() {
  for (const id of [...photoURLs.keys()]) dropPhotoURL(id);
}

/* ----- Historial ----- */

function metricUnit(m, v) {
  if (m.key === 'reps') return plural(v, 'rep', 'reps');
  if (m.key === 'sets') return plural(v, 'serie', 'series');
  return 'kg';
}

function metricVal(m, v) {
  return m.big ? fmtInt(v) : fmtNum(v);
}

function viewHistorial(ex) {
  const id = ex.id;
  const all = history(state.log, id);
  if (!all.length) {
    return `
      <section class="card">
        <p>Todavía no hay sesiones de este ejercicio. El historial aparece cuando marcás tu primera serie como hecha.</p>
        <a class="btn btn-accent" href="${esc(exHash(id, 'registrar', ui.route.date))}" data-replace>Ir a registrar</a>
      </section>`;
  }

  const m = METRICS.find((x) => x.key === ui.metric) || METRICS[0];
  const shown = all.slice(-CHART_SESSIONS);
  const values = shown.map((s) => sessionStats(s.sets)[m.key]);
  let sel = shown.length - 1;
  if (ui.histSel && ui.histSel.id === id) {
    const k = shown.findIndex((s) => s.date === ui.histSel.date);
    if (k >= 0) sel = k;
  }

  const chips = METRICS.map((x) => `
    <button type="button" class="chip" data-action="metric" data-metric="${x.key}" aria-pressed="${x.key === m.key}">${x.label}</button>`).join('');

  const n = shown.length;
  const v = values[sel];
  let change = '<strong class="same">Primera sesión</strong>';
  if (n > 1) {
    const raw = values[n - 1] - values[0];
    const delta = m.big ? Math.round(raw) : Math.round(raw * 100) / 100;
    change = delta
      ? `<strong class="${delta > 0 ? 'up' : 'down'}">${esc(fmtDiff(delta, metricUnit(m, delta), m.big))}</strong>`
      : '<strong class="same">Sin cambio</strong>';
    change += `<span>en ${n} sesiones</span>`;
  }

  const sessions = all.map((s, i) => ({ s, prev: i > 0 ? all[i - 1] : null })).reverse().map(({ s, prev }) => `
    <li class="session">
      <div class="session-head">
        <span class="session-date">${esc(fmtDateY(s.date))}</span>
        <a class="link" href="${esc(exHash(id, 'registrar', s.date))}" data-replace aria-label="Editar la sesión del ${esc(fmtDateY(s.date))}">Editar</a>
      </div>
      <ol class="set-chips" aria-label="Series">
        ${s.sets.map((x) => `<li class="set-chip"><span class="kg">${esc(fmtNum(x.kg))} kg</span><span class="reps">× ${x.reps}</span></li>`).join('')}
      </ol>
      <p class="session-diff">${sessionDiff(s, prev)}</p>
      ${sessionNote(id, s.date)}
    </li>`).join('');

  return `
    <div class="chips" role="group" aria-label="Qué medir">${chips}</div>
    <div class="hist-big">
      <div class="hist-big-main">
        <span class="hist-label">${m.long} · ${esc(fmtDateY(shown[sel].date))}</span>
        <span class="big-num"><span class="n">${esc(metricVal(m, v))}</span><span class="u">${metricUnit(m, v)}</span></span>
      </div>
      <div class="hist-change">${change}</div>
    </div>
    ${chartHTML(shown, values, sel, m)}
    <h2 class="section-title">Sesiones</h2>
    <ol class="sessions">${sessions}</ol>`;
}

function chartHTML(shown, values, sel, m) {
  const n = shown.length;
  const { lo, hi, ticks } = niceScale(values);
  const y = (v) => (hi === lo ? 50 : Math.round((1 - (v - lo) / (hi - lo)) * 1000) / 10);
  const points = values.map((v, i) => `${i + 0.5},${y(v)}`).join(' ');
  const showDate = (i) => n <= 7 || (n - 1 - i) % 2 === 0;
  const first = shown[0];
  const last = shown[n - 1];
  const aria = n > 1
    ? `${m.long} de las últimas ${n} sesiones: de ${metricVal(m, values[0])} ${metricUnit(m, values[0])} el ${fmtDate(first.date)} a ${metricVal(m, values[n - 1])} ${metricUnit(m, values[n - 1])} el ${fmtDate(last.date)}. Elegí una sesión para ver su valor.`
    : `${m.long}: una sola sesión.`;

  const tickHTML = ticks.map((t) => `<div class="chart-tick" style="top: ${y(t)}%"><span>${esc(metricVal(m, t))}</span></div>`).join('');
  const cols = shown.map((s, i) => `
    <button type="button" class="chart-col" data-action="hist-pick" data-date="${s.date}" aria-pressed="${i === sel}"
      aria-label="${esc(fmtDateY(s.date))}: ${esc(metricVal(m, values[i]))} ${metricUnit(m, values[i])}">
      <span class="chart-area"><span class="chart-dot" style="top: ${y(values[i])}%"></span></span>
      <span class="chart-date" aria-hidden="true">${showDate(i) ? fmtDateTiny(s.date) : ''}</span>
    </button>`).join('');

  return `
    <div class="chart" role="group" aria-label="${esc(aria)}">
      <div class="chart-plot">
        ${tickHTML}
        <svg class="chart-line" viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          ${n > 1 ? `<polyline points="${points}" vector-effect="non-scaling-stroke"/>` : ''}
        </svg>
        <div class="chart-cols" style="grid-template-columns: repeat(${n}, minmax(0, 1fr))">${cols}</div>
      </div>
    </div>`;
}

function sessionNote(id, date) {
  const n = getNote(state, date, id);
  if (!n) return '';
  const [kind, label] = !n.next
    ? ['today', 'Sobre ese día']
    : n.doneOn
      ? ['ok', `Cumplida el ${fmtDateY(n.doneOn)}`]
      : ['next', 'Para la próxima'];
  return `
      <div class="session-note session-note-${kind}">
        ${icon('note', 16, 2.2)}
        <div>
          <span class="session-note-label">${esc(label)}</span>
          <p>${esc(n.text)}</p>
        </div>
      </div>`;
}

function sessionDiff(s, prev) {
  if (!prev) return '<span class="same">Primera sesión registrada</span>';
  const d = compareStats(sessionStats(s.sets), sessionStats(prev.sets));
  const parts = [];
  const add = (n, text) => parts.push(`<span class="${n > 0 ? 'up' : 'down'}">${esc(text)}</span>`);
  if (d.sets) add(d.sets, fmtDiff(d.sets, plural(d.sets, 'serie', 'series')));
  if (d.reps) add(d.reps, fmtDiff(d.reps, plural(d.reps, 'rep', 'reps')));
  if (d.maxKg) add(d.maxKg, `${fmtDiff(d.maxKg, 'kg')} máx.`);
  // Se resta lo redondeado, igual que se ve en la tabla: así la cuenta de pantalla cierra siempre.
  const dv = Math.round(sessionStats(s.sets).volume) - Math.round(sessionStats(prev.sets).volume);
  if (dv) add(dv, `${fmtDiff(dv, 'kg', true)} vol.`);
  return parts.length
    ? parts.join('<span class="sep"> · </span>')
    : '<span class="same">Igual que la sesión anterior</span>';
}

/* ---------- Progreso ---------- */

function sparkline(values) {
  const W = 80;
  const H = 36;
  const pad = 4;
  const mn = Math.min(...values);
  const mx = Math.max(...values);
  const r1 = (v) => Math.round(v * 10) / 10;
  const pts = values.map((v, i) => [
    values.length === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (values.length - 1),
    mx === mn ? H / 2 : H - pad - ((v - mn) / (mx - mn)) * (H - 2 * pad),
  ]);
  const lastPt = pts[pts.length - 1];
  return `
    <svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" focusable="false">
      ${pts.length > 1 ? `<polyline points="${pts.map((p) => `${r1(p[0])},${r1(p[1])}`).join(' ')}"/>` : ''}
      <circle cx="${r1(lastPt[0])}" cy="${r1(lastPt[1])}" r="3.5"/>
    </svg>`;
}

function viewProgreso() {
  const rows = Object.values(state.exercises)
    .map((ex) => ({ ex, h: history(state.log, ex.id) }))
    .filter((r) => r.h.length)
    .sort((a, b) => b.h[b.h.length - 1].date.localeCompare(a.h[a.h.length - 1].date)
      || a.ex.name.localeCompare(b.ex.name, 'es'));

  let up = 0;
  let comparable = 0;
  const items = rows.map(({ ex, h }) => {
    const last = h[h.length - 1];
    const recent = h.slice(-SPARK_SESSIONS).map((s) => sessionStats(s.sets).maxKg);
    const delta = Math.round((recent[recent.length - 1] - recent[0]) * 100) / 100;
    let deltaHTML;
    if (recent.length < 2) {
      deltaHTML = '<span class="prog-delta same">Una sesión</span>';
    } else {
      comparable += 1;
      if (delta > 0) up += 1;
      deltaHTML = delta
        ? `<span class="prog-delta ${delta > 0 ? 'up' : 'down'}">${esc(fmtDiff(delta, 'kg'))} en ${recent.length} sesiones</span>`
        : `<span class="prog-delta same">Sin cambio en ${recent.length} sesiones</span>`;
    }
    const current = recent[recent.length - 1];
    return `
      <li>
        <a class="prog-row" href="${esc(exHash(ex.id, 'historial', null))}">
          <span class="prog-main">
            <span class="prog-name">${esc(ex.name)}</span>
            <span class="prog-meta">${esc(fmtDateY(last.date))} · ${esc(fmtSets(last.sets))}</span>
            ${deltaHTML}
          </span>
          ${sparkline(recent)}
          <span class="prog-now"><span class="n">${esc(fmtNum(current))}</span><span class="u">kg máx.</span></span>
        </a>
      </li>`;
  }).join('');

  const body = rows.length
    ? `
      ${comparable ? `<p class="prog-summary">${up} de ${comparable} ${plural(comparable, 'ejercicio subió', 'ejercicios subieron')} de peso</p>` : ''}
      <ul class="prog-list">${items}</ul>
      <p class="foot">Peso máximo de las últimas ${SPARK_SESSIONS} sesiones. Tocá un ejercicio para ver su historial.</p>`
    : '<p class="empty">Todavía no hay sesiones registradas. Cuando marques series como hechas, acá vas a ver cómo progresás.</p>';

  return `
    <div class="screen" data-key="progreso">
      ${topHeader(rows.length ? `${rows.length} ${plural(rows.length, 'ejercicio', 'ejercicios')}` : 'Tus ejercicios', 'Progreso')}
      <main class="scroll" data-scroll="progreso">${body}</main>
    </div>`;
}

/* ---------- Biblioteca ---------- */

function viewBiblioteca() {
  const adding = ui.addTo;
  const dayLow = adding ? dayName(adding).toLowerCase() : '';
  const groupIndex = (g) => {
    const k = GROUPS.indexOf(g);
    return k < 0 ? GROUPS.length : k;
  };
  const all = Object.values(state.exercises)
    .sort((a, b) => groupIndex(a.group) - groupIndex(b.group) || a.name.localeCompare(b.name, 'es'));
  const q = norm(ui.query.trim());
  const list = all.filter((ex) => (!ui.group || ex.group === ui.group) && (!q || norm(ex.name).includes(q)));
  const plan = adding ? state.plan[adding] || [] : [];

  const groupChips = ['', ...GROUPS].map((g) => `
    <button type="button" class="chip" data-action="lib-group" data-group="${esc(g)}" aria-pressed="${ui.group === g}">${g ? esc(g) : 'Todos'}</button>`).join('');

  const extra = `
    <div class="search-row">
      <div class="search">
        ${icon('search', 18)}
        <input type="search" id="lib-search" value="${esc(ui.query)}" placeholder="Buscar por nombre"
          aria-label="Buscar ejercicio por nombre" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
      </div>
      <button type="button" class="icon-btn icon-btn-fill" data-action="lib-new" aria-label="Nuevo ejercicio" aria-expanded="${ui.newEx}">${icon('plus', 22, 2.4)}</button>
    </div>
    <div class="chips-scroll" role="group" aria-label="Filtrar por grupo">${groupChips}</div>`;

  const header = topHeader(
    adding ? 'Agregar ejercicios al' : `${all.length} ejercicios`,
    adding ? esc(dayName(adding)) : 'Biblioteca',
    adding ? '<button type="button" class="btn btn-sm btn-accent" data-action="lib-done">Listo</button>' : '',
    extra,
  );

  const thumbs = list.some((ex) => mediaOf(ex));
  const rows = list.map((ex) => {
    const inPlan = plan.includes(ex.id);
    const name = esc(ex.name);
    return `
      <li class="lib-row">
        <a class="lib-link${thumbs ? ' has-thumb' : ''}" href="${esc(exHash(ex.id, 'tecnica', null))}">
          ${thumbs ? thumbHTML(ex) : ''}
          <span class="lib-text">
            <span class="lib-name">${name}</span>
            <span class="ex-group">${esc(ex.group)}${ex.custom ? ' · Propio' : ''}</span>
          </span>
          ${adding ? '' : `<span class="lib-chevron">${icon('next', 18)}</span>`}
        </a>
        ${adding ? `<button type="button" class="btn btn-sm add-toggle" data-action="lib-toggle" data-id="${esc(ex.id)}"
          aria-pressed="${inPlan}" aria-label="Agregar ${name} al ${dayLow}">${inPlan ? 'Agregado' : 'Agregar'}</button>` : ''}
      </li>`;
  }).join('');

  const empty = list.length ? '' : `
    <p class="empty">No hay ejercicios que coincidan${ui.query.trim() ? ` con «${esc(ui.query.trim())}»` : ''}.</p>
    ${ui.newEx ? '' : `<button type="button" class="btn btn-dashed" data-action="lib-new">${icon('plus', 18, 2.4)}<span>Crear un ejercicio nuevo</span></button>`}`;

  return `
    <div class="screen" data-key="biblioteca">
      ${header}
      <main class="scroll" data-scroll="biblioteca">
        ${ui.newEx ? newExerciseForm(adding, dayLow) : ''}
        ${list.length ? `<ul class="lib-list">${rows}</ul>` : empty}
      </main>
    </div>`;
}

function newExerciseForm(adding, dayLow) {
  const options = GROUPS.map((g) => `<option value="${esc(g)}"${g === ui.newGroup ? ' selected' : ''}>${esc(g)}</option>`).join('');
  return `
    <form class="card" data-form="new-ex" aria-labelledby="h-new" novalidate>
      <h2 class="card-title accent" id="h-new">Nuevo ejercicio</h2>
      <label class="field"><span>Nombre</span>
        <input type="text" id="new-ex-name" value="${esc(ui.newName)}" maxlength="60" autocomplete="off" autocapitalize="sentences" enterkeyhint="done">
      </label>
      <label class="field"><span>Grupo</span>
        <select id="new-ex-group" data-value="${esc(ui.newGroup)}">${options}</select>
      </label>
      ${adding ? `<p class="hint">Se agrega también al ${dayLow}.</p>` : ''}
      <div class="row">
        <button type="button" class="btn btn-ghost" data-action="lib-new-cancel">Cancelar</button>
        <button type="submit" class="btn btn-accent">Crear</button>
      </div>
    </form>`;
}

/* ---------- Ajustes ---------- */

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function viewAjustes() {
  let install;
  if (isStandalone()) {
    install = '<p>Ya está instalada en este dispositivo.</p>';
  } else if (installPrompt) {
    install = `
      <p>Instalala para abrirla desde la pantalla de inicio, a pantalla completa y sin conexión.</p>
      <button type="button" class="btn btn-accent" data-action="install">Instalar Mi Gym</button>`;
  } else if (isIOS()) {
    install = '<p>En Safari, tocá <strong>Compartir</strong> y después <strong>Agregar a inicio</strong>.</p>';
  } else {
    install = '<p>Si tu navegador lo permite, buscá <strong>Instalar app</strong> o <strong>Agregar a la pantalla de inicio</strong> en su menú.</p>';
  }

  const linked = !!sync.user();
  const importConfirm = ui.confirm === 'import' && ui.pendingImport
    ? confirmBox(linked
      ? `Vas a reemplazar todos tus datos por los del archivo «${esc(ui.pendingImport.name)}», en este teléfono y en tu perfil. Lo que tenés ahora se pierde.`
      : `Vas a reemplazar todos tus datos por los del archivo «${esc(ui.pendingImport.name)}». Lo que tenés ahora en este teléfono se pierde.`, 'Reemplazar', 'do-import', true)
    : '';

  const demo = state.demo
    ? `<p>Estás viendo datos de ejemplo.${linked ? ' No se suben a tu perfil.' : ''}</p>
       ${ui.confirm === 'demo-exit'
         ? confirmBox(linked ? DEMO_EXIT_LINKED : 'Se borran los datos de ejemplo y queda tu rutina, sin ningún registro.', 'Borrar ejemplo', 'do-demo-exit', true)
         : askButton('demo-exit', linked ? 'Volver a mis datos' : 'Borrar datos de ejemplo', 'btn-ghost')}`
    : `<p>Cargá 8 semanas de entrenamientos inventados para ver cómo funciona la app.${linked ? ' No se suben a tu perfil: al salir vuelven tus datos.' : ''}</p>
       ${ui.confirm === 'demo-load'
         ? confirmBox(linked ? DEMO_LOAD_LINKED : 'Los datos de ejemplo reemplazan todo lo que tenés cargado. Si querés conservarlo, exportá una copia antes.', 'Cargar ejemplo', 'do-demo-load', !linked)
         : askButton('demo-load', 'Cargar datos de ejemplo', 'btn-ghost')}`;

  const body = `
    ${accountCard()}
    <section class="card" aria-labelledby="h-install">
      <h2 class="card-title" id="h-install">Instalar</h2>
      ${install}
    </section>
    <section class="card" aria-labelledby="h-backup">
      <h2 class="card-title" id="h-backup">Copia de seguridad</h2>
      <p>${linked
        ? 'Tus datos se respaldan solos en tu perfil. Igual podés exportar una copia y guardarla en otro lado. Si importás una, reemplaza lo de tu perfil.'
        : 'Tus datos se guardan solo en este teléfono. Exportá una copia de vez en cuando y guardala en otro lado.'}</p>
      <p class="hint">Las fotos propias no van en la copia${linked ? ' ni en el respaldo: quedan solo en este teléfono' : ''}.</p>
      <div class="row">
        <button type="button" class="btn btn-ghost" data-action="export">${icon('download', 18)}<span>Exportar</span></button>
        <label class="btn btn-ghost file-btn">${icon('upload', 18)}<span>Importar</span>
          <input type="file" accept="application/json,.json" class="visually-hidden" data-import>
        </label>
      </div>
      ${ui.importError ? `<p class="error" role="alert">${esc(ui.importError)}</p>` : ''}
      ${importConfirm}
    </section>
    <section class="card" aria-labelledby="h-demo">
      <h2 class="card-title" id="h-demo">Datos de ejemplo</h2>
      ${demo}
    </section>
    <section class="card" aria-labelledby="h-clear">
      <h2 class="card-title bad" id="h-clear">Borrar todo</h2>
      <p>Borra tu rutina, tus registros, tus ejercicios propios y tus fotos${linked ? ', también del respaldo de tu perfil' : ''}.</p>
      ${ui.confirm === 'clear-all'
        ? confirmBox(linked
          ? 'Se borra todo lo de tu perfil, en este teléfono y en el servidor, y la rutina vuelve a la original. No se puede deshacer.'
          : 'Se borra todo lo que cargaste en este teléfono y la rutina vuelve a la original. No se puede deshacer.', 'Borrar todo', 'do-clear-all', true)
        : askButton('clear-all', 'Borrar todos los datos', 'btn-danger-ghost')}
    </section>
    <p class="foot">${linked
      ? 'Mi Gym funciona sin conexión. Con internet, tus datos se respaldan en tu perfil.'
      : 'Mi Gym funciona sin conexión y guarda tus datos en este teléfono.'}</p>
    <p class="foot">${esc(MEDIA_CREDIT)}</p>`;

  return `
    <div class="screen" data-key="ajustes">
      ${topHeader('Mi Gym', 'Ajustes')}
      <main class="scroll" data-scroll="ajustes">${body}</main>
    </div>`;
}

/* ---------- Cuenta y entrada ---------- */

/** "hace un momento", "hace 5 min", "hace 3 h" o "el 12 dic". */
function ago(ms) {
  const sec = Math.max(0, (Date.now() - ms) / 1000);
  if (sec < 60) return 'hace un momento';
  const min = Math.floor(sec / 60);
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `el ${fmtDateY(toISO(new Date(ms)))}`;
}

/** Texto y color del estado del respaldo. */
function syncLine(st) {
  const msg = String(st.message || '').replace(/\.\s*$/, '');
  switch (st.kind) {
    case 'syncing':
      return { cls: 'busy', text: st.pending ? 'Subiendo…' : 'Buscando cambios…' };
    case 'offline':
      return st.pending
        ? { cls: 'wait', text: 'Sin conexión: se sube cuando vuelva' }
        : { cls: 'wait', text: `Sin conexión${st.at ? ` · respaldado ${ago(st.at)}` : ''}` };
    case 'error':
      return { cls: 'bad', text: `No se pudo respaldar (${msg || 'error del servidor'}). Se vuelve a intentar solo.` };
    case 'nosession':
      return { cls: 'bad', text: 'Tu sesión venció: entrá de nuevo para seguir respaldando. Lo de este teléfono no se borra.' };
    case 'demo':
      return { cls: 'wait', text: 'Estás viendo datos de ejemplo: no se suben a tu perfil.' };
    default:
      if (st.pending) return { cls: 'pend', text: 'Hay cambios por subir.' };
      return st.at ? { cls: 'ok', text: `Respaldado ${ago(st.at)}` } : { cls: 'wait', text: 'Todavía no se respaldó.' };
  }
}

function accountCard() {
  const user = sync.user();
  if (!user) {
    if (!saveDisabled) return '';
    return `
      <section class="card" aria-labelledby="h-account">
        <h2 class="card-title" id="h-account">Cuenta</h2>
        <p class="error">No se pudieron leer los datos de este teléfono. El respaldo queda en pausa para no pisar tu perfil: cerrá la app y abrila de nuevo.</p>
      </section>`;
  }
  const st = sync.status();
  const line = syncLine(st);
  let logout;
  if (ui.logoutBusy) {
    logout = '<p class="hint" role="status">Subiendo lo que falta antes de salir…</p>';
  } else if (ui.confirm === 'logout') {
    logout = confirmBox('Se sube lo que falte y se borran los datos de este teléfono. Tus entrenamientos siguen guardados en tu perfil.', 'Cerrar sesión', 'do-logout', true);
  } else if (ui.confirm === 'logout-force') {
    logout = confirmBox('No se pudo subir todo: hay cambios que están solo en este teléfono. Si cerrás sesión igual, se pierden. Para conservarlos, exportá una copia antes.', 'Cerrar igual', 'do-logout-force', true);
  } else {
    logout = askButton('logout', 'Cerrar sesión', 'btn-danger-ghost');
  }
  const main = st.kind === 'nosession'
    ? '<button type="button" class="btn btn-accent" data-action="account-login">Entrar de nuevo</button>'
    : `<button type="button" class="btn btn-ghost" data-action="sync-now"${ui.logoutBusy ? ' disabled' : ''}>Sincronizar ahora</button>`;
  return `
    <section class="card account" aria-labelledby="h-account">
      <h2 class="card-title" id="h-account">Cuenta</h2>
      <p class="account-who">Entraste como <strong>${esc(user)}</strong></p>
      <p class="sync-line sync-${line.cls}" role="status"><span class="sync-dot" aria-hidden="true"></span><span>${esc(line.text)}</span></p>
      <div class="account-actions">
        ${main}
        ${logout}
      </div>
    </section>`;
}

function viewLogin() {
  const reason = ui.login.reason;
  const prev = sync.user();                    // con sesión vencida: quién estaba
  const offline = navigator.onLine === false;
  const lead = reason === 'expired' && prev
    ? `Tu sesión venció. Entrá de nuevo como <strong>${esc(prev)}</strong> para seguir respaldando. Lo de este teléfono no se borra.`
    : 'Entrá con tu usuario para que tus entrenamientos, tus notas y tus ajustes queden guardados en tu perfil.';
  let notice = '';
  if (offline && !prev) {
    notice = `
      <section class="notice" role="status">
        <p><strong>Sin conexión.</strong> Para entrar la primera vez necesitás internet. Después, Mi Gym anda sin conexión en el gimnasio.</p>
      </section>`;
  } else if (offline) {
    notice = '<p class="notice login-offline" role="status">Sin conexión: vas a poder entrar cuando vuelva.</p>';
  }
  const invalid = (ui.loginError && ui.loginInvalid ? ' aria-invalid="true"' : '')
    + (ui.loginError ? ' aria-describedby="login-error"' : '');
  return `
    <div class="screen" data-key="entrar">
      <main class="scroll login" data-scroll="entrar">
        <div class="login-brand">
          <span class="login-mark" aria-hidden="true">${icon('dumbbell', 34, 2.6)}</span>
          <p class="eyebrow">Mi Gym</p>
          <h1 class="title" tabindex="-1">Entrar</h1>
          <p class="login-lead">${lead}</p>
        </div>
        ${notice}
        <form class="card login-card" data-form="login" novalidate${ui.loginBusy ? ' aria-busy="true"' : ''}>
          <div class="field">
            <label for="login-user">Usuario</label>
            <input id="login-user" name="username" type="text" value="${esc(ui.loginUser)}"
              autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"
              enterkeyhint="next" maxlength="40" required${invalid}${ui.loginBusy ? ' readonly' : ''}>
          </div>
          <div class="field">
            <label for="login-pass">Contraseña</label>
            <div class="pass-wrap">
              <input id="login-pass" name="password" type="${ui.showPass ? 'text' : 'password'}"
                autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false"
                enterkeyhint="go" required data-keep-value${invalid}${ui.loginBusy ? ' readonly' : ''}>
              <button type="button" class="pass-toggle" data-action="login-show-pass" aria-controls="login-pass"
                aria-pressed="${ui.showPass}">Mostrar<span class="visually-hidden"> contraseña</span></button>
            </div>
          </div>
          ${ui.loginError ? `<p class="error" id="login-error" role="alert">${esc(ui.loginError)}</p>` : ''}
          <button type="submit" class="btn btn-accent btn-block btn-lg" data-focus="login-submit"${ui.loginBusy ? ' aria-disabled="true"' : ''}>
            ${ui.loginBusy ? 'Entrando…' : 'Entrar'}
          </button>
          ${reason === 'expired' && prev ? `<p class="hint">Si entrás con otro usuario, se borra de este teléfono lo de ${esc(prev)} que no se haya subido.</p>` : ''}
        </form>
        ${reason === 'expired' && prev ? '<button type="button" class="btn btn-quiet" data-action="login-skip">Seguir sin respaldar</button>' : ''}
        <p class="foot">¿No tenés usuario? Pedíselo a quien administra la app.</p>
      </main>
    </div>`;
}

function showLogin(reason) {
  if (ui.login) return;
  // En iOS el campo con foco no siempre avisa al salir: se guarda a mano lo que se estaba escribiendo.
  const active = document.activeElement;
  if (active && active.matches && active.matches('input[data-field]')) commitSetInput(active);
  ui.login = { reason };
  ui.loginUser = sync.user() || ui.loginUser;
  ui.loginError = '';
  ui.loginBusy = false;
  ui.confirm = null;
  render();
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function doLogin() {
  if (ui.loginBusy) return;
  const userEl = document.getElementById('login-user');
  const passEl = document.getElementById('login-pass');
  const usuario = (userEl ? userEl.value : ui.loginUser).trim().toLowerCase();
  const clave = passEl ? passEl.value : '';
  ui.loginUser = usuario;
  if (!usuario || !clave) {
    ui.loginError = !usuario ? 'Escribí tu usuario.' : 'Escribí tu contraseña.';
    ui.loginInvalid = true;
    ui.focusAfter = !usuario ? 'login-user' : 'login-pass';
    render();
    return;
  }
  ui.loginError = '';
  ui.loginBusy = true;
  render();
  try {
    const res = await api.login(usuario, clave);
    if (passEl) passEl.value = '';
    await enterAs(res.usuario);
  } catch (err) {
    ui.loginBusy = false;
    ui.loginInvalid = !!err && err.status === 401;
    ui.loginError = err && err.status === 0
      ? 'No hay conexión. Para entrar necesitás internet.'
      : (err && err.message) || 'No se pudo entrar. Probá de nuevo.';
    ui.focusAfter = 'login-pass';
    render();
  }
}

/** Ya entró: si el teléfono era de otro usuario se borra, y se trae el perfil. */
async function enterAs(usuario) {
  const prev = sync.user();
  if (prev && prev !== usuario) {
    sync.stop();
    await wipeLocal();
  }
  try { localStorage.removeItem(LOGOUT_KEY); } catch { /* nada */ }
  await sync.signIn(usuario);
  const loaded = loadRoutine(state);
  if (loaded.length) persist();
  // La primera vez se espera un poco a que lleguen los datos, para no mostrar la app vacía y
  // llenarla un segundo después. Si tarda, sigue en segundo plano.
  await Promise.race([sync.syncNow(), wait(8000)]);
  ui.login = null;
  ui.loginBusy = false;
  ui.loginError = '';
  ui.showPass = false;
  ui.date = today();
  render();
  toast(`Entraste como ${usuario}.`);
}

/** Al reabrir sin sesión guardada: si la cookie sigue viva (se borraron los datos del sitio), entra sola. */
async function tryResume() {
  let loggedOut = false;
  try { loggedOut = localStorage.getItem(LOGOUT_KEY) === '1'; } catch { /* nada */ }
  if (navigator.onLine === false) return;
  if (loggedOut) {
    // El cierre de sesión anterior no llegó al servidor: se reintenta y no se entra sola.
    try {
      await api.logout();
      localStorage.removeItem(LOGOUT_KEY);
    } catch { /* se reintenta la próxima vez */ }
    return;
  }
  try {
    const me = await api.me();
    if (!ui.login || ui.loginBusy || sync.user()) return;
    ui.loginBusy = true;
    ui.loginUser = me.usuario;
    render();
    await enterAs(me.usuario);
  } catch {
    if (ui.login && ui.loginBusy && !sync.user()) {
      ui.loginBusy = false;
      render();
    }
  }
}

/**
 * La sincronización trae un estado nuevo (lo del servidor o la combinación): se migra, se le
 * aplica la rutina y queda guardado en el teléfono antes de que sync.js guarde la base nueva.
 */
async function adoptState(next) {
  migrate(next, BASE_EXERCISES);
  loadRoutine(next);
  state = next;
  if (timer && !state.exercises[timer.exId]) stopTimer();
  if (!saveDisabled) {
    saveState(state);
    await flush();
  }
  render();
}

/** Borra todo lo de este teléfono: estado, fotos y descanso. No toca la meta de sync. */
async function wipeLocal() {
  stopTimer();
  dropAllPhotoURLs();
  state = freshState(BASE_EXERCISES);
  ui.confirm = null;
  ui.editPlan = false;
  ui.addTo = null;
  ui.histSel = null;
  ui.noteEdit = null;
  ui.pendingImport = null;
  ui.date = today();
  try { localStorage.removeItem(TIMER_KEY); } catch { /* nada */ }
  try { await clearState(); } catch (err) { console.error(err); }
  try { await clearPhotos(); } catch { /* sin fotos */ }
}

async function startLogout() {
  if (ui.logoutBusy) return;
  ui.logoutBusy = true;
  ui.confirm = null;
  render();
  // Durante el ejemplo, primero vuelve lo real para poder subirlo.
  if (state.demo) leaveDemo();
  if (sync.hasPending() && !sync.isExpired()) await Promise.race([sync.syncNow(), wait(15000)]);
  ui.logoutBusy = false;
  if (sync.hasPending()) {
    ui.confirm = 'logout-force';
    render();
    return;
  }
  await finishLogout();
}

async function finishLogout() {
  // Primero se corta la sincronización (que nada suba el teléfono vacío), después se borra
  // lo local y al final se cierra en el servidor y se olvida la meta.
  sync.stop();
  await wipeLocal();
  try { localStorage.setItem(LOGOUT_KEY, '1'); } catch { /* nada */ }
  const closed = await sync.signOut();
  if (closed) {
    try { localStorage.removeItem(LOGOUT_KEY); } catch { /* nada */ }
  }
  ui.login = { reason: 'out' };
  ui.loginUser = '';
  ui.loginError = '';
  ui.loginBusy = false;
  ui.logoutBusy = false;
  ui.route = { name: 'hoy' };
  window.history.replaceState(null, '', '#hoy');
  render();
  toast('Cerraste sesión. Se borraron los datos de este teléfono.');
}

/** Sale del ejemplo. Con sesión vuelve lo real (guardado aparte); sin sesión queda la rutina vacía. */
function leaveDemo() {
  const real = sync.user() ? sync.takeHeld() : null;
  resetTo(real ? migrate(real, BASE_EXERCISES) : freshState(BASE_EXERCISES));
  if (sync.user()) quiet(sync.dropHeld());
  else quiet(clearPhotos());
  persist();
  quiet(sync.syncNow());                       // se retoma ya (y el estado deja de decir "ejemplo")
  return !!real;
}

/* ---------- Descanso ---------- */

// El descanso se guarda aparte: si el teléfono cierra la app en segundo plano
// (por ejemplo al ir a poner música), al volver sigue donde iba.
const TIMER_KEY = 'mi-gym-descanso';

function saveTimer() {
  try {
    if (timer) localStorage.setItem(TIMER_KEY, JSON.stringify(timer));
    else localStorage.removeItem(TIMER_KEY);
  } catch { /* sin almacenamiento: el descanso queda solo en memoria */ }
}

function restoreTimer() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(TIMER_KEY) || 'null'); } catch { /* dato roto */ }
  const ok = saved && Number.isFinite(saved.endAt) && Number.isFinite(saved.total) && saved.total > 0
    && state.exercises[saved.exId];
  if (ok && saved.endAt > Date.now()) {
    timer = { endAt: saved.endAt, total: saved.total, exId: saved.exId };
    clearInterval(timerInterval);
    timerInterval = setInterval(tick, 250);
    return;
  }
  stopTimer();
  // Terminó mientras la app estuvo cerrada, hace poco: se avisa igual.
  if (ok && Date.now() - saved.endAt < 10 * 60 * 1000) toast('Terminó el descanso');
}

function startTimer(sec, exId) {
  timer = { endAt: Date.now() + sec * 1000, total: sec * 1000, exId };
  clearInterval(timerInterval);
  timerInterval = setInterval(tick, 250);
  saveTimer();
}

function stopTimer() {
  timer = null;
  clearInterval(timerInterval);
  timerInterval = 0;
  saveTimer();
}

function tick() {
  if (!timer) return;
  const left = timer.endAt - Date.now();
  if (left <= 0) {
    stopTimer();
    try { if (navigator.vibrate) navigator.vibrate([250, 120, 250]); } catch { /* sin vibración */ }
    toast('Terminó el descanso');
    render();
    return;
  }
  const time = document.getElementById('rest-time');
  if (time) time.textContent = fmtClock(Math.ceil(left / 1000));
  const fill = document.getElementById('rest-fill');
  if (fill) fill.style.transform = `scaleX(${(left / timer.total).toFixed(4)})`;
}

/* ---------- Fotos ---------- */

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('imagen')); };
    img.src = url;
  });
}

async function shrinkImage(file) {
  let src;
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    src = await loadImage(file);
  }
  const w = src.naturalWidth || src.width;
  const h = src.naturalHeight || src.height;
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
  if (src.close) src.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('jpeg'))), 'image/jpeg', 0.85);
  });
}

async function onPhotoChosen(input) {
  const file = input.files && input.files[0];
  input.value = '';
  const { id } = cur();
  if (!file || !id) return;
  const field = input.dataset.photo === 'ok' ? 'photoOk' : 'photoBad';
  try {
    const blob = await shrinkImage(file);
    const newId = await putPhoto(blob);
    const ex = state.exercises[id];
    if (!ex) return;
    const old = ex[field];
    updateExercise(state, id, { [field]: newId });
    photoURLs.set(newId, URL.createObjectURL(blob));
    if (old) {
      dropPhotoURL(old);
      quiet(deletePhoto(old));
    }
    commit();
  } catch (err) {
    console.error(err);
    toast('No se pudo guardar la foto.');
  }
}

/* ---------- Copia de seguridad ---------- */

function doExport() {
  const text = exportData(state);
  const name = `mi-gym-${today()}.json`;
  const blob = new Blob([text], { type: 'application/json' });
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Copia de Mi Gym' }).catch((err) => {
        if (!err || err.name !== 'AbortError') download(blob, name);
      });
      return;
    }
  } catch { /* sin compartir: se descarga */ }
  download(blob, name);
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(`Copia guardada: ${name}`);
}

async function onImportChosen(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  ui.importError = '';
  ui.pendingImport = null;
  try {
    const text = await file.text();
    const imported = importData(text, BASE_EXERCISES);
    ui.pendingImport = { state: imported, name: file.name };
    ui.confirm = 'import';
  } catch (err) {
    ui.importError = (err && err.message) || 'No se pudo leer el archivo.';
    ui.confirm = null;
  }
  render();
}

/* ---------- Acciones ---------- */

function resetTo(newState) {
  loadRoutine(newState);
  state = newState;
  stopTimer();
  dropAllPhotoURLs();
  ui.confirm = null;
  ui.editPlan = false;
  ui.addTo = null;
  ui.histSel = null;
  ui.date = today();
}

function stepWeight(current, dir) {
  let k = WEIGHT_STEPS.findIndex((s) => s >= current - 1e-9);
  if (k < 0) k = WEIGHT_STEPS.length - 1;
  if (dir > 0 && WEIGHT_STEPS[k] > current + 1e-9) return WEIGHT_STEPS[k];
  return WEIGHT_STEPS[Math.max(0, Math.min(WEIGHT_STEPS.length - 1, k + dir))];
}

const actions = {
  nav(el) {
    const target = el.getAttribute('href').slice(1);
    if (target === 'biblioteca') {
      ui.addTo = null;
      ui.newEx = false;
    }
    if (target === ui.route.name) {
      const main = app.querySelector('.scroll');
      if (main) main.scrollTo({ top: 0 });
      render();
    }
  },
  back(el, e) {
    e.preventDefault();
    if (ui.canPop) {
      ui.canPop = false;
      window.history.back();
    } else {
      location.replace(ui.back.hash);
    }
  },

  'pick-day'(el) { ui.date = el.dataset.date; render(); },
  week(el) { ui.date = addDays(ui.date, 7 * Number(el.dataset.dir)); render(); },
  'go-today'() { ui.date = today(); render(); },
  'plan-edit'() { ui.editPlan = !ui.editPlan; render(); },
  'plan-move'(el) {
    movePlan(state, weekday(ui.date), el.dataset.id, Number(el.dataset.dir));
    commit();
  },
  'plan-remove'(el) {
    togglePlan(state, weekday(ui.date), el.dataset.id);
    commit();
  },
  'add-exercise'() {
    ui.addTo = weekday(ui.date);
    ui.query = '';
    ui.group = '';
    ui.newEx = false;
    location.hash = '#biblioteca';
  },

  ask(el) { ui.confirm = el.dataset.confirm; render(); },
  'cancel-confirm'() { ui.confirm = null; ui.pendingImport = null; render(); },
  'demo-load'() {
    if (hasUserData()) { ui.confirm = 'demo-load'; render(); return; }
    actions['do-demo-load']();
  },
  async 'do-demo-load'() {
    // Con sesión, lo real se guarda aparte (en la meta de sync) y no se borran las fotos: al salir
    // del ejemplo vuelve todo. Mientras `state.demo` sea true, sync.js no sube ni baja nada.
    if (sync.user()) {
      if (!state.demo) await sync.holdForDemo(state);
    } else {
      quiet(clearPhotos());
    }
    resetTo(demoState(today(), BASE_EXERCISES));
    persist();
    quiet(sync.syncNow());                       // sin pedidos: solo pasa el estado a "ejemplo"
    toast('Cargamos 8 semanas de datos de ejemplo.');
    if (ui.route.name === 'hoy') render();
    else location.hash = '#hoy';
  },
  'do-demo-exit'() {
    const back = leaveDemo();
    render();
    toast(back ? 'Listo. Volvieron tus datos.' : 'Listo. Quedó tu rutina, sin registros.');
  },
  'do-clear-all'() {
    resetTo(freshState(BASE_EXERCISES));
    quiet(clearPhotos());
    quiet(sync.dropHeld());
    commit();
    toast('Se borraron todos los datos.');
  },
  'do-import'() {
    if (!ui.pendingImport) return;
    const imported = ui.pendingImport.state;
    ui.pendingImport = null;
    resetTo(imported);
    quiet(sync.dropHeld());
    commit();
    toast(sync.user() ? 'Datos importados. Se suben a tu perfil.' : 'Datos importados.');
  },

  step(el) {
    const { id, date } = cur();
    if (!id) return;
    stepField(state, date, id, Number(el.dataset.i), el.dataset.field, Number(el.dataset.dir));
    commit();
  },
  done(el) {
    const { id, date, ex } = cur();
    if (!id) return;
    const nowDone = toggleDone(state, date, id, Number(el.dataset.i));
    // También después de la última serie: ahí se descansa antes del ejercicio siguiente.
    if (nowDone && ex.rest > 0) startTimer(ex.rest, id);
    commit();
  },
  'note-done'(el) {
    const { id } = cur();
    if (!id) return;
    setNoteDone(state, el.dataset.date, id, cur().date);
    ui.noteEdit = null;
    commit();
  },
  'note-undo'(el) {
    const { id } = cur();
    if (!id) return;
    setNoteDone(state, el.dataset.date, id, null);
    commit();
  },
  'note-edit'(el) {
    const { id } = cur();
    if (!id) return;
    ui.noteEdit = { id, date: el.dataset.date };
    ui.focusAfter = 'note-edit';
    render();
  },
  'note-edit-cancel'() {
    ui.noteEdit = null;
    render();
  },
  'note-edit-save'(el) {
    const { id } = cur();
    const field = document.getElementById('note-edit');
    if (!id || !field) return;
    const kept = setNote(state, el.dataset.date, id, { text: field.value });
    ui.noteEdit = null;
    commit();
    toast(kept ? 'Nota guardada.' : 'Nota borrada.');
  },
  'note-chip'(el) {
    const { id, date, ex } = cur();
    if (!id) return;
    const field = document.getElementById('comment-text');
    const typed = field ? field.value.trim() : (getNote(state, date, id)?.text || '');
    const add = chipText(el.dataset.chip, ex, getSets(state, date, id));
    const text = typed ? `${typed} ${add}` : add;
    const before = getNote(state, date, id);
    setNote(state, date, id, before ? { text } : { text, next: ui.noteNext });
    commit();
    if (field) {
      field.value = text;
      field.focus();
      field.setSelectionRange(text.length, text.length);
    }
  },
  'add-set'() {
    const { id, date } = cur();
    if (!id) return;
    addSet(state, date, id);
    commit();
  },
  'remove-set'() {
    const { id, date } = cur();
    if (!id) return;
    removeLastSet(state, date, id);
    commit();
  },
  'add-prev-set'(el) {
    const { id, date } = cur();
    if (!id) return;
    const prev = previousSession(state.log, id, date);
    const p = prev && prev.sets[Number(el.dataset.i)];
    if (!p) return;
    addSet(state, date, id, { kg: p.kg, reps: p.reps });
    commit();
  },
  rest(el) {
    const { id, ex } = cur();
    if (!id) return;
    const v = Math.max(0, Math.min(REST_MAX, (ex.rest || 0) + REST_STEP * Number(el.dataset.dir)));
    updateExercise(state, id, { rest: v });
    commit();
  },
  wstep(el) {
    const { id, ex } = cur();
    if (!id) return;
    updateExercise(state, id, { step: stepWeight(ex.step || 2.5, Number(el.dataset.dir)) });
    commit();
  },
  'timer-add'() {
    if (!timer) return;
    const left = Math.max(0, timer.endAt - Date.now());
    timer.endAt += REST_STEP * 1000;
    timer.total = Math.max(timer.total, left + REST_STEP * 1000);
    saveTimer();
    tick();
  },
  'timer-skip'() { stopTimer(); render(); },

  'photo-remove'(el) {
    const { id, ex } = cur();
    if (!id) return;
    const field = el.dataset.kind === 'ok' ? 'photoOk' : 'photoBad';
    const old = ex[field];
    if (!old) return;
    updateExercise(state, id, { [field]: null });
    dropPhotoURL(old);
    quiet(deletePhoto(old));
    commit();
  },
  'p3d-play'() {
    const p = stage3d.player;
    if (!p) return;
    p.playing = !p.playing;
    stage3d.playing = !!p.playing;
    render();
  },
  'p3d-slow'() {
    const p = stage3d.player;
    if (!p) return;
    stage3d.slow = !stage3d.slow;
    p.speed = stage3d.slow ? 0.4 : 1;
    render();
  },
  'p3d-look'(el) {
    if (stage3d.player) stage3d.player.look(Number(el.dataset.deg), 6);
  },
  'p3d-muscle'(el) {
    const { id } = cur();
    if (!id || stage3d.id !== id) return;
    const slug = el.dataset.slug;
    stage3d.focus = stage3d.focus === slug ? null : slug;
    // Antes de que cargue queda anotado y se aplica al arrancar (start3d).
    if (stage3d.player) {
      if (stage3d.focus) stage3d.player.focus(stage3d.focus);
      else stage3d.player.focus();
    }
    render();
  },
  'anim-full'() {
    const { id, ex } = cur();
    if (!id || !mediaOf(ex) || stage3d.id !== id || stage3d.status !== 'ready') return;
    ui.animFull = id;
    ui.focusAfter = 'anim-close';
    // Una entrada en el historial, con la misma dirección, para que Atrás cierre la capa.
    // window.history: `history` es la función de stats.js.
    try { window.history.pushState({ animFull: id }, ''); } catch { /* sin historial: se cierra igual */ }
    render();
  },
  'anim-close'(el, e) {
    // Tocar o arrastrar sobre el maniquí no cierra (arrastrar lo gira).
    if (el.classList.contains('anim-overlay') && e && e.target.closest && e.target.closest('.anim-overlay-stage')) return;
    closeAnimFull();
  },
  'list-edit'(el) {
    ui.listEdit = el.dataset.list;
    ui.focusAfter = `ta-${el.dataset.list}`;
    render();
  },
  'list-cancel'() { ui.listEdit = null; render(); },
  'list-save'(el) {
    const { id } = cur();
    const kind = el.dataset.list;
    const ta = document.getElementById(`ta-${kind}`);
    if (!id || !ta) return;
    const items = ta.value.split('\n').map((s) => s.trim()).filter(Boolean);
    updateExercise(state, id, { [kind]: items });
    ui.listEdit = null;
    commit();
  },
  'do-ex-delete'() {
    const { id } = cur();
    if (!id) return;
    const photos = deleteExercise(state, id) || [];
    for (const p of photos) {
      dropPhotoURL(p);
      quiet(deletePhoto(p));
    }
    if (timer && timer.exId === id) stopTimer();
    ui.confirm = null;
    persist();
    toast('Ejercicio eliminado.');
    location.replace('#biblioteca');
  },

  metric(el) { ui.metric = el.dataset.metric; render(); },
  'hist-pick'(el) { ui.histSel = { id: ui.route.id, date: el.dataset.date }; render(); },

  'lib-group'(el) { ui.group = el.dataset.group; render(); },
  'lib-toggle'(el) {
    if (!ui.addTo) return;
    togglePlan(state, ui.addTo, el.dataset.id);
    commit();
  },
  'lib-done'() {
    ui.addTo = null;
    ui.newEx = false;
    location.replace('#hoy');
  },
  'lib-new'() {
    ui.newEx = true;
    ui.newName = ui.query.trim();
    ui.newGroup = ui.group || GROUPS[0];
    ui.focusAfter = 'new-ex-name';
    const main = app.querySelector('.scroll');
    if (main) main.scrollTo({ top: 0 });
    render();
  },
  'lib-new-cancel'() { ui.newEx = false; render(); },

  install() {
    const p = installPrompt;
    if (!p) return;
    installPrompt = null;
    p.prompt();
    quiet(Promise.resolve(p.userChoice).finally(render));
  },
  export() { doExport(); },

  'login-show-pass'() {
    ui.showPass = !ui.showPass;
    render();
  },
  'login-skip'() {
    ui.login = null;
    ui.loginError = '';
    render();
    toast('Seguís sin respaldar. Podés entrar desde Ajustes.');
  },
  'account-login'() { showLogin('expired'); },
  async 'sync-now'() {
    await sync.syncNow();
    const st = sync.status();
    if (st.kind === 'ok' && !st.pending) toast('Listo: está todo respaldado.');
    else if (st.kind === 'offline') toast('Sin conexión: se sube cuando vuelva.');
    else if (st.kind === 'error') toast('No se pudo respaldar. Se vuelve a intentar solo.');
    render();
  },
  'do-logout'() { quiet(startLogout()); },
  'do-logout-force'() { quiet(finishLogout()); },
};

function closeAnimFull() {
  if (!ui.animFull) return;
  const h = window.history;
  if (h.state && h.state.animFull) {
    // Se saca la entrada que agregó la capa; al volver, popstate la cierra.
    h.back();
    return;
  }
  hideAnimFull();
}

function hideAnimFull() {
  if (!ui.animFull) return;
  ui.animFull = null;
  ui.focusAfter = 'anim-open';
  render();
}

function createExercise() {
  const name = ui.newName.trim();
  if (!name) {
    toast('Escribí un nombre para el ejercicio.');
    const input = document.getElementById('new-ex-name');
    if (input) input.focus();
    return;
  }
  const id = addExercise(state, { name, group: ui.newGroup });
  ui.newEx = false;
  ui.newName = '';
  if (ui.addTo) {
    togglePlan(state, ui.addTo, id);
    ui.query = '';
    commit();
    toast(`${name} se agregó al ${dayName(ui.addTo).toLowerCase()}.`);
  } else {
    persist();
    location.hash = exHash(id, 'tecnica', null);
  }
}

function commitSetInput(el) {
  const { id, date } = cur();
  if (!id) return;
  const i = Number(el.dataset.i);
  const field = el.dataset.field;
  const value = parseNum(el.value);
  const before = getSets(state, date, id)[i];
  if (!before) return;
  if (value !== null && value !== before[field]) {
    setField(state, date, id, i, field, value);
    persist();
  }
  const after = getSets(state, date, id)[i];
  el.value = field === 'kg' ? fmtNum(after.kg) : String(after.reps);
  render();
}

function onNoteNext(el) {
  const { id, date } = cur();
  if (!id) return;
  ui.noteNext = el.checked;
  if (getNote(state, date, id)) {
    setNote(state, date, id, { next: el.checked });
    commit();
  } else {
    render();
  }
}

function onExField(el) {
  const { id } = cur();
  if (!id) return;
  if (el.dataset.exfield === 'name') {
    const name = el.value.trim();
    if (name) updateExercise(state, id, { name });
    else el.value = state.exercises[id].name;
  } else {
    updateExercise(state, id, { group: el.value });
  }
  commit();
}

/* ---------- Eventos ---------- */

function bindEvents() {
  app.addEventListener('click', (e) => {
    const replaceLink = e.target.closest('a[data-replace]');
    if (replaceLink) {
      e.preventDefault();
      location.replace(replaceLink.getAttribute('href'));
      return;
    }
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled || !app.contains(el)) return;
    // En iOS tocar un botón no saca el foco del campo: se confirma a mano lo escrito.
    const active = document.activeElement;
    if (active && active !== el && active.matches && active.matches('input[data-field]')) {
      commitSetInput(active);
      active.blur();
    }
    if (active && active !== el && active.matches && active.matches('textarea[data-note]')) commitNoteInput(active);
    const fn = actions[el.dataset.action];
    if (fn) fn(el, e);
  });

  app.addEventListener('change', (e) => {
    const el = e.target;
    if (el.matches('input[data-field]')) commitSetInput(el);
    else if (el.matches('textarea[data-note]')) { if (commitNoteInput(el)) render(); }
    else if (el.matches('input[data-note-next]')) onNoteNext(el);
    else if (el.matches('input[data-photo]')) onPhotoChosen(el);
    else if (el.matches('input[data-import]')) onImportChosen(el);
    else if (el.matches('[data-exfield]')) onExField(el);
    else if (el.id === 'new-ex-group') ui.newGroup = el.value;
  });

  app.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'lib-search') {
      ui.query = el.value;
      render();
    } else if (el.matches('textarea[data-note]')) {
      commitNoteInput(el);
    } else if (el.id === 'new-ex-name') {
      ui.newName = el.value;
    } else if (el.id === 'login-user') {
      ui.loginUser = el.value;
    }
  });

  app.addEventListener('submit', (e) => {
    if (e.target.matches('[data-form="new-ex"]')) {
      e.preventDefault();
      createExercise();
    } else if (e.target.matches('[data-form="login"]')) {
      e.preventDefault();
      quiet(doLogin());
    }
  });

  app.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('input[data-field], [data-exfield="name"]')) {
      e.preventDefault();
      e.target.blur();
    }
  });

  app.addEventListener('focusin', (e) => {
    const el = e.target;
    if (el.matches('input[data-field]')) setTimeout(() => { if (document.activeElement === el) el.select(); }, 0);
  });

  window.addEventListener('hashchange', () => onHashChange(false));

  // Atrás del teléfono con el maniquí en pantalla completa: se cierra la capa.
  window.addEventListener('popstate', (e) => {
    if (ui.animFull && !(e.state && e.state.animFull === ui.animFull)) hideAnimFull();
  });

  document.addEventListener('keydown', (e) => {
    if (!ui.animFull) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeAnimFull();
    } else if (e.key === 'Tab') {
      // El foco no sale de la capa: va y viene entre sus botones.
      const overlay = app.querySelector('.anim-overlay');
      if (!overlay) return;
      const items = [...overlay.querySelectorAll('button:not(:disabled)')];
      if (!items.length) return;
      e.preventDefault();
      const k = items.indexOf(document.activeElement);
      const next = k < 0 ? 0 : (k + (e.shiftKey ? -1 : 1) + items.length) % items.length;
      items[next].focus();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      quiet(flush());
      // Se va a otra app (por ejemplo a poner música): se intenta subir ya lo pendiente.
      if (sync.hasPending()) quiet(sync.syncNow());
      return;
    }
    tick();
    sync.wake();
    const t = today();
    if (t !== lastToday) {
      if (ui.date === lastToday) ui.date = t;
      lastToday = t;
      render();
    }
  });
  window.addEventListener('pagehide', () => quiet(flush()));

  // La conexión va y viene en el gimnasio: al volver se sube lo pendiente.
  window.addEventListener('online', () => {
    quiet(sync.syncNow());
    if (ui.login) render();
  });
  window.addEventListener('offline', () => {
    quiet(sync.syncNow());
    if (ui.login) render();
  });

  // "Respaldado hace 2 min" se mantiene al día mientras se mira Ajustes.
  setInterval(() => {
    if (!ui.login && ui.route.name === 'ajustes' && document.visibilityState === 'visible') render();
  }, 30000);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    if (ui.route.name === 'ajustes') render();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    if (ui.route.name === 'ajustes') render();
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const register = () => navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service worker:', err));
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

/* ---------- Arranque ---------- */

async function boot() {
  try {
    setSaveErrorHandler(() => toast('No se pudo guardar. Revisá el espacio libre del teléfono.'));
  } catch { /* sin aviso de errores */ }

  let saved = null;
  let loadFailed = false;
  try {
    saved = await loadState();
  } catch (err) {
    console.error(err);
    loadFailed = true;
  }
  let meta = null;
  try {
    meta = await loadMeta();
  } catch (err) {
    console.error(err);
  }
  try {
    state = saved ? migrate(saved, BASE_EXERCISES) : freshState(BASE_EXERCISES);
  } catch (err) {
    console.error(err);
    loadFailed = !!saved || loadFailed;
    state = freshState(BASE_EXERCISES);
  }
  // Si no se pudieron leer los datos, no se guarda nada para no pisarlos.
  saveDisabled = loadFailed;

  // Con datos ilegibles no se sincroniza: se subiría un estado vacío encima del perfil.
  // Si hay sesión pero el teléfono perdió el estado (el navegador borró los datos), se toma
  // como primera entrada: se trae lo del servidor en vez de subir un estado vacío.
  if (meta && !saved && !loadFailed) meta = { ...meta, rev: null, base: null };
  sync.init(loadFailed ? null : meta);

  // Días de la rutina del usuario que este teléfono todavía no tenía.
  const loadedDays = sync.user() ? loadRoutine(state) : [];
  if (loadedDays.length && !saveDisabled) saveState(state);

  // Sin sesión guardada se pide entrar (salvo que no se puedan leer los datos: ahí la app
  // sigue como antes, sin respaldo).
  if (!sync.user() && !loadFailed) ui.login = { reason: 'first' };

  bindEvents();
  restoreTimer();
  onHashChange(true);
  if (loadFailed) toast('No se pudieron leer tus datos guardados. Lo que hagas ahora no se va a guardar.');
  else if (loadedDays.length) toast(`Rutina cargada: ${loadedDays.map((wd) => dayName(wd).toLowerCase()).join(', ')}.`);
  if (sync.user()) quiet(sync.syncNow());
  else if (ui.login) quiet(tryResume());
  registerServiceWorker();
}

boot();

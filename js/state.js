// Lógica pura sobre `state`: sin DOM, sin almacenamiento y sin importar library.js.
// Las funciones que modifican lo hacen sobre el mismo objeto; guardar es tarea de quien llama.

import { addDays, draftFrom, isISO, mondayOf, parseNum, previousSession, weekday } from './stats.js';

const EXERCISE_DEFAULTS = { rest: 90, step: 2.5, photoOk: null, photoBad: null };
const round2 = (n) => Math.round(n * 100) / 100;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function makeExercise(base) {
  return {
    id: base.id,
    name: base.name,
    group: base.group,
    cues: [...(base.cues || [])],
    errors: [...(base.errors || [])],
    figure: base.figure ?? null,
    ...EXERCISE_DEFAULTS,
    custom: false,
  };
}

function emptyPlan() {
  return { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
}

export function freshState(baseExercises) {
  const exercises = {};
  for (const b of baseExercises) exercises[b.id] = makeExercise(b);
  return { v: 1, exercises, plan: emptyPlan(), days: {}, log: {}, notes: {}, demo: false };
}

const isCount = (n) => Number.isInteger(n) && n >= 1;

/** Deja un objetivo bien formado o devuelve null si no se puede. */
function cleanTarget(t) {
  if (!isObj(t) || !isCount(t.sets) || !isCount(t.min) || !isCount(t.max) || t.min > t.max) return null;
  return {
    sets: t.sets,
    min: t.min,
    max: t.max,
    zone: typeof t.zone === 'string' ? t.zone : '',
    superset: typeof t.superset === 'string' && t.superset ? t.superset : null,
  };
}

// Historial que pasa de un ejercicio a otro (viejo → nuevo). Solo se mueve el registro de un día
// si ese día no tiene nada cargado en el ejercicio nuevo.
// Los martes de "Dominadas o jalón al pecho" fueron siempre jalón (2026-12-22).
const MERGED_EXERCISES = { 'dominadas-o-jalon': 'jalon' };

/**
 * Completa lo que falte sin pisar lo que cargó el usuario. Idempotente.
 * El nombre, el grupo y la figura de los ejercicios base siguen a la biblioteca.
 */
export function migrate(state, baseExercises) {
  const baseIds = new Set(baseExercises.map((b) => b.id));
  state.v = 1;
  if (!isObj(state.exercises)) state.exercises = {};
  for (const b of baseExercises) {
    const ex = state.exercises[b.id];
    if (!isObj(ex)) {
      state.exercises[b.id] = makeExercise(b);
    } else if (ex.custom !== true) {
      ex.name = b.name;
      ex.group = b.group;
      ex.figure = b.figure ?? null;
    }
  }
  for (const [id, ex] of Object.entries(state.exercises)) {
    ex.id = id;
    if (!Array.isArray(ex.cues)) ex.cues = [];
    if (!Array.isArray(ex.errors)) ex.errors = [];
    if (ex.figure === undefined) ex.figure = null;
    for (const [k, v] of Object.entries(EXERCISE_DEFAULTS)) {
      if (ex[k] === undefined) ex[k] = v;
    }
    if (typeof ex.custom !== 'boolean') ex.custom = !baseIds.has(id);
  }
  if (!isObj(state.plan)) state.plan = {};
  for (let d = 1; d <= 7; d++) {
    const list = Array.isArray(state.plan[d]) ? state.plan[d] : [];
    state.plan[d] = list.filter((id, i) => state.exercises[id] && list.indexOf(id) === i);
  }
  if (!isObj(state.days)) state.days = {};
  for (const key of Object.keys(state.days)) {
    const day = state.days[key];
    if (!isObj(day) || !(Number(key) >= 1 && Number(key) <= 7)) {
      delete state.days[key];
      continue;
    }
    if (typeof day.name !== 'string') day.name = '';
    if (!Number.isFinite(day.rev)) day.rev = 0;
    const targets = {};
    for (const [id, t] of Object.entries(isObj(day.targets) ? day.targets : {})) {
      const clean = state.exercises[id] ? cleanTarget(t) : null;
      if (clean) targets[id] = clean;
    }
    day.targets = targets;
  }
  if (!isObj(state.log)) state.log = {};
  for (const date of Object.keys(state.log)) {
    const day = state.log[date];
    for (const [from, to] of Object.entries(MERGED_EXERCISES)) {
      if (Array.isArray(day[from]) && day[from].length && !(Array.isArray(day[to]) && day[to].length)) {
        day[to] = day[from];
        delete day[from];
      }
    }
    for (const id of Object.keys(day)) {
      if (!Array.isArray(day[id]) || !day[id].length) delete day[id];
    }
    if (!Object.keys(day).length) delete state.log[date];
  }
  migrateNotes(state);
  state.demo = state.demo === true;
  return state;
}

/** Limpia y normaliza `state.notes`; pasa las notas de MERGED_EXERCISES. Idempotente. */
function migrateNotes(state) {
  if (!isObj(state.notes)) state.notes = {};
  for (const date of Object.keys(state.notes)) {
    const day = state.notes[date];
    if (!isISO(date) || !isObj(day)) {
      delete state.notes[date];
      continue;
    }
    for (const [from, to] of Object.entries(MERGED_EXERCISES)) {
      if (day[from] !== undefined && day[to] === undefined) {
        day[to] = day[from];
        delete day[from];
      }
    }
    for (const id of Object.keys(day)) {
      const n = day[id];
      if (!state.exercises[id] || !isObj(n) || typeof n.text !== 'string' || !n.text.trim()) {
        delete day[id];
        continue;
      }
      day[id] = {
        text: n.text.trim(),
        next: typeof n.next === 'boolean' ? n.next : true,
        doneOn: isISO(n.doneOn) ? n.doneOn : null,
      };
    }
    if (!Object.keys(day).length) delete state.notes[date];
  }
}

/* ---------- Datos de ejemplo ---------- */

// kg0: peso de la primera semana; inc: lo que sube cada dos semanas; reps: serie por serie.
const DEMO_PLAN = {
  1: [
    ['sentadilla', 60, 2.5, [8, 6, 5]],
    ['banca', 50, 2.5, [8, 6, 5]],
    ['remo-barra', 45, 2.5, [8, 7, 6]],
    ['militar', 30, 2.5, [8, 6, 5]],
  ],
  3: [
    ['peso-muerto', 80, 5, [6, 5, 4]],
    ['dominadas', 0, 0, [6, 5, 4]],
    ['curl-barra', 25, 2.5, [10, 8, 7]],
    ['plancha', 0, 0, [40, 35, 30]],
  ],
  5: [
    ['prensa', 120, 5, [10, 8, 6]],
    ['press-inclinado', 20, 2, [10, 8, 7]],
    ['jalon', 45, 2.5, [10, 8, 7]],
    ['elevaciones-laterales', 8, 1, [12, 10, 9]],
  ],
};

export function demoState(todayIso, baseExercises) {
  const state = freshState(baseExercises);
  state.demo = true;
  const monday = mondayOf(todayIso);
  const WEEKS = 8;

  for (const [wd, list] of Object.entries(DEMO_PLAN)) {
    for (const [id] of list) {
      if (state.exercises[id]) state.plan[wd].push(id);
    }
  }

  for (let w = 0; w < WEEKS; w++) {
    const weekMonday = addDays(monday, -7 * (WEEKS - w));
    for (const [wd, list] of Object.entries(DEMO_PLAN)) {
      const date = addDays(weekMonday, Number(wd) - 1);
      for (const [id, kg0, inc, reps0] of list) {
        if (!state.exercises[id]) continue;
        const kg = kg0 + inc * Math.floor((w + 1) / 2);
        let reps = reps0.map((r, i) => (w % 2 === 1 && i === 1 ? r + 1 : r) + (id === 'plancha' ? w : 0));
        if (w === 3) reps = reps.slice(0, 2);                  // una serie menos
        if (w === 5) reps = [...reps, reps[reps.length - 1]];  // una serie más
        const sets = reps.map((r) => ({ kg, reps: r, done: true }));
        if (w % 3 === 1) {                                     // la última serie con menos peso
          const last = sets[sets.length - 1];
          last.kg = Math.max(0, round2(kg - (inc || 0)));
        }
        (state.log[date] ||= {})[id] = sets;
      }
    }
  }
  return state;
}

/* ---------- Consulta del día ---------- */

export function dayExercises(state, date) {
  const ids = [...(state.plan[weekday(date)] || [])];
  for (const id of Object.keys(state.log[date] || {})) {
    if (!ids.includes(id) && state.exercises[id]) ids.push(id);
  }
  return ids;
}

export function hasStored(state, date, exId) {
  const s = state.log[date]?.[exId];
  return Array.isArray(s) && s.length > 0;
}

/**
 * Series guardadas o, si no hay, un borrador (copia nueva; no toca `state`).
 * El borrador copia la vez anterior; si nunca se hizo y el día tiene objetivo,
 * arranca con las series del objetivo.
 */
export function getSets(state, date, exId) {
  if (hasStored(state, date, exId)) return state.log[date][exId];
  const prev = previousSession(state.log, exId, date);
  const target = prev ? null : targetFor(state, date, exId);
  if (target) {
    const kg = draftFrom(null)[0].kg;
    return Array.from({ length: target.sets }, () => ({ kg, reps: target.max, done: false }));
  }
  return draftFrom(prev);
}

/* ---------- Rutina: nombre del día, objetivos y superseries ---------- */

/** Nombre del día de la semana en la rutina ("Push A + piernas pesadas") o ''. */
export function dayTitle(state, wd) {
  return state.days?.[wd]?.name || '';
}

/** Objetivo del ejercicio para el día de la semana de `date`: `{sets, min, max, zone, superset}` o null. */
export function targetFor(state, date, exId) {
  return state.days?.[weekday(date)]?.targets?.[exId] || null;
}

/**
 * Etiqueta de cada ejercicio del plan del día: "1", "2"… y "A1", "A2" para los que
 * van en superserie (la letra es la del grupo).
 */
export function planLabels(state, wd) {
  const targets = state.days?.[wd]?.targets || {};
  const labels = {};
  const inGroup = {};
  let n = 0;
  for (const id of state.plan[wd] || []) {
    const letter = targets[id]?.superset;
    if (letter) {
      inGroup[letter] = (inGroup[letter] || 0) + 1;
      labels[id] = letter + inGroup[letter];
    } else {
      n += 1;
      labels[id] = String(n);
    }
  }
  return labels;
}

/**
 * Carga en `state` los días de `routine` (ver routine.js) que todavía no se aplicaron
 * con ese `rev`: reemplaza el plan, el nombre y los objetivos de ese día.
 * Devuelve los días de la semana que cargó.
 */
export function applyRoutine(state, routine) {
  if (!isObj(state.days)) state.days = {};
  const applied = [];
  for (let wd = 1; wd <= 7; wd++) {
    const src = routine?.[wd];
    if (!isObj(src) || !Array.isArray(src.items) || !Number.isFinite(src.rev)) continue;
    const day = (state.days[wd] ||= { name: '', rev: 0, targets: {} });
    if (day.rev === src.rev) continue;
    const ids = [];
    const targets = {};
    for (const it of src.items) {
      if (!isObj(it) || !state.exercises[it.id] || ids.includes(it.id)) continue;
      ids.push(it.id);
      const [min, max] = Array.isArray(it.reps) ? it.reps : [it.reps, it.reps];
      const target = cleanTarget({ sets: it.sets, min, max, zone: it.zone, superset: it.superset });
      if (target) targets[it.id] = target;
    }
    state.plan[wd] = ids;
    day.name = typeof src.name === 'string' ? src.name : '';
    day.targets = targets;
    day.rev = src.rev;
    applied.push(wd);
  }
  return applied;
}

export function ensureSets(state, date, exId) {
  if (!hasStored(state, date, exId)) {
    const draft = getSets(state, date, exId);
    (state.log[date] ||= {})[exId] = draft;
  }
  return state.log[date][exId];
}

/* ---------- Edición de series ---------- */

function clampField(field, value) {
  if (field === 'kg') return Math.max(0, round2(value));
  return Math.max(1, Math.round(value));
}

/** `value` puede ser número o texto (acepta coma). Devuelve el valor guardado o null si no se pudo. */
export function setField(state, date, exId, i, field, value) {
  if (field !== 'kg' && field !== 'reps') return null;
  const n = typeof value === 'number' ? value : parseNum(value);
  if (n === null || !Number.isFinite(n)) return null;
  const sets = ensureSets(state, date, exId);
  if (!sets[i]) return null;
  sets[i][field] = clampField(field, n);
  return sets[i][field];
}

export function stepField(state, date, exId, i, field, dir) {
  if (field !== 'kg' && field !== 'reps') return null;
  const sets = ensureSets(state, date, exId);
  if (!sets[i]) return null;
  const delta = field === 'kg' ? state.exercises[exId]?.step ?? EXERCISE_DEFAULTS.step : 1;
  sets[i][field] = clampField(field, sets[i][field] + dir * delta);
  return sets[i][field];
}

export function toggleDone(state, date, exId, i) {
  const sets = ensureSets(state, date, exId);
  if (!sets[i]) return false;
  sets[i].done = !sets[i].done;
  return sets[i].done;
}

export function addSet(state, date, exId, from) {
  const sets = ensureSets(state, date, exId);
  const src = from || sets[sets.length - 1] || { kg: 20, reps: 10 };
  const set = { kg: src.kg, reps: src.reps, done: false };
  sets.push(set);
  return set;
}

export function removeLastSet(state, date, exId) {
  const sets = ensureSets(state, date, exId);
  if (sets.length > 1) sets.pop();
  return sets;
}

/* ---------- Comentarios por ejercicio ---------- */

/** Atajos de texto para los comentarios (la UI los muestra como chips). */
export const NOTE_CHIPS = [
  { id: 'subir', label: 'Subir peso' },
  { id: 'mantener', label: 'Mantener' },
  { id: 'bajar', label: 'Bajar peso' },
  { id: 'reps', label: 'Más reps' },
  { id: 'molestia', label: 'Molestia' },
];

/** Comentario `{text, next, doneOn}` de ese ejercicio en esa fecha, o null. */
export function getNote(state, date, exId) {
  return state.notes?.[date]?.[exId] || null;
}

/**
 * Crea o edita el comentario. `patch` puede traer `text` y/o `next`. Con texto vacío lo borra
 * (y el día si queda vacío) y devuelve null. Editar no toca `doneOn`.
 */
export function setNote(state, date, exId, patch) {
  if (!isObj(state.notes)) state.notes = {};
  const cur = state.notes[date]?.[exId] || { text: '', next: true, doneOn: null };
  const note = { ...cur };
  if (patch && 'text' in patch) note.text = String(patch.text ?? '').trim();
  if (patch && typeof patch.next === 'boolean') note.next = patch.next;
  if (!note.text) {
    if (state.notes[date]) {
      delete state.notes[date][exId];
      if (!Object.keys(state.notes[date]).length) delete state.notes[date];
    }
    return null;
  }
  (state.notes[date] ||= {})[exId] = note;
  return note;
}

/**
 * Comentario "para la próxima vez" más reciente de `exId` anterior a `date`, o null.
 * Si ya se cumplió, solo se devuelve hasta el día en que se cumplió (`doneHere`).
 */
export function pendingNote(state, exId, date) {
  let best = null;
  for (const [d, day] of Object.entries(state.notes || {})) {
    const n = day?.[exId];
    if (n && n.next === true && d < date && (!best || d > best.date)) best = { date: d, note: n };
  }
  if (!best) return null;
  const { text, next, doneOn } = best.note;
  if (doneOn !== null && doneOn < date) return null;
  return { date: best.date, text, next, doneOn, doneHere: doneOn === date };
}

/** Marca (fecha ISO) o desmarca (null) como cumplido el comentario de `noteDate`. Devuelve la nota o null. */
export function setNoteDone(state, noteDate, exId, doneOn) {
  const n = state.notes?.[noteDate]?.[exId];
  if (!n) return null;
  n.doneOn = doneOn;
  return n;
}

/** Todos los comentarios del ejercicio, del más nuevo al más viejo: `[{date, text, next, doneOn}]`. */
export function notesOf(state, exId) {
  const out = [];
  for (const [date, day] of Object.entries(state.notes || {})) {
    const n = day?.[exId];
    if (n) out.push({ date, text: n.text, next: n.next, doneOn: n.doneOn });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/* ---------- Plan semanal ---------- */

export function togglePlan(state, wd, exId) {
  const list = (state.plan[wd] ||= []);
  const at = list.indexOf(exId);
  if (at >= 0) {
    list.splice(at, 1);
    return false;
  }
  list.push(exId);
  return true;
}

/** Devuelve true si el ejercicio cambió de lugar. */
export function movePlan(state, wd, exId, dir) {
  const list = state.plan[wd] || [];
  const at = list.indexOf(exId);
  const to = at + dir;
  if (at < 0 || to < 0 || to >= list.length) return false;
  [list[at], list[to]] = [list[to], list[at]];
  return true;
}

/* ---------- Ejercicios propios ---------- */

function slug(name) {
  return name
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'ejercicio';
}

export function addExercise(state, { name, group }) {
  const base = `mi-${slug(name)}`;
  let id = base;
  for (let n = 2; state.exercises[id]; n++) id = `${base}-${n}`;
  state.exercises[id] = {
    id,
    name: name.trim(),
    group,
    cues: [],
    errors: [],
    figure: null,
    ...EXERCISE_DEFAULTS,
    custom: true,
  };
  return id;
}

export function updateExercise(state, exId, patch) {
  const ex = state.exercises[exId];
  if (!ex) return null;
  for (const key of ['name', 'group', 'cues', 'errors', 'rest', 'step', 'photoOk', 'photoBad']) {
    if (!(key in patch)) continue;
    const v = patch[key];
    if (key === 'rest') ex.rest = Math.max(0, Math.round(Number(v)) || 0);
    else if (key === 'step') ex.step = Number(v) > 0 ? round2(Number(v)) : ex.step;
    else if (key === 'name') ex.name = String(v).trim() || ex.name;
    else ex[key] = v;
  }
  return ex;
}

/** Devuelve los ids de fotos que quedaron sin dueño, para que quien llama las borre. */
export function deleteExercise(state, exId) {
  const ex = state.exercises[exId];
  if (!ex || !ex.custom) return [];
  delete state.exercises[exId];
  for (const wd of Object.keys(state.plan)) {
    state.plan[wd] = state.plan[wd].filter((id) => id !== exId);
  }
  for (const day of Object.values(state.days || {})) {
    if (day?.targets) delete day.targets[exId];
  }
  for (const date of Object.keys(state.notes || {})) {
    delete state.notes[date][exId];
    if (!Object.keys(state.notes[date]).length) delete state.notes[date];
  }
  return [ex.photoOk, ex.photoBad].filter(Boolean);
}

/* ---------- Copia de seguridad ---------- */

export function exportData(state) {
  return JSON.stringify(state, null, 2);
}

function fail(msg) {
  throw new Error(msg);
}

export function importData(text, baseExercises) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    fail('El archivo no es un JSON válido.');
  }
  if (!isObj(data)) fail('El archivo no tiene el formato de una copia de Mi Gym.');
  if (typeof data.v !== 'number') fail('El archivo no trae la versión de la copia de seguridad.');
  if (data.v > 1) fail('La copia es de una versión más nueva de la app.');
  if (!isObj(data.exercises)) fail('Faltan los ejercicios en la copia.');
  if (!isObj(data.log)) fail('Falta el registro de entrenamientos en la copia.');
  if (data.plan !== undefined && !isObj(data.plan)) fail('El plan semanal de la copia está mal formado.');
  if (data.notes !== undefined && !isObj(data.notes)) fail('Los comentarios de la copia están mal formados.');

  for (const [id, ex] of Object.entries(data.exercises)) {
    if (!isObj(ex) || typeof ex.name !== 'string') fail(`El ejercicio "${id}" está mal formado.`);
  }
  for (const [wd, list] of Object.entries(data.plan || {})) {
    if (!Array.isArray(list) || list.some((id) => typeof id !== 'string')) {
      fail(`El plan del día ${wd} está mal formado.`);
    }
  }
  for (const [date, day] of Object.entries(data.log)) {
    if (!isValidDate(date)) fail(`La fecha "${date}" del registro no es válida.`);
    if (!isObj(day)) fail(`El registro del ${date} está mal formado.`);
    for (const [id, sets] of Object.entries(day)) {
      if (!Array.isArray(sets)) fail(`Las series de "${id}" del ${date} están mal formadas.`);
      for (const s of sets) {
        if (!isObj(s) || !Number.isFinite(s.kg) || !Number.isFinite(s.reps)) {
          fail(`Hay una serie de "${id}" del ${date} con peso o repeticiones que no son números.`);
        }
        if (typeof s.done !== 'boolean') fail(`Hay una serie de "${id}" del ${date} sin el dato de si se hizo.`);
      }
    }
  }
  return migrate({ ...data, plan: data.plan || {} }, baseExercises);
}

function isValidDate(s) {
  if (!isISO(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

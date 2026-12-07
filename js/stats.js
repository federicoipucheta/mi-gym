// Cálculos puros: fechas, formato y comparación de sesiones.
// No toca el DOM ni el almacenamiento, así se puede probar con `node --test`.

const DAY_NAMES = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const DAY_SHORT = ['', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const DAY_LETTER = ['', 'L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTH_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/* ---------- Fechas (siempre en hora local, formato AAAA-MM-DD) ---------- */

export function toISO(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function fromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isISO(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s || '');
}

export function addDays(iso, n) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** 1 = lunes … 7 = domingo */
export function weekday(iso) {
  const g = fromISO(iso).getDay();
  return g === 0 ? 7 : g;
}

export function mondayOf(iso) {
  return addDays(iso, 1 - weekday(iso));
}

export function daysBetween(a, b) {
  return Math.round((fromISO(b) - fromISO(a)) / 86400000);
}

export const dayName = (wd) => DAY_NAMES[wd];
export const dayShort = (wd) => DAY_SHORT[wd];
export const dayLetter = (wd) => DAY_LETTER[wd];

/** "lun 23 nov" */
export function fmtDate(iso) {
  const d = fromISO(iso);
  return `${DAY_SHORT[weekday(iso)]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

/** "23 de noviembre" */
export function fmtDateLong(iso) {
  const d = fromISO(iso);
  return `${d.getDate()} de ${MONTH_LONG[d.getMonth()]}`;
}

/** "23/11" */
export function fmtDateTiny(iso) {
  const d = fromISO(iso);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** Distancia entre dos fechas dicha en palabras: "una semana antes", "3 días antes". */
export function fmtGap(prevIso, curIso) {
  const n = daysBetween(prevIso, curIso);
  if (n <= 0) return '';
  if (n === 1) return 'el día anterior';
  if (n === 7) return 'una semana antes';
  if (n % 7 === 0) return `${n / 7} semanas antes`;
  return `${n} días antes`;
}

/* ---------- Números ---------- */

/** 77.5 → "77,5" */
export function fmtNum(n) {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

/** 2247.5 → "2.248" */
export function fmtInt(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Acepta coma o punto. Devuelve null si no es un número. */
export function parseNum(str) {
  const v = parseFloat(String(str).trim().replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

/** Diferencia con signo: "+2,5 kg", "−1 rep", o "" si es cero. */
export function fmtDiff(n, unit = '', big = false) {
  const r = Math.round(n * 100) / 100;
  if (!r) return '';
  const abs = big ? fmtInt(Math.abs(r)) : fmtNum(Math.abs(r));
  return `${r > 0 ? '+' : '−'}${abs}${unit ? ' ' + unit : ''}`;
}

export const plural = (n, one, many) => (Math.abs(n) === 1 ? one : many);

/* ---------- Series y sesiones ---------- */

export function doneSets(sets) {
  return (sets || []).filter((s) => s.done);
}

/** 1RM estimado (Epley). Con 1 repetición es el peso mismo. */
export function e1rm(kg, reps) {
  return reps <= 1 ? kg : kg * (1 + reps / 30);
}

/** Totales de una sesión: solo cuentan las series marcadas como hechas. */
export function sessionStats(sets) {
  const d = doneSets(sets);
  return {
    sets: d.length,
    reps: d.reduce((t, s) => t + s.reps, 0),
    maxKg: d.reduce((m, s) => Math.max(m, s.kg), 0),
    volume: d.reduce((t, s) => t + s.kg * s.reps, 0),
    e1rm: Math.round(d.reduce((m, s) => Math.max(m, e1rm(s.kg, s.reps)), 0) * 10) / 10,
  };
}

/** Diferencia de totales entre dos sesiones (actual − anterior). */
export function compareStats(cur, prev) {
  return {
    sets: cur.sets - prev.sets,
    reps: cur.reps - prev.reps,
    maxKg: Math.round((cur.maxKg - prev.maxKg) * 100) / 100,
    volume: Math.round((cur.volume - prev.volume) * 100) / 100,
    e1rm: Math.round((cur.e1rm - prev.e1rm) * 10) / 10,
  };
}

/** Diferencia de una serie contra la misma serie de la sesión anterior. */
export function setDiff(cur, prev) {
  if (!cur || !prev) return null;
  return { kg: Math.round((cur.kg - prev.kg) * 100) / 100, reps: cur.reps - prev.reps };
}

/**
 * Historial de un ejercicio, de la sesión más vieja a la más nueva.
 * Cada sesión trae solo las series hechas; los días sin series hechas no cuentan.
 */
export function history(log, exId) {
  const out = [];
  for (const date of Object.keys(log).sort()) {
    const sets = doneSets(log[date][exId]);
    if (sets.length) out.push({ date, sets });
  }
  return out;
}

/** Última sesión del ejercicio anterior a `beforeDate`, o null. */
export function previousSession(log, exId, beforeDate) {
  let found = null;
  for (const date of Object.keys(log).sort()) {
    if (date >= beforeDate) break;
    const sets = doneSets(log[date][exId]);
    if (sets.length) found = { date, sets };
  }
  return found;
}

/** Punto de partida para hoy: las mismas series de la vez anterior, sin marcar. */
export function draftFrom(prev) {
  if (prev && prev.sets.length) {
    return prev.sets.map((s) => ({ kg: s.kg, reps: s.reps, done: false }));
  }
  return [0, 1, 2].map(() => ({ kg: 20, reps: 10, done: false }));
}

/** "60 kg × 8 · 6 · 5" si el peso no cambia; "60×8 · 57,5×6 · 55×5" si cambia. */
export function fmtSets(sets) {
  if (!sets || !sets.length) return '';
  const same = sets.every((s) => s.kg === sets[0].kg);
  if (same) return `${fmtNum(sets[0].kg)} kg × ${sets.map((s) => s.reps).join(' · ')}`;
  return sets.map((s) => `${fmtNum(s.kg)}×${s.reps}`).join(' · ');
}

/** Escala "linda" para un gráfico: mínimo, máximo y marcas. */
export function niceScale(values) {
  const mn = Math.min(...values);
  const mx = Math.max(...values);
  const steps = [1, 2.5, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
  let step = steps[steps.length - 1];
  for (const s of steps) {
    if ((mx - mn) / s <= 3) { step = s; break; }
  }
  let lo = Math.floor(mn / step) * step;
  let hi = Math.ceil(mx / step) * step;
  if (hi === lo) { hi = lo + step; if (lo >= step) lo -= step; }
  const ticks = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100);
  return { lo, hi, ticks };
}

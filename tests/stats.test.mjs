import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, weekday, mondayOf, daysBetween, toISO, fromISO, fmtDate, fmtGap,
  parseNum, fmtNum, fmtInt, fmtDiff,
  sessionStats, compareStats, setDiff, history, previousSession, draftFrom, fmtSets, niceScale,
} from '../js/stats.js';

test('addDays cruza fin de mes y de año', () => {
  assert.equal(addDays('2025-01-31', 1), '2025-02-01');
  assert.equal(addDays('2025-12-31', 1), '2026-01-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2025-03-01', -1), '2025-02-28');
});

test('weekday: lunes es 1 y domingo es 7', () => {
  assert.equal(weekday('2025-11-24'), 1);
  assert.equal(weekday('2025-11-30'), 7);
  assert.equal(weekday('2025-12-01'), 1);
});

test('mondayOf: lunes de la semana, también en domingo y entre años', () => {
  assert.equal(mondayOf('2025-11-24'), '2025-11-24');
  assert.equal(mondayOf('2025-11-30'), '2025-11-24');
  assert.equal(mondayOf('2026-01-01'), '2025-12-29');
});

test('daysBetween, toISO/fromISO y formatos de fecha', () => {
  assert.equal(daysBetween('2025-12-31', '2026-01-07'), 7);
  assert.equal(toISO(fromISO('2025-03-09')), '2025-03-09');
  assert.equal(fmtDate('2025-11-23'), 'dom 23 nov');
  assert.equal(fmtGap('2025-11-17', '2025-11-24'), 'una semana antes');
  assert.equal(fmtGap('2025-11-10', '2025-11-24'), '2 semanas antes');
  assert.equal(fmtGap('2025-11-21', '2025-11-24'), '3 días antes');
});

test('parseNum acepta coma y punto, y devuelve null si no es número', () => {
  assert.equal(parseNum('77,5'), 77.5);
  assert.equal(parseNum(' 77.5 '), 77.5);
  assert.equal(parseNum('abc'), null);
  assert.equal(parseNum(''), null);
});

test('formatos de números', () => {
  assert.equal(fmtNum(77.5), '77,5');
  assert.equal(fmtInt(2247.5), '2.248');
  assert.equal(fmtDiff(2.5, 'kg'), '+2,5 kg');
  assert.equal(fmtDiff(-1, 'rep'), '−1 rep');
  assert.equal(fmtDiff(0), '');
});

const S = (kg, reps, done = true) => ({ kg, reps, done });

test('sessionStats ignora las series sin marcar', () => {
  const st = sessionStats([S(60, 8), S(60, 6), S(100, 10, false)]);
  assert.equal(st.sets, 2);
  assert.equal(st.reps, 14);
  assert.equal(st.maxKg, 60);
  assert.equal(st.volume, 60 * 14);
  assert.deepEqual(sessionStats([S(60, 8, false)]), sessionStats([]));
});

test('compareStats y setDiff', () => {
  const a = sessionStats([S(60, 8), S(60, 6), S(57.5, 5)]);
  const b = sessionStats([S(60, 8), S(60, 6)]);
  const d = compareStats(a, b);
  assert.equal(d.sets, 1);
  assert.equal(d.reps, 5);
  assert.equal(d.maxKg, 0);
  assert.equal(d.volume, 287.5);
  assert.deepEqual(setDiff(S(62.5, 7), S(60, 8)), { kg: 2.5, reps: -1 });
  assert.equal(setDiff(S(60, 8), undefined), null);
});

test('previousSession saltea días sin series hechas y no incluye la fecha propia', () => {
  const log = {
    '2025-11-10': { banca: [S(50, 8)] },
    '2025-11-17': { banca: [S(55, 8, false)] },
    '2025-11-24': { banca: [S(60, 8)] },
  };
  assert.equal(previousSession(log, 'banca', '2025-11-24').date, '2025-11-10');
  assert.equal(previousSession(log, 'banca', '2025-11-25').date, '2025-11-24');
  assert.equal(previousSession(log, 'banca', '2025-11-10'), null);
  assert.equal(previousSession(log, 'otro', '2025-12-01'), null);
  assert.deepEqual(history(log, 'banca').map((h) => h.date), ['2025-11-10', '2025-11-24']);
});

test('draftFrom copia la vez anterior sin marcar, o arma 3 series por defecto', () => {
  const draft = draftFrom({ date: 'x', sets: [S(60, 8), S(57.5, 6)] });
  assert.deepEqual(draft, [S(60, 8, false), S(57.5, 6, false)]);
  const dflt = draftFrom(null);
  assert.equal(dflt.length, 3);
  assert.ok(dflt.every((s) => !s.done));
});

test('fmtSets con mismo peso y con pesos distintos', () => {
  assert.equal(fmtSets([S(60, 8), S(60, 6), S(60, 5)]), '60 kg × 8 · 6 · 5');
  assert.equal(fmtSets([S(60, 8), S(57.5, 6), S(55, 5)]), '60×8 · 57,5×6 · 55×5');
  assert.equal(fmtSets([]), '');
});

test('niceScale con valores iguales y con rango normal', () => {
  const eq = niceScale([60, 60]);
  assert.ok(eq.lo < eq.hi);
  assert.ok(eq.lo <= 60 && eq.hi >= 60);
  assert.ok(eq.ticks.includes(60));
  const r = niceScale([52, 67]);
  assert.ok(r.lo <= 52 && r.hi >= 67);
  assert.ok(r.ticks.length >= 2 && r.ticks.length <= 6);
});

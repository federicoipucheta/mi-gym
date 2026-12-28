import test from 'node:test';
import assert from 'node:assert/strict';
import { mondayOf, weekday, addDays, history } from '../js/stats.js';
import {
  freshState, migrate, demoState, dayExercises, getSets, hasStored, ensureSets,
  setField, stepField, toggleDone, addSet, removeLastSet, togglePlan, movePlan,
  addExercise, updateExercise, deleteExercise, exportData, importData,
  dayTitle, targetFor, planLabels, applyRoutine,
  getNote, setNote, pendingNote, setNoteDone, notesOf, NOTE_CHIPS,
} from '../js/state.js';
import { BASE_EXERCISES } from '../js/library.js';
import { ROUTINE } from '../js/routine.js';

const BASE = [
  ['sentadilla', 'Piernas'], ['banca', 'Pecho'], ['remo-barra', 'Espalda'], ['militar', 'Hombros'],
  ['peso-muerto', 'Espalda'], ['dominadas', 'Espalda'], ['curl-barra', 'Brazos'], ['plancha', 'Core'],
  ['prensa', 'Piernas'], ['press-inclinado', 'Pecho'], ['jalon', 'Espalda'], ['elevaciones-laterales', 'Hombros'],
].map(([id, group]) => ({ id, name: id, group, cues: ['a', 'b', 'c'], errors: ['x', 'y', 'z'], figure: null }));

const D1 = '2025-11-24'; // lunes
const D2 = '2025-12-01'; // lunes siguiente

test('freshState completa los campos de cada ejercicio', () => {
  const s = freshState(BASE);
  assert.equal(s.demo, false);
  assert.deepEqual(s.plan[1], []);
  assert.equal(Object.keys(s.plan).length, 7);
  assert.deepEqual(
    { rest: s.exercises.banca.rest, step: s.exercises.banca.step, custom: s.exercises.banca.custom, photoOk: s.exercises.banca.photoOk },
    { rest: 90, step: 2.5, custom: false, photoOk: null },
  );
  s.exercises.banca.cues.push('mutado');
  assert.equal(BASE[1].cues.length, 3, 'no comparte arreglos con la base');
});

test('migrate agrega lo que falta y es idempotente', () => {
  const s = freshState(BASE.slice(0, 2));
  delete s.exercises.banca.rest;
  delete s.plan[3];
  s.log[D1] = {};
  migrate(s, BASE);
  assert.equal(s.exercises.banca.rest, 90);
  assert.ok(s.exercises.militar);
  assert.deepEqual(s.plan[3], []);
  assert.equal(s.log[D1], undefined, 'borra días vacíos');
  const once = JSON.stringify(s);
  migrate(s, BASE);
  assert.equal(JSON.stringify(s), once);
});

test('migrate pasa el historial de "Dominadas o jalón" al jalón sin pisar lo cargado', () => {
  const s = freshState(BASE_EXERCISES);
  const a = [{ kg: 50, reps: 10, done: true }];
  const b = [{ kg: 55, reps: 8, done: true }];
  const c = [{ kg: 60, reps: 6, done: true }];
  s.log = { '2026-12-09': { 'dominadas-o-jalon': a }, '2026-12-16': { 'dominadas-o-jalon': b, jalon: c } };
  migrate(s, BASE_EXERCISES);
  assert.deepEqual(s.log['2026-12-09'], { jalon: a });
  assert.deepEqual(s.log['2026-12-16'].jalon, c);
  assert.deepEqual(s.log['2026-12-16']['dominadas-o-jalon'], b);
  const before = JSON.stringify(s);
  migrate(s, BASE_EXERCISES);
  assert.equal(JSON.stringify(s), before);
});

test('demoState: determinístico, 8 semanas y nada en la semana actual', () => {
  const today = '2025-11-27';
  const a = demoState(today, BASE);
  const b = demoState(today, BASE);
  assert.deepEqual(a, b);
  assert.equal(a.demo, true);
  assert.deepEqual(a.plan[1], ['sentadilla', 'banca', 'remo-barra', 'militar']);
  assert.deepEqual(a.plan[3], ['peso-muerto', 'dominadas', 'curl-barra', 'plancha']);
  assert.deepEqual(a.plan[5], ['prensa', 'press-inclinado', 'jalon', 'elevaciones-laterales']);
  const monday = mondayOf(today);
  const dates = Object.keys(a.log).sort();
  assert.ok(dates.every((d) => d < monday));
  assert.equal(dates.length, 24);
  assert.equal(dates[0], addDays(monday, -56));

  const h = history(a.log, 'sentadilla');
  assert.equal(h.length, 8);
  const counts = h.map((x) => x.sets.length);
  assert.ok(counts.some((n) => n < 3) && counts.some((n) => n > 3), 'semanas con menos y con más series');
  assert.ok(h.some((x) => new Set(x.sets.map((s) => s.kg)).size > 1), 'alguna semana con pesos distintos');
  assert.ok(h.some((x) => new Set(x.sets.map((s) => s.reps)).size > 1), 'repeticiones distintas');
  assert.ok(h.at(-1).sets[0].kg > h[0].sets[0].kg, 'el peso progresa');
  assert.ok(h.every((x) => x.sets.every((s) => s.done)));
});

test('demoState saltea ejercicios que no están en la base', () => {
  const s = demoState('2025-11-27', BASE.filter((b) => b.id !== 'banca'));
  assert.ok(!s.plan[1].includes('banca'));
  assert.ok(Object.values(s.log).every((d) => !('banca' in d)));
  assert.equal(s.plan[1].length, 3);
});

test('dayExercises: plan del día más lo registrado fuera del plan', () => {
  const s = freshState(BASE);
  togglePlan(s, weekday(D1), 'banca');
  assert.deepEqual(dayExercises(s, D1), ['banca']);
  setField(s, D1, 'plancha', 0, 'reps', 30);
  assert.deepEqual(dayExercises(s, D1), ['banca', 'plancha']);
  assert.deepEqual(dayExercises(s, D2), ['banca']);
});

test('getSets arma el borrador desde la vez anterior sin tocar el state', () => {
  const s = freshState(BASE);
  s.log[D1] = { banca: [{ kg: 60, reps: 8, done: true }, { kg: 60, reps: 6, done: true }, { kg: 55, reps: 5, done: false }] };
  const before = JSON.stringify(s);
  const draft = getSets(s, D2, 'banca');
  assert.deepEqual(draft, [{ kg: 60, reps: 8, done: false }, { kg: 60, reps: 6, done: false }]);
  assert.equal(hasStored(s, D2, 'banca'), false);
  assert.equal(JSON.stringify(s), before);
  assert.equal(getSets(s, D1, 'banca').length, 3, 'la propia fecha devuelve lo guardado');
});

test('ensureSets guarda el borrador y devuelve el mismo arreglo', () => {
  const s = freshState(BASE);
  assert.equal(getSets(s, D1, 'banca').length, 3);
  const sets = ensureSets(s, D1, 'banca');
  assert.equal(hasStored(s, D1, 'banca'), true);
  assert.equal(ensureSets(s, D1, 'banca'), sets);
  assert.equal(s.log[D1].banca, sets);
});

test('setField: mínimos, decimales y entradas inválidas', () => {
  const s = freshState(BASE);
  assert.equal(setField(s, D1, 'banca', 0, 'kg', '62,5'), 62.5);
  assert.equal(setField(s, D1, 'banca', 0, 'kg', -5), 0);
  assert.equal(setField(s, D1, 'banca', 0, 'kg', 10.126), 10.13);
  assert.equal(setField(s, D1, 'banca', 1, 'reps', 0), 1);
  assert.equal(setField(s, D1, 'banca', 1, 'reps', 7.6), 8);
  assert.equal(setField(s, D1, 'banca', 1, 'reps', 'xx'), null);
  assert.equal(s.log[D1].banca[1].reps, 8);
  assert.equal(setField(s, D1, 'banca', 9, 'kg', 5), null);
});

test('setField sobre un día sin registro materializa el borrador', () => {
  const s = freshState(BASE);
  assert.equal(hasStored(s, D1, 'banca'), false);
  setField(s, D1, 'banca', 0, 'kg', 30);
  assert.equal(hasStored(s, D1, 'banca'), true);
  assert.equal(s.log[D1].banca.length, 3);
});

test('stepField usa el paso del ejercicio y respeta los mínimos', () => {
  const s = freshState(BASE);
  setField(s, D1, 'banca', 0, 'kg', 1);
  stepField(s, D1, 'banca', 0, 'kg', -1);
  assert.equal(s.log[D1].banca[0].kg, 0);
  stepField(s, D1, 'banca', 0, 'kg', 1);
  assert.equal(s.log[D1].banca[0].kg, 2.5);
  updateExercise(s, 'banca', { step: 1.25 });
  stepField(s, D1, 'banca', 0, 'kg', 1);
  assert.equal(s.log[D1].banca[0].kg, 3.75);
  setField(s, D1, 'banca', 0, 'reps', 1);
  stepField(s, D1, 'banca', 0, 'reps', -1);
  assert.equal(s.log[D1].banca[0].reps, 1);
  stepField(s, D1, 'banca', 0, 'reps', 1);
  assert.equal(s.log[D1].banca[0].reps, 2);
});

test('toggleDone, addSet y removeLastSet', () => {
  const s = freshState(BASE);
  assert.equal(toggleDone(s, D1, 'banca', 0), true);
  assert.equal(toggleDone(s, D1, 'banca', 0), false);
  setField(s, D1, 'banca', 2, 'kg', 40);
  const added = addSet(s, D1, 'banca');
  assert.deepEqual(added, { kg: 40, reps: 10, done: false });
  assert.equal(s.log[D1].banca.length, 4);
  addSet(s, D1, 'banca', { kg: 10, reps: 3 });
  assert.deepEqual(s.log[D1].banca[4], { kg: 10, reps: 3, done: false });
  for (let i = 0; i < 10; i++) removeLastSet(s, D1, 'banca');
  assert.equal(s.log[D1].banca.length, 1);
});

test('plan: agregar, quitar y mover en los bordes', () => {
  const s = freshState(BASE);
  assert.equal(togglePlan(s, 1, 'banca'), true);
  togglePlan(s, 1, 'militar');
  togglePlan(s, 1, 'plancha');
  assert.deepEqual(s.plan[1], ['banca', 'militar', 'plancha']);
  assert.equal(movePlan(s, 1, 'banca', -1), false);
  assert.equal(movePlan(s, 1, 'plancha', 1), false);
  assert.equal(movePlan(s, 1, 'militar', 1), true);
  assert.deepEqual(s.plan[1], ['banca', 'plancha', 'militar']);
  assert.equal(movePlan(s, 1, 'nada', 1), false);
  assert.equal(togglePlan(s, 1, 'plancha'), false);
  assert.deepEqual(s.plan[1], ['banca', 'militar']);
});

test('ejercicios propios: crear, actualizar y borrar conservando el log', () => {
  const s = freshState(BASE);
  const id = addExercise(s, { name: ' Remo  Invertido ', group: 'Espalda' });
  const id2 = addExercise(s, { name: 'Remo Invertido', group: 'Espalda' });
  assert.notEqual(id, id2);
  assert.equal(s.exercises[id].custom, true);
  assert.equal(s.exercises[id].name, 'Remo  Invertido');
  updateExercise(s, id, { name: 'Remo bajo', rest: 60, photoOk: 'p1', photoBad: 'p2', custom: false, id: 'x' });
  assert.equal(s.exercises[id].custom, true);
  assert.equal(s.exercises[id].id, id);
  togglePlan(s, 2, id);
  setField(s, D1, id, 0, 'kg', 20);
  assert.deepEqual(deleteExercise(s, id), ['p1', 'p2']);
  assert.equal(s.exercises[id], undefined);
  assert.deepEqual(s.plan[2], []);
  assert.ok(s.log[D1][id], 'el log se conserva');
  assert.deepEqual(dayExercises(s, D1), [], 'pero no se muestra un ejercicio borrado');
  assert.deepEqual(deleteExercise(s, 'banca'), []);
  assert.ok(s.exercises.banca, 'los base no se borran');
});

test('exportData e importData: ida y vuelta', () => {
  const s = demoState('2025-11-27', BASE);
  const back = importData(exportData(s), BASE);
  assert.deepEqual(back, s);
  const fresh = freshState(BASE);
  assert.deepEqual(importData(exportData(fresh), BASE), fresh);
});

test('importData migra copias viejas', () => {
  const old = freshState(BASE.slice(0, 2));
  const back = importData(JSON.stringify(old), BASE);
  assert.ok(back.exercises.militar);
});

test('importData rechaza datos rotos con mensajes en español', () => {
  const good = JSON.parse(exportData(demoState('2025-11-27', BASE)));
  const withLog = (fn) => { const c = structuredClone(good); fn(c); return JSON.stringify(c); };
  const firstDay = Object.keys(good.log)[0];

  assert.throws(() => importData('esto no es json', BASE), /JSON válido/);
  assert.throws(() => importData('[1,2]', BASE), /formato/);
  assert.throws(() => importData('{}', BASE), /versión/);
  assert.throws(() => importData(withLog((c) => { c.v = 2; }), BASE), /más nueva/);
  assert.throws(() => importData(withLog((c) => { delete c.exercises; }), BASE), /ejercicios/);
  assert.throws(() => importData(withLog((c) => { c.log = 5; }), BASE), /registro/);
  assert.throws(() => importData(withLog((c) => { c.plan = { 1: 'banca' }; }), BASE), /plan/);
  assert.throws(() => importData(withLog((c) => { c.log['ayer'] = {}; }), BASE), /fecha/);
  assert.throws(() => importData(withLog((c) => { c.log['2025-13-45'] = {}; }), BASE), /fecha/);
  assert.throws(() => importData(withLog((c) => { c.log[firstDay].sentadilla[0].kg = '60'; }), BASE), /no son números/);
  assert.throws(() => importData(withLog((c) => { c.log[firstDay].sentadilla[0].reps = null; }), BASE), /no son números/);
  assert.throws(() => importData(withLog((c) => { c.log[firstDay].sentadilla = 'x'; }), BASE), /mal formadas/);
});

/* ---------- Rutina ---------- */

const RUTINA = {
  1: {
    rev: 1,
    name: 'Push A',
    items: [
      { id: 'sentadilla', sets: 3, reps: [6, 8], zone: 'Cuádriceps' },
      { id: 'no-existe', sets: 3, reps: [6, 8] },
      { id: 'elevaciones-laterales', sets: 4, reps: [12, 15], zone: 'Hombro', superset: 'A' },
      { id: 'curl-barra', sets: 3, reps: 10, superset: 'A' },
      { id: 'plancha', sets: 2, reps: [12, 15] },
    ],
  },
};

test('applyRoutine carga el día con nombre, objetivos y etiquetas', () => {
  const s = freshState(BASE);
  assert.deepEqual(applyRoutine(s, RUTINA), [1]);
  assert.deepEqual(s.plan[1], ['sentadilla', 'elevaciones-laterales', 'curl-barra', 'plancha']);
  assert.equal(dayTitle(s, 1), 'Push A');
  assert.equal(dayTitle(s, 2), '');
  assert.deepEqual(targetFor(s, D1, 'sentadilla'), { sets: 3, min: 6, max: 8, zone: 'Cuádriceps', superset: null });
  assert.deepEqual(targetFor(s, D1, 'curl-barra'), { sets: 3, min: 10, max: 10, zone: '', superset: 'A' });
  assert.equal(targetFor(s, addDays(D1, 1), 'sentadilla'), null, 'el objetivo es de ese día de la semana');
  assert.deepEqual(planLabels(s, 1), { sentadilla: '1', 'elevaciones-laterales': 'A1', 'curl-barra': 'A2', plancha: '2' });
});

test('applyRoutine: una vez por rev, sin pisar lo que se editó después', () => {
  const s = freshState(BASE);
  applyRoutine(s, RUTINA);
  togglePlan(s, 1, 'plancha');
  togglePlan(s, 3, 'banca');
  assert.deepEqual(applyRoutine(s, RUTINA), [], 'el mismo rev no se aplica de nuevo');
  assert.deepEqual(s.plan[1], ['sentadilla', 'elevaciones-laterales', 'curl-barra']);

  const nueva = structuredClone(RUTINA);
  nueva[1].rev = 2;
  nueva[1].items = [{ id: 'banca', sets: 3, reps: [6, 8] }];
  assert.deepEqual(applyRoutine(s, nueva), [1]);
  assert.deepEqual(s.plan[1], ['banca']);
  assert.equal(targetFor(s, D1, 'sentadilla'), null);
  assert.deepEqual(s.plan[3], ['banca'], 'los otros días no se tocan');
});

test('getSets arranca con las series del objetivo si nunca se hizo el ejercicio', () => {
  const s = freshState(BASE);
  applyRoutine(s, RUTINA);
  assert.deepEqual(getSets(s, D1, 'elevaciones-laterales').map((x) => x.reps), [15, 15, 15, 15]);
  assert.equal(hasStored(s, D1, 'elevaciones-laterales'), false, 'el borrador no se guarda solo');
  setField(s, D1, 'elevaciones-laterales', 0, 'kg', 8);
  toggleDone(s, D1, 'elevaciones-laterales', 0);
  toggleDone(s, D1, 'elevaciones-laterales', 1);
  assert.equal(getSets(s, D2, 'elevaciones-laterales').length, 2, 'con historial copia las series hechas la vez anterior');
  assert.equal(getSets(s, addDays(D1, 1), 'banca').length, 3, 'sin objetivo, el borrador de siempre');
});

test('rutina: sobrevive a exportar e importar, y migrate descarta objetivos rotos', () => {
  const s = freshState(BASE);
  applyRoutine(s, RUTINA);
  const back = importData(exportData(s), BASE);
  assert.deepEqual(back, s);
  assert.deepEqual(applyRoutine(back, RUTINA), []);

  back.days[1].targets.sentadilla.min = 9;       // mínimo mayor que el máximo
  back.days[1].targets.fantasma = { sets: 3, min: 6, max: 8 };
  back.days[9] = { name: 'x', rev: 1, targets: {} };
  migrate(back, BASE);
  assert.equal(back.days[1].targets.sentadilla, undefined);
  assert.equal(back.days[1].targets.fantasma, undefined);
  assert.equal(back.days[9], undefined);
  assert.ok(back.days[1].targets.plancha);
});

test('migrate lleva el nombre de los ejercicios base al de la biblioteca', () => {
  const s = freshState(BASE);
  const propio = addExercise(s, { name: 'Mi remo', group: 'Espalda' });
  const renombrada = BASE.map((b) => (b.id === 'banca' ? { ...b, name: 'Press plano con barra' } : b));
  migrate(s, renombrada);
  assert.equal(s.exercises.banca.name, 'Press plano con barra');
  assert.equal(s.exercises[propio].name, 'Mi remo', 'los propios no se tocan');
});

test('la rutina real usa ejercicios que existen en la biblioteca', () => {
  const ids = new Set(BASE_EXERCISES.map((b) => b.id));
  for (const day of Object.values(ROUTINE)) {
    for (const it of day.items) assert.ok(ids.has(it.id), `falta "${it.id}" en la biblioteca`);
  }
  const s = freshState(BASE_EXERCISES);
  assert.deepEqual(applyRoutine(s, ROUTINE), Object.keys(ROUTINE).map(Number));
  assert.equal(s.plan[1].length, 8);
  assert.equal(Object.keys(s.days[1].targets).length, 8);
  assert.deepEqual(Object.values(planLabels(s, 1)), ['1', '2', '3', '4', '5', 'A1', 'A2', '6']);
  assert.deepEqual(Object.values(planLabels(s, 2)), ['1', '2', 'A1', 'A2', 'B1', 'B2', '3', 'C1', 'C2']);
  assert.deepEqual(Object.values(planLabels(s, 3)), ['1', '2', '3', '4', 'A1', 'A2', 'B1', 'B2', '5']);
  assert.deepEqual(Object.values(planLabels(s, 4)), ['1', '2', '3', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
  for (const wd of [2, 3, 4]) assert.equal(Object.keys(s.days[wd].targets).length, 9, `día ${wd}: 9 objetivos`);
  assert.deepEqual(s.days[2].targets['curl-predicador'], { sets: 2, min: 10, max: 12, zone: 'Bíceps, cabeza corta', superset: null });
  assert.equal(s.days[4].targets['curl-predicador'].sets, 3, 'el mismo ejercicio con otro objetivo otro día');
  assert.equal(ids.size, BASE_EXERCISES.length, 'ids únicos en la biblioteca');
  // Ejercicios de la planilla del coach de Euge que no sabemos con certeza cómo se hacen:
  // van sin técnica hasta que ella lo diga, en vez de inventarla.
  const sinTecnica = new Set(['horcajadas-step', 'conos-laterales', 'vitalizacion']);
  for (const b of BASE_EXERCISES) {
    if (sinTecnica.has(b.id)) assert.ok(!b.cues.length && !b.errors.length, `${b.id}: sin técnica a propósito`);
    else assert.ok(b.cues.length === 3 && b.errors.length === 3, `${b.id}: 3 claves y 3 errores`);
  }
  assert.equal(s.exercises[s.plan[1][6]].name, 'Extensión de tríceps sobre la cabeza en polea');
});

/* ---------- Comentarios ---------- */

test('freshState trae notes vacío y NOTE_CHIPS tiene los atajos', () => {
  assert.deepEqual(freshState(BASE).notes, {});
  assert.deepEqual(NOTE_CHIPS.map((c) => c.id), ['subir', 'mantener', 'bajar', 'reps', 'molestia']);
});

test('migrate limpia comentarios mal formados, normaliza y es idempotente', () => {
  const s = freshState(BASE);
  s.notes = {
    [D1]: {
      banca: { text: '  subir  ', next: 'si', doneOn: 'mañana' },
      jalon: { text: '   ', next: true, doneOn: null },
      inexistente: { text: 'x', next: true, doneOn: null },
      militar: 'texto',
      prensa: { text: 5 },
      plancha: { text: 'ok', next: false, doneOn: D2 },
    },
    'no-fecha': { banca: { text: 'x' } },
    [D2]: 'basura',
    '2025-12-08': { banca: { text: '' } },
  };
  migrate(s, BASE);
  assert.deepEqual(s.notes, {
    [D1]: {
      banca: { text: 'subir', next: true, doneOn: null },
      plancha: { text: 'ok', next: false, doneOn: D2 },
    },
  });
  const once = JSON.stringify(s);
  migrate(s, BASE);
  assert.equal(JSON.stringify(s), once);
  const t = freshState(BASE);
  t.notes = [];
  migrate(t, BASE);
  assert.deepEqual(t.notes, {});
  delete t.notes;
  assert.deepEqual(migrate(t, BASE).notes, {});
});

test('migrate pasa los comentarios de "Dominadas o jalón" al jalón sin pisar', () => {
  const s = freshState(BASE_EXERCISES);
  const n = (text) => ({ text, next: true, doneOn: null });
  s.notes = {
    '2026-12-09': { 'dominadas-o-jalon': n('a') },
    '2026-12-16': { 'dominadas-o-jalon': n('b'), jalon: n('c') },
  };
  migrate(s, BASE_EXERCISES);
  assert.deepEqual(s.notes['2026-12-09'], { jalon: n('a') });
  assert.deepEqual(s.notes['2026-12-16'].jalon, n('c'), 'no pisa la del destino');
});

test('setNote crea, edita y borra con texto vacío', () => {
  const s = freshState(BASE);
  assert.equal(getNote(s, D1, 'banca'), null);
  assert.deepEqual(setNote(s, D1, 'banca', { text: '  subir peso  ' }), { text: 'subir peso', next: true, doneOn: null });
  setNoteDone(s, D1, 'banca', D2);
  const edited = setNote(s, D1, 'banca', { text: 'subir 2 kg', next: false });
  assert.deepEqual(edited, { text: 'subir 2 kg', next: false, doneOn: D2 });
  assert.deepEqual(getNote(s, D1, 'banca'), edited);
  setNote(s, D1, 'militar', { text: 'otra' });
  assert.equal(setNote(s, D1, 'banca', { text: '  ' }), null);
  assert.deepEqual(Object.keys(s.notes[D1]), ['militar']);
  setNote(s, D1, 'militar', { text: '' });
  assert.deepEqual(s.notes, {});
  assert.equal(setNote(s, D1, 'banca', { text: '' }), null);
  assert.deepEqual(s.notes, {});
});

test('pendingNote toma solo la más reciente anterior con next', () => {
  const s = freshState(BASE);
  setNote(s, '2025-11-10', 'banca', { text: 'vieja' });
  setNote(s, D1, 'banca', { text: 'nueva' });
  setNote(s, '2025-11-26', 'banca', { text: 'solo hoy', next: false });
  setNote(s, D2, 'banca', { text: 'mismo día' });
  setNote(s, '2025-12-10', 'banca', { text: 'futura' });
  assert.deepEqual(pendingNote(s, 'banca', D2), { date: D1, text: 'nueva', next: true, doneOn: null, doneHere: false });
  assert.equal(pendingNote(s, 'banca', '2025-11-10'), null, 'no ve la del mismo día');
  assert.equal(pendingNote(s, 'militar', D2), null);
  const solo = freshState(BASE);
  setNote(solo, D1, 'banca', { text: 'x', next: false });
  assert.equal(pendingNote(solo, 'banca', D2), null);
});

test('pendingNote con doneOn: se ve cumplida ese día y desaparece después', () => {
  const s = freshState(BASE);
  setNote(s, D1, 'banca', { text: 'subir' });
  assert.equal(setNoteDone(s, D1, 'banca', D2).doneOn, D2);
  assert.equal(pendingNote(s, 'banca', D2).doneHere, true);
  assert.equal(pendingNote(s, 'banca', '2025-12-02'), null);
  assert.equal(pendingNote(s, 'banca', '2025-12-08'), null);
  setNoteDone(s, D1, 'banca', null);
  assert.equal(pendingNote(s, 'banca', '2025-12-08').doneOn, null);
  assert.equal(setNoteDone(s, D1, 'militar', D2), null);
});

test('notesOf ordena de la más nueva a la más vieja', () => {
  const s = freshState(BASE);
  setNote(s, D1, 'banca', { text: 'a' });
  setNote(s, D2, 'banca', { text: 'b', next: false });
  setNote(s, D2, 'militar', { text: 'c' });
  assert.deepEqual(notesOf(s, 'banca'), [
    { date: D2, text: 'b', next: false, doneOn: null },
    { date: D1, text: 'a', next: true, doneOn: null },
  ]);
  assert.deepEqual(notesOf(s, 'prensa'), []);
});

test('deleteExercise borra los comentarios del ejercicio propio', () => {
  const s = freshState(BASE);
  const id = addExercise(s, { name: 'Mío', group: 'Core' });
  setNote(s, D1, id, { text: 'x' });
  setNote(s, D2, id, { text: 'y' });
  setNote(s, D2, 'banca', { text: 'z' });
  deleteExercise(s, id);
  assert.deepEqual(Object.keys(s.notes), [D2]);
  assert.deepEqual(Object.keys(s.notes[D2]), ['banca']);
});

test('importData rechaza notes mal formado y acepta copias sin notes', () => {
  const s = freshState(BASE);
  setNote(s, D1, 'banca', { text: 'subir' });
  const back = importData(exportData(s), BASE);
  assert.equal(back.notes[D1].banca.text, 'subir');
  const bad = { ...JSON.parse(exportData(s)), notes: [] };
  assert.throws(() => importData(JSON.stringify(bad), BASE), /Los comentarios de la copia están mal formados\./);
  const old = JSON.parse(exportData(s));
  delete old.notes;
  assert.deepEqual(importData(JSON.stringify(old), BASE).notes, {});
});

test('la rutina de euge es su plan de fuerza propio y pisa la de fede que tenía', async () => {
  const { ROUTINES } = await import('../js/routine.js');
  const { fede, euge } = ROUTINES;
  // Lo que ya tenía cargado en el teléfono: la rutina de fede, lunes a jueves en rev 3 o 2 y el
  // viernes vacío en rev 2.
  const s = freshState(BASE_EXERCISES);
  const vieja = { 5: { rev: 2, name: '', items: [] } };
  for (const wd of [1, 2, 3, 4]) vieja[wd] = { ...fede[wd], rev: fede[wd].rev + 1 };
  applyRoutine(s, vieja);
  // Como en loadRoutine de app.js: solo los días con un rev más nuevo.
  const newer = Object.fromEntries(Object.entries(euge).filter(([wd, d]) => d.rev > (s.days[wd]?.rev || 0)));
  assert.deepEqual(applyRoutine(s, newer), [1, 2, 3, 4, 5]);
  // Todos los ejercicios existen en la biblioteca (applyRoutine salta los que no).
  for (const wd of [1, 2, 4, 5]) {
    assert.deepEqual(s.plan[wd], euge[wd].items.map((it) => it.id), `día ${wd}`);
    assert.equal(Object.keys(s.days[wd].targets).length, euge[wd].items.length);
    assert.match(s.days[wd].name, /^[AB][12] · /);
  }
  // Miércoles, sábado y domingo: descanso.
  assert.deepEqual(s.plan[3], []);
  assert.equal(s.days[3].name, '');
  assert.ok(!euge[6] && !euge[7]);
  // 70 % de las series en piernas, glúteos y abdomen.
  const grupo = Object.fromEntries(BASE_EXERCISES.map((b) => [b.id, b.group]));
  let baja = 0, total = 0;
  for (const day of Object.values(euge)) for (const it of day.items) {
    total += it.sets;
    if (['Piernas', 'Core'].includes(grupo[it.id])) baja += it.sets;
  }
  assert.equal(Math.round((baja / total) * 100), 71);
  assert.deepEqual(s.days[4].targets['zancada-atras'], { sets: 3, min: 10, max: 10, zone: 'Glúteo inferior · en Smith, 10 por pierna · descanso 2 min', superset: null });
});

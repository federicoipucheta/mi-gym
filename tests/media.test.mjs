import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MEDIA, mediaFor, PLAYER_BASE, MEDIA_CREDIT } from '../js/media.js';
import { BASE_EXERCISES } from '../js/library.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Los 20 músculos del catálogo de Open Exercises 3D: slug -> español (PLAN.md 14.1).
const DICT = {
  quads: 'Cuádriceps', glutes: 'Glúteos', hamstrings: 'Isquiotibiales', adductors: 'Aductores',
  abductors: 'Abductores', calves: 'Gemelos', shins: 'Tibiales', 'lower-back': 'Lumbares',
  abs: 'Abdomen', obliques: 'Oblicuos', chest: 'Pecho', 'front-delts': 'Hombro frontal',
  'side-delts': 'Hombro lateral', 'rear-delts': 'Hombro posterior', triceps: 'Tríceps',
  biceps: 'Bíceps', forearms: 'Antebrazos', lats: 'Dorsales', 'upper-back': 'Espalda alta',
  traps: 'Trapecio',
};
const ALLOWED = new Set(Object.values(DICT));
const catalog = new Map(
  JSON.parse(readFileSync(new URL('../tools/oe3d-catalog.json', import.meta.url), 'utf8')).map((e) => [e.id, e]),
);
const BASE_IDS = new Set(BASE_EXERCISES.map((e) => e.id));

test('hay una entrada por cada ejercicio base, en el mismo orden', () => {
  // Salvo los que quedaron sin técnica a propósito.
  const SIN_MODELO = ['horcajadas-step', 'conos-laterales', 'vitalizacion'];
  assert.deepEqual(Object.keys(MEDIA), BASE_EXERCISES.map((e) => e.id).filter((id) => !SIN_MODELO.includes(id)));
});

for (const [id, m] of Object.entries(MEDIA)) {
  test(`media de ${id}`, () => {
    assert.ok(BASE_IDS.has(id), 'el id no está en BASE_EXERCISES');

    assert.ok(existsSync(new URL(`../${m.thumb}`, import.meta.url)), `falta ${m.thumb}`);
    const head = readFileSync(new URL(`../${m.thumb}`, import.meta.url)).subarray(0, 12);
    assert.equal(head.toString('latin1', 0, 4), 'RIFF');
    assert.equal(head.toString('latin1', 8, 12), 'WEBP');

    const cat = catalog.get(m.model);
    assert.ok(cat, `el modelo ${m.model} no está en el catálogo`);

    assert.ok(m.primary.length > 0, 'primary vacío');
    const all = [...m.primary, ...m.secondary];
    for (const name of all) assert.ok(ALLOWED.has(name), `músculo fuera del conjunto: ${name}`);
    assert.equal(new Set(all).size, all.length, 'músculos repetidos');

    const slugs = [...m.muscles.primary, ...m.muscles.secondary];
    for (const s of slugs) assert.ok(Object.hasOwn(DICT, s), `slug desconocido: ${s}`);
    assert.equal(m.muscles.primary.length, m.primary.length);
    assert.equal(m.muscles.secondary.length, m.secondary.length);
    assert.deepEqual(m.muscles.primary.map((s) => DICT[s]), m.primary);
    assert.deepEqual(m.muscles.secondary.map((s) => DICT[s]), m.secondary);

    assert.equal(typeof m.approx, 'boolean');
  });
}

test('mediaFor devuelve la entrada o null', () => {
  assert.equal(mediaFor('sentadilla'), MEDIA.sentadilla);
  assert.equal(mediaFor(null), null);
  assert.equal(mediaFor(undefined), null);
  assert.equal(mediaFor('no-existe'), null);
  assert.equal(mediaFor('toString'), null);
  assert.equal(mediaFor('__proto__'), null);
});

test('PLAYER_BASE apunta a una carpeta con el reproductor y sus datos', () => {
  for (const f of ['player.js', 'body.bin', 'parts.bin']) {
    assert.ok(existsSync(new URL(`../${PLAYER_BASE}${f}`, import.meta.url)), `falta ${PLAYER_BASE}${f}`);
  }
});

test('hay crédito del maniquí', () => {
  assert.match(MEDIA_CREDIT, /Open Exercises 3D/);
});

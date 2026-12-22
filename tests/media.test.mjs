import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MEDIA, mediaFor, MEDIA_CREDIT } from '../js/media.js';
import { BASE_EXERCISES } from '../js/library.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Músculos permitidos: los valores del diccionario de tools/fetch-media.mjs.
const ALLOWED = new Set([
  'Glúteos', 'Cuádriceps', 'Isquiotibiales', 'Gemelos', 'Sóleo', 'Core', 'Pecho', 'Pecho alto',
  'Tríceps', 'Hombros', 'Hombro anterior', 'Hombro posterior', 'Dorsales', 'Romboides', 'Bíceps',
  'Braquial', 'Antebrazos', 'Trapecio', 'Espalda alta', 'Espalda', 'Lumbares', 'Abdomen', 'Oblicuos',
  'Abductores', 'Aductores', 'Serrato', 'Flexores de cadera', 'Manguito rotador', 'Muñecas', 'Tobillos',
  'Pies', 'Manos', 'Cuello', 'Ingle', 'Tibiales', 'Esternocleidomastoideo',
]);

const BASE_IDS = new Set(BASE_EXERCISES.map((e) => e.id));

test('cada animación corresponde a un ejercicio base', () => {
  for (const id of Object.keys(MEDIA)) assert.ok(BASE_IDS.has(id), `${id} no está en BASE_EXERCISES`);
});

test('cada animación apunta a un GIF que existe', () => {
  for (const [id, m] of Object.entries(MEDIA)) {
    assert.equal(m.gif, `media/ejercicios/${id}.gif`, id);
    const file = ROOT + m.gif;
    assert.ok(existsSync(file), `falta ${m.gif}`);
    const head = readFileSync(file).subarray(0, 6).toString('latin1');
    assert.ok(head === 'GIF89a' || head === 'GIF87a', `${m.gif} no es un GIF`);
  }
});

test('músculos en español, sin repetidos y con principal', () => {
  for (const [id, m] of Object.entries(MEDIA)) {
    assert.ok(Array.isArray(m.primary) && m.primary.length > 0, `${id}: sin músculo principal`);
    assert.ok(Array.isArray(m.secondary), `${id}: secondary no es lista`);
    const all = [...m.primary, ...m.secondary];
    for (const mu of all) assert.ok(ALLOWED.has(mu), `${id}: músculo no permitido "${mu}"`);
    assert.equal(new Set(all).size, all.length, `${id}: músculos repetidos`);
  }
});

test('origen y aproximación bien formados', () => {
  for (const [id, m] of Object.entries(MEDIA)) {
    assert.equal(typeof m.approx, 'boolean', id);
    assert.equal(typeof m.source?.id, 'string', id);
    assert.equal(typeof m.source?.name, 'string', id);
  }
});

test('mediaFor devuelve la entrada o null', () => {
  const [first] = Object.keys(MEDIA);
  assert.equal(mediaFor(first), MEDIA[first]);
  assert.equal(mediaFor('no-existe'), null);
  assert.equal(mediaFor('toString'), null);
  assert.equal(mediaFor(undefined), null);
  assert.equal(MEDIA_CREDIT, 'Animaciones: ExerciseDB');
});

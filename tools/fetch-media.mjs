// Baja las animaciones de ExerciseDB y genera js/media.js a partir de tools/media-map.json.
// Uso: node tools/fetch-media.mjs [--force]
//   --force   vuelve a bajar los GIF aunque ya estén en media/ejercicios/.
// Los músculos salen de tools/exercisedb-cache.json; si falta un ejercicio, se consulta la API
// y se agrega al caché. Sin dependencias: solo Node 18+.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BASE_EXERCISES } from '../js/library.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MAP_FILE = ROOT + 'tools/media-map.json';
const CACHE_FILE = ROOT + 'tools/exercisedb-cache.json';
const GIF_DIR = ROOT + 'media/ejercicios/';
const OUT_FILE = ROOT + 'js/media.js';
const API = 'https://oss.exercisedb.dev/api/v1/exercises';
const GIF_URL = (id) => `https://static.exercisedb.dev/media/${id}.gif`;
const FORCE = process.argv.includes('--force');

// Diccionario fijo de músculos (inglés de ExerciseDB → español de la app).
// Si aparece uno que no está acá, el script termina con error: hay que agregarlo a mano.
const MUSCLES = {
  'glutes': 'Glúteos',
  'gluteus maximus': 'Glúteos',
  'gluteus medius': 'Glúteos',
  'quadriceps': 'Cuádriceps',
  'quads': 'Cuádriceps',
  'hamstrings': 'Isquiotibiales',
  'calves': 'Gemelos',
  'gastrocnemius': 'Gemelos',
  'soleus': 'Sóleo',
  'core': 'Core',
  'pectorals': 'Pecho',
  'chest': 'Pecho',
  'upper chest': 'Pecho alto',
  'triceps': 'Tríceps',
  'deltoids': 'Hombros',
  'delts': 'Hombros',
  'shoulders': 'Hombros',
  'front deltoids': 'Hombro anterior',
  'anterior deltoid': 'Hombro anterior',
  'rear deltoids': 'Hombro posterior',
  'latissimus dorsi': 'Dorsales',
  'lats': 'Dorsales',
  'rhomboids': 'Romboides',
  'biceps': 'Bíceps',
  'brachialis': 'Braquial',
  'forearms': 'Antebrazos',
  'trapezius': 'Trapecio',
  'traps': 'Trapecio',
  'upper back': 'Espalda alta',
  'back': 'Espalda',
  'lower back': 'Lumbares',
  'erector spinae': 'Lumbares',
  'abs': 'Abdomen',
  'abdominals': 'Abdomen',
  'lower abs': 'Abdomen',
  'obliques': 'Oblicuos',
  'abductors': 'Abductores',
  'adductors': 'Aductores',
  'inner thighs': 'Aductores',
  'groin': 'Ingle',
  'serratus anterior': 'Serrato',
  'hip flexors': 'Flexores de cadera',
  'rotator cuff': 'Manguito rotador',
  'wrists': 'Muñecas',
  'wrist flexors': 'Antebrazos',
  'wrist extensors': 'Antebrazos',
  'ankles': 'Tobillos',
  'ankle stabilizers': 'Tobillos',
  'feet': 'Pies',
  'hands': 'Manos',
  'grip muscles': 'Antebrazos',
  'neck': 'Cuello',
  'levator scapulae': 'Cuello',
  'sternocleidomastoid': 'Esternocleidomastoideo',
  'shins': 'Tibiales',
  'tibialis anterior': 'Tibiales',
  'cardiovascular system': null, // no es un músculo: se descarta
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isGif(buf) {
  const head = buf.subarray(0, 6).toString('latin1');
  return head === 'GIF89a' || head === 'GIF87a';
}

async function getWithRetry(url) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch(url, { headers: { 'user-agent': 'mi-gym-fetch-media' } });
    if (res.ok) return res;
    console.warn(`  ${res.status} en ${url}, reintento ${attempt}`);
    await sleep(3000 * attempt);
  }
  throw new Error(`no se pudo bajar ${url}`);
}

// Datos del ejercicio de ExerciseDB: del caché, o de la API (y se guarda en el caché).
async function exerciseData(cache, edbId) {
  if (cache[edbId]) return cache[edbId];
  const res = await getWithRetry(`${API}/${edbId}`);
  const json = JSON.parse(await res.text());
  const d = json.data ?? json;
  if (!d || d.exerciseId !== edbId) throw new Error(`respuesta inesperada para ${edbId}`);
  cache[edbId] = {
    name: d.name,
    targetMuscles: d.targetMuscles ?? [],
    secondaryMuscles: d.secondaryMuscles ?? [],
  };
  return cache[edbId];
}

function translate(list, where) {
  const out = [];
  for (const raw of list) {
    const key = String(raw).trim().toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(MUSCLES, key)) {
      throw new Error(`músculo sin traducir "${raw}" (${where}): agregalo al diccionario MUSCLES`);
    }
    const es = MUSCLES[key];
    if (es && !out.includes(es)) out.push(es);
  }
  return out;
}

async function downloadGif(id, edbId) {
  const file = `${GIF_DIR}${id}.gif`;
  if (!FORCE && existsSync(file) && isGif(readFileSync(file))) return 'ya estaba';
  const res = await getWithRetry(GIF_URL(edbId));
  const buf = Buffer.from(await res.arrayBuffer());
  if (!isGif(buf)) throw new Error(`${edbId} no devolvió un GIF (${id}): elegí otro ejercicio en el mapa`);
  writeFileSync(file, buf);
  await sleep(400);
  return `${Math.round(buf.length / 1024)} KB`;
}

const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const key = (id) => (/^[a-z_$][a-z0-9_$]*$/i.test(id) ? id : q(id));
const arr = (a) => `[${a.map(q).join(', ')}]`;

async function main() {
  const map = JSON.parse(readFileSync(MAP_FILE, 'utf8'));
  const cache = existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, 'utf8')) : {};
  const baseIds = new Set(BASE_EXERCISES.map((e) => e.id));
  for (const id of Object.keys(map)) {
    if (!baseIds.has(id)) throw new Error(`el mapa tiene "${id}", que no está en BASE_EXERCISES`);
  }
  mkdirSync(GIF_DIR, { recursive: true });

  const entries = [];
  const missing = [];
  for (const ex of BASE_EXERCISES) {
    const m = map[ex.id];
    if (!m || !m.edbId) { missing.push(ex.id); continue; }
    const d = await exerciseData(cache, m.edbId);
    const primary = translate(d.targetMuscles, `${ex.id}, principal`);
    const secondary = translate(d.secondaryMuscles, `${ex.id}, secundarios`).filter((x) => !primary.includes(x));
    if (!primary.length) throw new Error(`${ex.id}: sin músculo principal`);
    const status = await downloadGif(ex.id, m.edbId);
    console.log(`${ex.id.padEnd(26)} ${m.edbId}  ${status}`);
    entries.push({ id: ex.id, edbId: m.edbId, name: d.name, approx: Boolean(m.approx), primary, secondary });
  }
  writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2) + '\n');

  const body = entries.map((e) => [
    `  ${key(e.id)}: {`,
    `    gif: ${q(`media/ejercicios/${e.id}.gif`)},`,
    `    primary: ${arr(e.primary)},`,
    `    secondary: ${arr(e.secondary)},`,
    `    source: { id: ${q(e.edbId)}, name: ${q(e.name)} },`,
    `    approx: ${e.approx},`,
    '  },',
  ].join('\n')).join('\n');

  const js = `// GENERADO por tools/fetch-media.mjs a partir de tools/media-map.json. No editar a mano:
// cambiá el mapa y volvé a correr \`node tools/fetch-media.mjs\`.
// Animaciones y músculos: ExerciseDB (https://oss.exercisedb.dev). Ver PLAN.md, sección 12.

export const MEDIA = {
${body}
};

// La animación de un ejercicio, o null (ejercicios propios o sin animación).
export function mediaFor(id) {
  return Object.prototype.hasOwnProperty.call(MEDIA, id) ? MEDIA[id] : null;
}

export const MEDIA_CREDIT = 'Animaciones: ExerciseDB';
`;
  writeFileSync(OUT_FILE, js);
  console.log(`\n${entries.length} animaciones escritas en js/media.js`);
  if (missing.length) console.log(`Sin animación: ${missing.join(', ')}`);
}

main().catch((err) => {
  console.error(`ERROR: ${err.message}`);
  process.exit(1);
});

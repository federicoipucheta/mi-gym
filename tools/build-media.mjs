// Genera js/media.js y baja las miniaturas a media/miniaturas/.
// Uso: node tools/build-media.mjs [--force]
// Entradas: tools/model-map.json (id -> modelo) y tools/oe3d-catalog.json (catálogo de Open Exercises 3D).
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BASE_EXERCISES } from '../js/library.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COMMIT = 'cedaeb8';
const THUMB_URL = (model) =>
  `https://raw.githubusercontent.com/azaroual/open-exercises-3d/${COMMIT}/dist/thumbs/${model}.webp`;
const force = process.argv.includes('--force');

const MUSCLES = {
  quads: 'Cuádriceps', glutes: 'Glúteos', hamstrings: 'Isquiotibiales', adductors: 'Aductores',
  abductors: 'Abductores', calves: 'Gemelos', shins: 'Tibiales', 'lower-back': 'Lumbares',
  abs: 'Abdomen', obliques: 'Oblicuos', chest: 'Pecho', 'front-delts': 'Hombro frontal',
  'side-delts': 'Hombro lateral', 'rear-delts': 'Hombro posterior', triceps: 'Tríceps',
  biceps: 'Bíceps', forearms: 'Antebrazos', lats: 'Dorsales', 'upper-back': 'Espalda alta',
  traps: 'Trapecio',
};

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const map = read('tools/model-map.json');
const catalog = new Map(read('tools/oe3d-catalog.json').map((e) => [e.id, e]));

const isWebp = (buf) =>
  buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP';

const errors = [];
const sinModelo = []; // ejercicios sin técnica a propósito: no se procesan
const entries = [];
mkdirSync(new URL('../media/miniaturas/', import.meta.url), { recursive: true });

for (const ex of BASE_EXERCISES) {
  const m = map[ex.id];
  if (!m) { sinModelo.push(ex.id); continue; }
  const cat = catalog.get(m.model);
  if (!cat) { errors.push(`${ex.id}: el modelo ${m.model} no existe en el catálogo`); continue; }

  const primary = [...new Set(cat.main)];
  const secondary = [...new Set(cat.help)].filter((s) => !primary.includes(s));
  for (const s of [...primary, ...secondary]) {
    if (!MUSCLES[s]) errors.push(`${ex.id}: músculo fuera del diccionario: ${s}`);
  }

  const file = `media/miniaturas/${ex.id}.webp`;
  const path = fileURLToPath(new URL(`../${file}`, import.meta.url));
  let ok = false;
  if (!force && existsSync(path)) ok = isWebp(readFileSync(path));
  if (!ok) {
    const res = await fetch(THUMB_URL(m.model));
    if (!res.ok) { errors.push(`${ex.id}: miniatura ${m.model} -> HTTP ${res.status}`); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    if (!isWebp(buf)) { errors.push(`${ex.id}: la miniatura de ${m.model} no es WebP`); continue; }
    writeFileSync(path, buf);
    console.log(`bajada ${file}`);
  }

  entries.push({
    id: ex.id, model: m.model, thumb: file,
    primary: primary.map((s) => MUSCLES[s]), secondary: secondary.map((s) => MUSCLES[s]),
    muscles: { primary, secondary }, approx: !!m.approx,
  });
}

if (sinModelo.length) console.log(`Sin modelo (se saltean): ${sinModelo.join(', ')}`);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const q = (v) => JSON.stringify(v);
const body = entries.map((e) => `  ${q(e.id)}: {
    model: ${q(e.model)},
    thumb: ${q(e.thumb)},
    primary: ${q(e.primary)},
    secondary: ${q(e.secondary)},
    muscles: { primary: ${q(e.muscles.primary)}, secondary: ${q(e.muscles.secondary)} },
    approx: ${e.approx},
  },`).join('\n');

const out = `// GENERADO por tools/build-media.mjs — no editar a mano (ver PLAN.md, sección 14).
// Mapa ejercicio base -> modelo de Open Exercises 3D, miniatura y músculos.

export const MEDIA = {
${body}
};

export function mediaFor(id) {
  return Object.prototype.hasOwnProperty.call(MEDIA, id) ? MEDIA[id] : null;
}

export const PLAYER_BASE = 'vendor/open-exercises-3d/';
export const MEDIA_CREDIT = 'Maniquí 3D: Open Exercises 3D (licencia MIT)';
`;
writeFileSync(new URL('../js/media.js', import.meta.url), out);
console.log(`js/media.js: ${entries.length} entradas`);

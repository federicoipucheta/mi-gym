// La rutina de cada perfil, día por día (1 = lunes … 7 = domingo).
// `ROUTINES[usuario]`: la app carga la del usuario que entró (sin usuario, ninguna).
// Se carga sola al abrir: cada día se aplica una vez por cada valor de `rev`, y solo si es más
// nuevo que el que ya tiene ese día (así una versión vieja de la app no pisa una rutina más nueva
// que llegó sincronizada desde otro teléfono).
// Para cambiar un día ya cargado, editá sus ejercicios y subile el `rev`; eso pisa lo que
// se haya editado de ese día dentro de la app. Los demás días no se tocan.
//
// Cada ejercicio: `id` de library.js, `sets` (series), `reps` ([mínimo, máximo] o un número),
// `zone` (texto libre) y, si va en superserie, `superset` con la letra del grupo.

const FEDE = {
  1: {
    rev: 2,
    name: 'Push A + piernas pesadas',
    items: [
      { id: 'sentadilla', sets: 3, reps: [6, 8], zone: 'Cuádriceps y glúteo' },
      { id: 'peso-muerto-rumano', sets: 3, reps: [8, 10], zone: 'Isquios y glúteo' },
      { id: 'banca', sets: 3, reps: [6, 8], zone: 'Pecho medio' },
      { id: 'press-inclinado', sets: 3, reps: [8, 10], zone: 'Pecho alto' },
      { id: 'press-declinado-maquina', sets: 2, reps: [8, 12], zone: 'Pecho bajo + tríceps' },
      { id: 'elevaciones-laterales', sets: 4, reps: [12, 15], zone: 'Hombro lateral', superset: 'A' },
      { id: 'triceps-sobre-cabeza', sets: 3, reps: [10, 12], zone: 'Tríceps, cabeza larga', superset: 'A' },
      { id: 'triceps-polea', sets: 2, reps: [12, 15], zone: 'Tríceps, lateral y medial' },
    ],
  },
  2: {
    rev: 2,
    name: 'Pull A + piernas livianas (tenis a la tarde)',
    items: [
      { id: 'jalon', sets: 4, reps: [6, 10], zone: 'Espalda, ancho (dorsales) · agarre ancho' },
      { id: 'remo-polea', sets: 3, reps: [10, 12], zone: 'Espalda, grosor (zona media)' },
      { id: 'pullover-polea', sets: 2, reps: [12, 15], zone: 'Espalda, ancho (dorsales)', superset: 'A' },
      { id: 'face-pull', sets: 3, reps: [12, 15], zone: 'Hombro posterior', superset: 'A' },
      { id: 'curl-inclinado', sets: 3, reps: [8, 12], zone: 'Bíceps, cabeza larga', superset: 'B' },
      { id: 'elevacion-rodillas', sets: 3, reps: [10, 15], zone: 'Abdomen (flexión)', superset: 'B' },
      { id: 'curl-predicador', sets: 2, reps: [10, 12], zone: 'Bíceps, cabeza corta' },
      { id: 'gemelos', sets: 4, reps: [10, 15], zone: 'Gemelos', superset: 'C' },
      { id: 'abduccion-cadera', sets: 3, reps: [12, 15], zone: 'Glúteo medio', superset: 'C' },
    ],
  },
  3: {
    rev: 2,
    name: 'Push B + piernas suaves (fútbol a la noche)',
    items: [
      { id: 'militar-mancuernas', sets: 3, reps: [6, 10], zone: 'Hombro anterior' },
      { id: 'press-inclinado-maquina', sets: 2, reps: [10, 12], zone: 'Pecho alto' },
      { id: 'pec-deck', sets: 2, reps: [12, 15], zone: 'Pecho medio' },
      { id: 'cruce-poleas-alto-bajo', sets: 2, reps: [12, 15], zone: 'Pecho bajo' },
      { id: 'laterales-polea', sets: 4, reps: [12, 15], zone: 'Hombro lateral', superset: 'A' },
      { id: 'press-frances', sets: 3, reps: [10, 12], zone: 'Tríceps, cabeza larga', superset: 'A' },
      { id: 'triceps-polea', sets: 2, reps: [12, 15], zone: 'Tríceps, lateral y medial', superset: 'B' },
      { id: 'extension-cuadriceps', sets: 2, reps: [12, 15], zone: 'Cuádriceps · dejá 3 en reserva', superset: 'B' },
      { id: 'aduccion-cadera', sets: 2, reps: [12, 15], zone: 'Aductores · dejá 3 en reserva' },
    ],
  },
  4: {
    rev: 1,
    name: 'Pull B + piernas moderadas',
    items: [
      { id: 'remo-barra-o-t', sets: 3, reps: [8, 10], zone: 'Espalda, grosor (zona media)' },
      { id: 'jalon', sets: 3, reps: [8, 12], zone: 'Espalda, ancho (dorsales) · agarre neutro o cerrado' },
      { id: 'remo-maquina-pecho', sets: 2, reps: [8, 12], zone: 'Espalda, grosor (dorsales y zona media)' },
      { id: 'pajaros', sets: 3, reps: [12, 15], zone: 'Hombro posterior', superset: 'A' },
      { id: 'curl-predicador', sets: 3, reps: [10, 12], zone: 'Bíceps, cabeza corta', superset: 'A' },
      { id: 'curl-martillo', sets: 2, reps: [10, 12], zone: 'Bíceps, cabeza larga + braquial y antebrazo', superset: 'B' },
      { id: 'pallof', sets: 3, reps: 10, zone: 'Abdomen y oblicuos (antirrotación) · 10 por lado', superset: 'B' },
      { id: 'curl-femoral', sets: 3, reps: [10, 12], zone: 'Isquios · bajada en 3 segundos', superset: 'C' },
      { id: 'gemelos-sentado', sets: 3, reps: [12, 15], zone: 'Sóleo (parte baja del gemelo)', superset: 'C' },
    ],
  },
};

// Rutina de Euge: desde el 2026-12-22 hace la misma que fede (lo pidió el dueño). Sale de FEDE,
// así que un cambio en la de fede le llega también a ella. Cada día lleva un `rev` uno más alto que
// el de fede porque el de ella ya estaba en 1 (su rutina anterior, de su coach, queda en la historia
// de git). Los nombres de los días van sin los deportes de fede. El viernes, que en su rutina
// anterior tenía ejercicios, queda vacío (descanso), como el de fede.
const EUGE = {
  ...Object.fromEntries(Object.entries(FEDE).map(([wd, day]) => [wd, {
    ...day,
    rev: day.rev + 1,
    name: day.name.replace(/\s*\(.*\)\s*$/, ''),
  }])),
  5: { rev: 2, name: '', items: [] },
};

export const ROUTINES = { fede: FEDE, euge: EUGE };

/** La rutina de fede con el nombre de antes (la usan los tests de state.js). */
export const ROUTINE = FEDE;

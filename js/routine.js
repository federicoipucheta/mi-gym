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

// Rutina de Euge, pasada por el dueño el 2026-12-21 (planilla de su coach, días 1 a 5 = lunes a viernes).
// Los grupos separados por línea en la planilla se hacen alternados: van como superseries A, B, C.
// `zone` lleva el nombre que usa el coach cuando el ejercicio de la biblioteca se llama distinto.
// Sugerencia del coach: aumentar cargas progresivamente en todos los ejercicios.
const EUGE = {
  1: {
    rev: 1,
    name: 'Día 1',
    items: [
      { id: 'sentadilla', sets: 4, reps: 12, zone: 'Sentadilla en jaula', superset: 'A' },
      { id: 'zancadas', sets: 4, reps: 10, zone: 'Estocadas a una pierna', superset: 'A' },
      { id: 'horcajadas-step', sets: 4, reps: 40, zone: 'Horcajadas al step', superset: 'A' },
      { id: 'extension-cuadriceps', sets: 4, reps: 10, zone: 'Camilla cuádriceps', superset: 'B' },
      { id: 'curl-femoral', sets: 4, reps: 10, zone: 'Camilla isquios', superset: 'B' },
      { id: 'militar', sets: 4, reps: 15, zone: 'Press hombro', superset: 'C' },
      { id: 'remo-trx', sets: 4, reps: 15, zone: 'Tirón TRX', superset: 'C' },
    ],
  },
  2: {
    rev: 1,
    name: 'Día 2',
    items: [
      { id: 'banca', sets: 4, reps: [6, 12], zone: 'Press banco · series de 12, 6, 12 y 6', superset: 'A' },
      { id: 'triceps-mancuerna-dos-manos', sets: 4, reps: 20, zone: 'Tríceps mancuerna a 2 manos', superset: 'A' },
      { id: 'crunch-banco', sets: 4, reps: 20, zone: 'Abdomen banco', superset: 'B' },
      { id: 'elevacion-piernas', sets: 4, reps: 20, zone: 'Abdomen inferior en banco', superset: 'B' },
      { id: 'plancha', sets: 4, reps: 30, zone: 'Planchas', superset: 'B' },
      { id: 'triceps-polea', sets: 4, reps: 10, zone: 'Tríceps polea', superset: 'C' },
      { id: 'aperturas', sets: 4, reps: 20, zone: 'Aperturas', superset: 'C' },
    ],
  },
  3: {
    rev: 1,
    name: 'Día 3',
    items: [
      { id: 'remo-polea', sets: 4, reps: 15, zone: 'Remo bajo', superset: 'A' },
      { id: 'pullover-polea', sets: 4, reps: 15, zone: 'Pullover', superset: 'A' },
      { id: 'jalon', sets: 4, reps: [6, 12], zone: 'Polea dorsal · series de 12, 6, 12 y 6', superset: 'B' },
      { id: 'curl-mancuernas', sets: 4, reps: 10, zone: 'Bíceps mancuerna', superset: 'B' },
      { id: 'remo-maquina-pecho', sets: 4, reps: 10, zone: 'Remo sentado', superset: 'C' },
      { id: 'curl-barra', sets: 4, reps: 10, zone: 'Bíceps barra', superset: 'C' },
      { id: 'remo-barra', sets: 4, reps: 12, zone: 'Remo barra', superset: 'C' },
    ],
  },
  4: {
    rev: 1,
    name: 'Día 4',
    items: [
      { id: 'step-frontal', sets: 4, reps: 30, zone: 'Step frontal', superset: 'A' },
      { id: 'conos-laterales', sets: 4, reps: 5, zone: 'Conos laterales', superset: 'A' },
      { id: 'vitalizacion', sets: 4, reps: 30, zone: 'Vitalización', superset: 'A' },
      { id: 'sentadilla-press', sets: 4, reps: 15, zone: 'Sentadilla con elevación hombro', superset: 'A' },
      { id: 'sentadilla-sumo', sets: 4, reps: 15, zone: 'Sumo', superset: 'B' },
      { id: 'crunch-banco', sets: 4, reps: 20, zone: 'Abdomen banco', superset: 'B' },
      { id: 'elevacion-piernas', sets: 4, reps: 20, zone: 'Abdomen inferior banco', superset: 'B' },
    ],
  },
  5: {
    rev: 1,
    name: 'Día 5',
    items: [
      { id: 'glutera', sets: 4, reps: 15, zone: 'Glutera', superset: 'A' },
      { id: 'peso-muerto', sets: 4, reps: 12, zone: 'Peso muerto', superset: 'A' },
      { id: 'press-mancuernas', sets: 4, reps: 12, zone: 'Press mancuerna', superset: 'B' },
      { id: 'remo-polea-una-mano', sets: 4, reps: 15, zone: 'Remo polea a 1 mano', superset: 'B' },
      { id: 'oblicuos-disco', sets: 4, reps: 20, zone: 'Oblicuos disco', superset: 'C' },
      { id: 'crunch-disco', sets: 4, reps: 20, zone: 'Abdomen disco', superset: 'C' },
      { id: 'puente-una-pierna', sets: 4, reps: 15, zone: 'Elevación pelvis a 1 pierna', superset: 'C' },
    ],
  },
};

export const ROUTINES = { fede: FEDE, euge: EUGE };

/** La rutina de fede con el nombre de antes (la usan los tests de state.js). */
export const ROUTINE = FEDE;

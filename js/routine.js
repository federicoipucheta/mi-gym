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

// Rutina de Euge: desde el 2026-12-27, plan de fuerza propio (pedido del dueño). 4 días con 70 % de
// las series en piernas, glúteos y abdomen: lunes A1 y jueves A2 de empuje, martes B1 y viernes B2
// de tirón, 72 h entre las dos sesiones de cada músculo. Miércoles queda de descanso. El plan
// completo, con qué parte de cada músculo trabaja cada ejercicio, está en
// design/plan-fuerza-euge.html (repo principal). Cada día va en rev 4 para pisar la rutina que
// tenía (la de fede, rev 2 a 3). Lunes en rev 5: la búlgara pasó a prensa a una pierna (2026-12-27). Ya no sale de FEDE: los cambios a la de fede no le llegan.
const EUGE = {
  1: {
    rev: 5,
    name: 'A1 · Empuje: cuádriceps + pecho y hombro',
    items: [
      { id: 'sentadilla-hack', sets: 4, reps: [6, 10], zone: 'Vastos del cuádriceps y glúteo inferior · bajar profundo · descanso 2–3 min' },
      { id: 'prensa-una-pierna', sets: 3, reps: [10, 12], zone: 'Glúteo inferior · pie alto en la plataforma · 10–12 por pierna · descanso 2 min' },
      { id: 'extension-cuadriceps', sets: 3, reps: [10, 15], zone: 'Recto femoral · respaldo bien reclinado, 1 s arriba · descanso 90 s' },
      { id: 'aduccion-cadera', sets: 2, reps: [12, 15], zone: 'Aductores · abrir todo y volver lento · descanso 90 s' },
      { id: 'crunch-polea', sets: 2, reps: [10, 15], zone: 'Recto abdominal · enrollar la columna · descanso 60–90 s' },
      { id: 'press-inclinado-maquina', sets: 3, reps: [8, 12], zone: 'Pecho superior · descanso 2 min' },
      { id: 'laterales-polea', sets: 3, reps: [12, 20], zone: 'Deltoide lateral · descanso 60–90 s' },
    ],
  },
  2: {
    rev: 4,
    name: 'B1 · Tirón: isquios y glúteo + espalda',
    items: [
      { id: 'peso-muerto-rumano', sets: 4, reps: [6, 10], zone: 'Isquios, glúteo y aductor mayor · cadera atrás, espalda recta · descanso 2–3 min' },
      { id: 'hip-thrust', sets: 3, reps: [8, 12], zone: 'Glúteo mayor · en máquina, pausa 1 s arriba · descanso 2 min' },
      { id: 'curl-femoral-sentado', sets: 3, reps: [8, 12], zone: 'Los cuatro isquios · torso inclinado adelante · descanso 90 s–2 min' },
      { id: 'abduccion-cadera', sets: 3, reps: [12, 20], zone: 'Glúteo medio, menor y superior · 2 series inclinada adelante, 1 derecha · descanso 90 s' },
      { id: 'pallof', sets: 2, reps: 10, zone: 'Oblicuos y transverso · 10 por lado · descanso 60 s' },
      { id: 'jalon', sets: 3, reps: [8, 12], zone: 'Dorsal ancho · agarre medio · descanso 2 min' },
      { id: 'pec-deck-invertido', sets: 3, reps: [12, 20], zone: 'Deltoide posterior y romboides · descanso 90 s' },
    ],
  },
  3: { rev: 4, name: '', items: [] },
  4: {
    rev: 4,
    name: 'A2 · Empuje: cuádriceps y glúteo + pecho, hombro y tríceps',
    items: [
      { id: 'prensa', sets: 4, reps: [8, 12], zone: 'Vastos del cuádriceps y glúteo · pies a media altura · descanso 2–3 min' },
      { id: 'zancada-atras', sets: 3, reps: 10, zone: 'Glúteo inferior · en Smith, 10 por pierna · descanso 2 min' },
      { id: 'extension-cuadriceps', sets: 2, reps: [12, 15], zone: 'Recto femoral · a una pierna, respaldo reclinado · descanso 90 s' },
      { id: 'abduccion-cadera', sets: 2, reps: [15, 20], zone: 'Glúteo medio · sentada derecha · descanso 90 s' },
      { id: 'gemelos', sets: 2, reps: [10, 15], zone: 'Gemelos · pausa 2 s abajo · descanso 60–90 s' },
      { id: 'elevacion-rodillas', sets: 2, reps: [10, 15], zone: 'Recto abdominal · en silla romana o colgada, enrollar la pelvis · descanso 60–90 s' },
      { id: 'press-pecho-maquina', sets: 2, reps: [8, 12], zone: 'Pecho medio · descanso 2 min' },
      { id: 'press-hombros-maquina', sets: 2, reps: [8, 12], zone: 'Deltoide anterior · descanso 2 min' },
      { id: 'triceps-sobre-cabeza', sets: 2, reps: [10, 15], zone: 'Tríceps, cabeza larga · descanso 90 s' },
    ],
  },
  5: {
    rev: 4,
    name: 'B2 · Tirón: glúteo e isquios + espalda y bíceps',
    items: [
      { id: 'hip-thrust', sets: 4, reps: [6, 10], zone: 'Glúteo mayor · pesado, con barra o máquina · descanso 2–3 min' },
      { id: 'curl-femoral', sets: 3, reps: [10, 12], zone: 'Isquios · acostado, bajada en 3 s · descanso 90 s' },
      { id: 'hiperextension', sets: 3, reps: [10, 15], zone: 'Glúteo · pies hacia afuera, espalda alta redondeada · descanso 90 s' },
      { id: 'gemelos-sentado', sets: 2, reps: [12, 20], zone: 'Sóleo · descanso 60–90 s' },
      { id: 'lenador-polea', sets: 2, reps: 10, zone: 'Oblicuos · 10 por lado · descanso 60 s' },
      { id: 'remo-polea', sets: 3, reps: [8, 12], zone: 'Espalda media y dorsal · agarre neutro · descanso 2 min' },
      { id: 'curl-polea', sets: 3, reps: [10, 15], zone: 'Bíceps · descanso 90 s' },
    ],
  },
};

export const ROUTINES = { fede: FEDE, euge: EUGE };

/** La rutina de fede con el nombre de antes (la usan los tests de state.js). */
export const ROUTINE = FEDE;

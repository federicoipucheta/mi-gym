// La rutina de la semana, día por día (1 = lunes … 7 = domingo).
// La app la carga sola al abrir: cada día se aplica una vez por cada valor de `rev`.
// Para cambiar un día ya cargado, editá sus ejercicios y subile el `rev`; eso pisa lo que
// se haya editado de ese día dentro de la app. Los demás días no se tocan.
//
// Cada ejercicio: `id` de library.js, `sets` (series), `reps` ([mínimo, máximo] o un número),
// `zone` (texto libre) y, si va en superserie, `superset` con la letra del grupo.

export const ROUTINE = {
  1: {
    rev: 1,
    name: 'Push A + piernas pesadas',
    items: [
      { id: 'sentadilla', sets: 3, reps: [6, 8], zone: 'Cuádriceps y glúteo' },
      { id: 'peso-muerto-rumano', sets: 3, reps: [8, 10], zone: 'Isquios y glúteo' },
      { id: 'banca', sets: 3, reps: [6, 8], zone: 'Pecho medio' },
      { id: 'press-inclinado', sets: 3, reps: [8, 10], zone: 'Pecho alto' },
      { id: 'fondos', sets: 2, reps: [8, 12], zone: 'Pecho bajo + tríceps' },
      { id: 'elevaciones-laterales', sets: 4, reps: [12, 15], zone: 'Hombro lateral', superset: 'A' },
      { id: 'triceps-sobre-cabeza', sets: 3, reps: [10, 12], zone: 'Tríceps, cabeza larga', superset: 'A' },
      { id: 'triceps-polea', sets: 2, reps: [12, 15], zone: 'Tríceps, lateral y medial' },
    ],
  },
};

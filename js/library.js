// Biblioteca de ejercicios base y figuras SVG de técnica ("así sí" / "así no").

export const GROUPS = ['Piernas', 'Pecho', 'Espalda', 'Hombros', 'Brazos', 'Core'];

export const BASE_EXERCISES = [
  // Piernas
  {
    id: 'sentadilla', name: 'Sentadilla', group: 'Piernas',
    cues: ['Espalda neutra y pecho arriba', 'Rodillas en la línea de los pies', 'Talones apoyados, barra sobre el medio del pie'],
    errors: ['Espalda redondeada', 'Talones despegados del piso', 'Pecho caído: la barra se va hacia adelante'],
    figure: 'sentadilla',
  },
  {
    id: 'prensa', name: 'Prensa de piernas', group: 'Piernas',
    cues: ['Espalda y cadera pegadas al respaldo', 'Rodillas en la línea de los pies', 'Bajá controlado, sin despegar la cadera'],
    errors: ['Cadera que se despega al bajar', 'Rodillas que se cierran hacia adentro', 'Extender las rodillas de golpe al final'],
    figure: null,
  },
  {
    id: 'zancadas', name: 'Zancadas', group: 'Piernas',
    cues: ['Torso erguido, abdomen firme', 'Paso largo, pie delantero apoyado entero', 'Rodilla delantera en línea con el pie'],
    errors: ['Rodilla que se cae hacia adentro', 'Paso corto con el talón levantado', 'Torso que se desploma hacia adelante'],
    figure: null,
  },
  {
    id: 'peso-muerto-rumano', name: 'Peso muerto rumano', group: 'Piernas',
    cues: ['Empujá la cadera hacia atrás', 'Barra rozando los muslos', 'Espalda neutra, rodillas apenas flexionadas'],
    errors: ['Redondear la espalda al bajar', 'Barra lejos de las piernas', 'Flexionar las rodillas como en sentadilla'],
    figure: null,
  },
  {
    id: 'extension-cuadriceps', name: 'Extensión de cuádriceps', group: 'Piernas',
    cues: ['Espalda apoyada y cadera pegada al asiento', 'Eje de la máquina a la altura de la rodilla', 'Subí fuerte y bajá lento'],
    errors: ['Despegar la cadera del asiento', 'Patear la carga con impulso', 'Dejar caer el peso al bajar'],
    figure: null,
  },
  {
    id: 'curl-femoral', name: 'Curl femoral', group: 'Piernas',
    cues: ['Cadera apoyada y quieta', 'Flexioná las rodillas hasta el final del recorrido', 'Bajá controlado, sin soltar la carga'],
    errors: ['Levantar la cadera para ayudarte', 'Rebotar al bajar el peso', 'Recorrido corto por exceso de carga'],
    figure: null,
  },
  {
    id: 'hip-thrust', name: 'Hip thrust', group: 'Piernas',
    cues: ['Espalda alta apoyada en el banco', 'Subí la cadera hasta alinear torso y muslos', 'Mentón levemente metido, mirada al frente'],
    errors: ['Arquear la zona lumbar al final', 'Pies demasiado lejos o demasiado cerca del banco', 'Soltar la cadera de golpe al bajar'],
    figure: null,
  },
  {
    id: 'gemelos', name: 'Elevación de gemelos parado', group: 'Piernas',
    cues: ['Subí lo más alto que puedas', 'Pausa arriba y bajada lenta', 'Estirá bien abajo, con control'],
    errors: ['Rebotar sin recorrido completo', 'Flexionar las rodillas para impulsarte', 'Caerte hacia afuera de los tobillos'],
    figure: null,
  },
  {
    id: 'sentadilla-bulgara', name: 'Sentadilla búlgara', group: 'Piernas',
    cues: ['Pie delantero lo bastante adelantado', 'Bajá recto, con el torso firme', 'Empujá con todo el pie delantero'],
    errors: ['Pie delantero pegado al banco', 'Rodilla que se cae hacia adentro', 'Empujar con el pie de atrás'],
    figure: null,
  },

  // Pecho
  {
    id: 'banca', name: 'Press plano con barra', group: 'Pecho',
    cues: ['Pies firmes en el piso', 'Glúteos y espalda alta apoyados en el banco', 'Barra sobre los hombros, muñecas rectas'],
    errors: ['Cola despegada del banco', 'Barra sobre el cuello', 'Pies en punta, sin apoyo firme'],
    figure: 'banca',
  },
  {
    id: 'press-inclinado', name: 'Press inclinado con mancuernas', group: 'Pecho',
    cues: ['Espalda alta y glúteos apoyados', 'Muñecas rectas sobre los codos', 'Bajá controlado hasta sentir el estiramiento'],
    errors: ['Chocar las mancuernas arriba', 'Codos abiertos a 90 grados del torso', 'Despegar la cola del banco'],
    figure: null,
  },
  {
    id: 'aperturas', name: 'Aperturas con mancuernas', group: 'Pecho',
    cues: ['Codos apenas flexionados y fijos', 'Abrí hasta sentir el estiramiento del pecho', 'Subí como abrazando un árbol'],
    errors: ['Estirar los codos como en un press', 'Bajar más de lo que tolera el hombro', 'Usar tanto peso que no controlás'],
    figure: null,
  },
  {
    id: 'fondos', name: 'Fondos en paralelas', group: 'Pecho',
    cues: ['Torso inclinado un poco hacia adelante', 'Bajá controlado hasta donde el hombro esté cómodo', 'Hombros lejos de las orejas'],
    errors: ['Bajar tanto que duele el hombro', 'Balancear las piernas para subir', 'Hombros encogidos hacia las orejas'],
    figure: null,
  },
  {
    id: 'flexiones', name: 'Flexiones de brazos', group: 'Pecho',
    cues: ['Cuerpo recto de cabeza a talones', 'Codos a unos 45 grados del torso', 'Pecho casi al piso en cada repetición'],
    errors: ['Cadera caída o levantada', 'Codos bien abiertos hacia los costados', 'Recorridos cortos, sin bajar el pecho'],
    figure: null,
  },

  // Espalda
  {
    id: 'peso-muerto', name: 'Peso muerto', group: 'Espalda',
    cues: ['Espalda neutra de la cadera a la cabeza', 'Barra pegada a las tibias', 'Brazos rectos, hombros apenas delante de la barra'],
    errors: ['Espalda redondeada', 'Barra lejos del cuerpo', 'Cadera alta y piernas rígidas'],
    figure: 'peso-muerto',
  },
  {
    id: 'remo-barra', name: 'Remo con barra', group: 'Espalda',
    cues: ['Espalda plana, torso inclinado', 'Codos hacia atrás, cerca del cuerpo', 'Barra al abdomen, sin impulso'],
    errors: ['Espalda redondeada', 'Torso erguido: tirás con impulso', 'Cuello forzado hacia arriba'],
    figure: 'remo-barra',
  },
  {
    id: 'dominadas', name: 'Dominadas', group: 'Espalda',
    cues: ['Empezá con los hombros activos, lejos de las orejas', 'Tirá los codos hacia las costillas', 'Bajá controlado hasta los brazos estirados'],
    errors: ['Patalear para subir', 'Dejarte caer sin control', 'Subir el mentón estirando el cuello'],
    figure: null,
  },
  {
    id: 'jalon', name: 'Jalón al pecho', group: 'Espalda',
    cues: ['Pecho arriba, leve inclinación hacia atrás', 'Llevá los codos hacia abajo y atrás', 'Barra a la altura de la clavícula'],
    errors: ['Balancear el torso para tirar', 'Bajar la barra por detrás de la nuca', 'Encoger los hombros hacia las orejas'],
    figure: null,
  },
  {
    id: 'remo-mancuerna', name: 'Remo con mancuerna', group: 'Espalda',
    cues: ['Espalda plana, apoyo firme', 'Llevá el codo hacia la cadera', 'Bajá estirando el brazo con control'],
    errors: ['Girar el torso para subir la mancuerna', 'Redondear la espalda', 'Tirar con el brazo y no con la espalda'],
    figure: null,
  },
  {
    id: 'remo-polea', name: 'Remo sentado en polea', group: 'Espalda',
    cues: ['Espalda erguida y pecho abierto', 'Tirá los codos hacia atrás', 'Volvé estirando los brazos con control'],
    errors: ['Balancear el torso adelante y atrás', 'Encoger los hombros al tirar', 'Redondear la espalda al estirar'],
    figure: null,
  },

  // Hombros
  {
    id: 'militar', name: 'Press militar', group: 'Hombros',
    cues: ['Barra alineada sobre hombros y pies', 'Abdomen y glúteos firmes', 'Cabeza neutra, mirada al frente'],
    errors: ['Arco lumbar exagerado', 'Barra adelantada del cuerpo', 'Impulso con las rodillas'],
    figure: 'militar',
  },
  {
    id: 'elevaciones-laterales', name: 'Elevaciones laterales con mancuerna', group: 'Hombros',
    cues: ['Codos apenas flexionados', 'Subí hasta la altura de los hombros', 'Bajá lento, sin soltar la tensión'],
    errors: ['Balancear el cuerpo para subir', 'Encoger los hombros hacia las orejas', 'Subir las mancuernas por encima de los hombros'],
    figure: null,
  },
  {
    id: 'pajaros', name: 'Pájaros', group: 'Hombros',
    cues: ['Torso inclinado y espalda plana', 'Abrí los brazos con los codos apenas flexionados', 'Llevá los codos hacia afuera, no hacia atrás'],
    errors: ['Balancear el torso para subir', 'Encoger los hombros al subir', 'Usar demasiado peso y perder el control'],
    figure: null,
  },
  {
    id: 'face-pull', name: 'Face pull', group: 'Hombros',
    cues: ['Polea a la altura de la cara', 'Tirá hacia la frente con los codos altos', 'Terminá con las manos a los lados de la cabeza'],
    errors: ['Inclinarte hacia atrás para tirar', 'Codos caídos', 'Cargar tanto que el recorrido es corto'],
    figure: null,
  },

  // Brazos
  {
    id: 'curl-barra', name: 'Curl de bíceps con barra', group: 'Brazos',
    cues: ['Codos pegados al cuerpo', 'Torso quieto, sin balanceo', 'Recorrido completo y bajada controlada'],
    errors: ['Torso inclinado hacia atrás', 'Codos que se adelantan', 'Impulso con la cadera'],
    figure: 'curl-barra',
  },
  {
    id: 'curl-martillo', name: 'Curl martillo', group: 'Brazos',
    cues: ['Palmas enfrentadas durante todo el recorrido', 'Codos pegados a los costados', 'Bajá controlado hasta estirar el brazo'],
    errors: ['Balancear el torso para subir', 'Codos que se adelantan', 'Soltar la mancuerna de golpe al bajar'],
    figure: null,
  },
  {
    id: 'curl-mancuernas', name: 'Curl con mancuernas', group: 'Brazos',
    cues: ['Codos pegados al cuerpo', 'Girá la muñeca hacia arriba mientras subís', 'Bajá lento, estirando bien el brazo'],
    errors: ['Balancear el torso para subir', 'Adelantar los codos', 'Recorrido corto, sin estirar abajo'],
    figure: null,
  },
  {
    id: 'triceps-polea', name: 'Pushdown con cuerda', group: 'Brazos',
    cues: ['Codos fijos junto a las costillas', 'Extendé los brazos por completo abajo', 'Subí controlado hasta los 90 grados'],
    errors: ['Abrir y adelantar los codos', 'Inclinar el torso para empujar con el peso del cuerpo', 'Soltar la polea de golpe al subir'],
    figure: null,
  },
  {
    id: 'triceps-sobre-cabeza', name: 'Extensión de tríceps sobre la cabeza en polea', group: 'Brazos',
    cues: ['Codos apuntando hacia adelante, cerca de la cabeza', 'Dejá que la cuerda baje detrás de la cabeza hasta estirar el tríceps', 'Extendé los brazos por completo sin mover los hombros'],
    errors: ['Abrir los codos hacia los costados', 'Arquear la zona lumbar para empujar', 'Recorrido corto, sin estirar atrás'],
    figure: null,
  },
  {
    id: 'press-frances', name: 'Press francés con barra Z', group: 'Brazos',
    cues: ['Codos apuntando al techo, juntos', 'Bajá la barra hacia la frente', 'Extendé los brazos sin mover los hombros'],
    errors: ['Abrir los codos hacia afuera', 'Convertirlo en press con los hombros', 'Bajar sin control cerca de la cara'],
    figure: null,
  },
  {
    id: 'fondos-banco', name: 'Fondos en banco', group: 'Brazos',
    cues: ['Espalda cerca del banco', 'Codos hacia atrás, sin abrirlos', 'Hombros lejos de las orejas'],
    errors: ['Bajar más de lo que tolera el hombro', 'Codos abiertos hacia los costados', 'Cadera lejos del banco'],
    figure: null,
  },

  // Core
  {
    id: 'plancha', name: 'Plancha', group: 'Core',
    cues: ['Cuerpo recto de cabeza a talones', 'Codos debajo de los hombros', 'Abdomen y glúteos firmes'],
    errors: ['Cadera caída hacia el piso', 'Cadera levantada como una carpa', 'Cuello que cuelga o se estira'],
    figure: null,
  },
  {
    id: 'elevacion-piernas', name: 'Elevación de piernas', group: 'Core',
    cues: ['Zona lumbar pegada al piso o al respaldo', 'Subí con las piernas casi estiradas', 'Bajá lento, sin dejar caer las piernas'],
    errors: ['Despegar la zona lumbar del piso', 'Balancear el cuerpo para subir', 'Dejar caer las piernas de golpe'],
    figure: null,
  },
  {
    id: 'crunch', name: 'Crunch abdominal', group: 'Core',
    cues: ['Enrollá el torso, levantando solo la parte alta', 'Zona lumbar apoyada en el piso', 'Subí y bajá lento, sin impulso'],
    errors: ['Tirar del cuello con las manos', 'Sentarte completo en vez de enrollar', 'Subir con impulso y rebote'],
    figure: null,
  },
  {
    id: 'rueda-abdominal', name: 'Rueda abdominal', group: 'Core',
    cues: ['Pelvis metida, abdomen firme', 'Estirá solo hasta donde mantengas el control', 'Volvé llevando los codos hacia las costillas'],
    errors: ['Hundir la zona lumbar al estirar', 'Ir más lejos de lo que controlás', 'Volver tirando con la cadera'],
    figure: null,
  },

  // Agregados con la rutina de la semana (martes a jueves)
  {
    id: 'gemelos-sentado', name: 'Elevación de gemelos sentado', group: 'Piernas',
    cues: ['Almohadilla firme sobre las rodillas', 'Subí los talones lo más alto que puedas y pausá arriba', 'Bajá lento hasta estirar bien el gemelo'],
    errors: ['Rebotar abajo sin pausa', 'Recorrido corto por exceso de carga', 'Empujar con las manos sobre las rodillas'],
    figure: null,
  },
  {
    id: 'abduccion-cadera', name: 'Abducción de cadera en máquina', group: 'Piernas',
    cues: ['Espalda apoyada y cadera pegada al asiento', 'Abrí las piernas empujando con la parte de afuera de la cadera', 'Volvé lento, sin dejar que las placas choquen'],
    errors: ['Balancear el torso para abrir', 'Soltar las piernas de golpe al cerrar', 'Recorrido corto por exceso de carga'],
    figure: null,
  },
  {
    id: 'aduccion-cadera', name: 'Aducción de cadera en máquina', group: 'Piernas',
    cues: ['Espalda apoyada y cadera pegada al asiento', 'Cerrá las piernas apretando la parte de adentro del muslo', 'Abrí lento hasta donde te sea cómodo'],
    errors: ['Abrir más de lo que tolera la ingle', 'Cerrar con impulso y golpear las placas', 'Despegar la espalda del respaldo'],
    figure: null,
  },
  {
    id: 'press-inclinado-maquina', name: 'Press inclinado en máquina', group: 'Pecho',
    cues: ['Asiento a una altura que deje las manijas a la altura del pecho alto', 'Espalda y glúteos apoyados, omóplatos juntos', 'Empujá sin trabar los codos arriba'],
    errors: ['Despegar la espalda del respaldo', 'Hombros que se adelantan al empujar', 'Bajar rápido y rebotar'],
    figure: null,
  },
  {
    id: 'pec-deck', name: 'Pec deck (aperturas en máquina)', group: 'Pecho',
    cues: ['Codos apenas flexionados y a la altura del pecho', 'Juntá los brazos apretando el pecho', 'Abrí lento hasta sentir el estiramiento'],
    errors: ['Abrir más de lo que tolera el hombro', 'Empujar con las manos en lugar de los brazos', 'Despegar la espalda del respaldo'],
    figure: null,
  },
  {
    id: 'declinado-o-fondos', name: 'Press declinado o fondos asistidos', group: 'Pecho',
    cues: ['Omóplatos juntos y pecho arriba', 'Bajá controlado hacia la parte baja del pecho', 'En fondos, torso inclinado un poco hacia adelante'],
    errors: ['Rebotar abajo', 'Hombros que se adelantan o se encogen', 'Bajar más de lo que tolera el hombro'],
    figure: null,
  },
  {
    id: 'press-declinado-maquina', name: 'Press declinado en máquina', group: 'Pecho',
    cues: ['Asiento a una altura que deje las manijas a la altura de la parte baja del pecho', 'Espalda apoyada y omóplatos juntos', 'Codos a unos 45° del cuerpo; empujá hacia abajo y adelante sin trabar los codos'],
    errors: ['Abrir los codos en cruz, a 90° del cuerpo', 'Despegar la espalda del respaldo al empujar', 'Soltar el peso de golpe en la vuelta'],
    figure: null,
  },
  {
    id: 'cruce-poleas-alto-bajo', name: 'Cruce de poleas de arriba hacia abajo', group: 'Pecho',
    cues: ['Poleas arriba, un paso adelante y torso apenas inclinado', 'Codos apenas flexionados y fijos durante todo el recorrido', 'Llevá las manos hacia abajo y adelante hasta juntarlas a la altura del ombligo'],
    errors: ['Doblar y estirar los codos: se vuelve un press', 'Encoger los hombros o dejar que se adelanten', 'Volver de golpe y perder el estiramiento del pecho'],
    figure: null,
  },
  {
    id: 'dominadas-o-jalon', name: 'Dominadas o jalón al pecho', group: 'Espalda',
    cues: ['Empezá con los hombros abajo, lejos de las orejas', 'Llevá los codos hacia las costillas', 'Bajá controlado hasta estirar los brazos'],
    errors: ['Balancear el cuerpo para subir o tirar', 'Encoger los hombros hacia las orejas', 'Recorrido corto, sin estirar arriba'],
    figure: null,
  },
  {
    id: 'pullover-polea', name: 'Pullover en polea', group: 'Espalda',
    cues: ['Brazos casi estirados, codos fijos', 'Llevá la barra o la cuerda hacia los muslos en arco', 'Torso inclinado y quieto, la espalda hace el trabajo'],
    errors: ['Doblar los codos y convertirlo en un empuje de tríceps', 'Balancear el torso para bajar', 'Arquear la zona lumbar'],
    figure: null,
  },
  {
    id: 'remo-barra-o-t', name: 'Remo con barra o remo en T', group: 'Espalda',
    cues: ['Espalda plana, torso inclinado', 'Codos hacia atrás, cerca del cuerpo', 'Tirá hacia el abdomen, sin impulso'],
    errors: ['Espalda redondeada', 'Torso que se endereza: tirás con impulso', 'Cuello forzado hacia arriba'],
    figure: 'remo-barra',
  },
  {
    id: 'remo-maquina-pecho', name: 'Remo en máquina con apoyo de pecho', group: 'Espalda',
    cues: ['Pecho apoyado durante todo el recorrido', 'Tirá los codos hacia atrás juntando los omóplatos', 'Estirá los brazos con control al volver'],
    errors: ['Despegar el pecho del apoyo para tirar', 'Encoger los hombros', 'Soltar la carga de golpe'],
    figure: null,
  },
  {
    id: 'militar-mancuernas', name: 'Press militar con mancuernas, sentado', group: 'Hombros',
    cues: ['Espalda apoyada en el respaldo casi vertical', 'Mancuernas a la altura de las orejas abajo', 'Subí sin chocarlas arriba'],
    errors: ['Arquear la zona lumbar despegándote del respaldo', 'Bajar muy poco', 'Codos muy por detrás del cuerpo'],
    figure: null,
  },
  {
    id: 'laterales-polea', name: 'Elevaciones laterales en polea', group: 'Hombros',
    cues: ['Polea baja, del lado contrario al brazo que trabaja', 'Subí hasta la altura del hombro con el codo apenas flexionado', 'Bajá lento sin soltar la tensión'],
    errors: ['Inclinar el torso para subir', 'Encoger el hombro hacia la oreja', 'Subir por encima del hombro'],
    figure: null,
  },
  {
    id: 'curl-inclinado', name: 'Curl inclinado con mancuernas', group: 'Brazos',
    cues: ['Banco a unos 45 grados, espalda apoyada', 'Brazos colgando detrás del torso al empezar', 'Subí sin adelantar los codos'],
    errors: ['Despegar los hombros del banco', 'Adelantar los codos al subir', 'Recorrido corto, sin estirar abajo'],
    figure: null,
  },
  {
    id: 'curl-predicador', name: 'Curl predicador', group: 'Brazos',
    cues: ['Axilas apoyadas en el borde del banco', 'Bajá hasta casi estirar el brazo', 'Subí sin despegar los brazos del apoyo'],
    errors: ['Trabar el codo abajo de golpe', 'Despegar los codos del apoyo', 'Levantar la cadera para ayudarte'],
    figure: null,
  },
  {
    id: 'elevacion-rodillas', name: 'Elevación de rodillas colgado', group: 'Core',
    cues: ['Colgado con los hombros activos', 'Subí las rodillas al pecho enrollando la pelvis', 'Bajá lento, sin balancearte'],
    errors: ['Balancearte para subir', 'Subir solo hasta la cadera, sin enrollar la pelvis', 'Dejar caer las piernas de golpe'],
    figure: null,
  },
  {
    id: 'pallof', name: 'Pallof press', group: 'Core',
    cues: ['De costado a la polea, pies al ancho de los hombros', 'Empujá las manos al frente sin dejar que el torso gire', 'Abdomen y glúteos firmes durante toda la serie'],
    errors: ['Dejar que la polea te gire el torso', 'Inclinarte hacia la polea o en contra', 'Contener la respiración'],
    figure: null,
  },

  // Rutina de Euge (2026-12-21). Los que no tienen indicaciones son nombres de su coach que no
  // sabemos con certeza cómo se hacen: se completan desde la app (Técnica) o cuando ella lo diga.
  {
    id: 'horcajadas-step', name: 'Horcajadas al step', group: 'Piernas',
    cues: [], errors: [], figure: null,
  },
  {
    id: 'conos-laterales', name: 'Conos laterales', group: 'Piernas',
    cues: [], errors: [], figure: null,
  },
  {
    id: 'vitalizacion', name: 'Vitalización', group: 'Piernas',
    cues: [], errors: [], figure: null,
  },
  {
    id: 'step-frontal', name: 'Subida al step frontal', group: 'Piernas',
    cues: ['Apoyá el pie entero arriba del step', 'Empujá con la pierna de arriba, no te impulses con la de abajo', 'Bajá controlando, sin dejarte caer'],
    errors: ['Apoyar solo la punta del pie', 'Que la rodilla se vaya hacia adentro', 'Inclinar mucho el torso hacia adelante'],
    figure: null,
  },
  {
    id: 'sentadilla-sumo', name: 'Sentadilla sumo', group: 'Piernas',
    cues: ['Pies bien abiertos y puntas hacia afuera', 'Rodillas en la misma dirección que las puntas', 'Espalda recta y peso en los talones'],
    errors: ['Rodillas que se cierran al subir', 'Redondear la espalda', 'Levantar los talones'],
    figure: null,
  },
  {
    id: 'sentadilla-press', name: 'Sentadilla con elevación de hombros', group: 'Piernas',
    cues: ['Bajá en sentadilla con el peso a la altura de los hombros', 'Al subir, usá el impulso de las piernas para llevar los brazos arriba', 'Abdomen firme durante todo el movimiento'],
    errors: ['Arquear la zona lumbar al subir los brazos', 'Hacerlo en dos tiempos separados', 'Rodillas hacia adentro'],
    figure: null,
  },
  {
    id: 'glutera', name: 'Glutera', group: 'Piernas',
    cues: ['Apoyá bien el pecho y los antebrazos en la máquina', 'Empujá con el talón hacia atrás y arriba', 'Apretá el glúteo arriba un segundo'],
    errors: ['Arquear la zona lumbar para llegar más alto', 'Hacerlo con impulso', 'Girar la cadera'],
    figure: null,
  },
  {
    id: 'puente-una-pierna', name: 'Elevación de pelvis a una pierna', group: 'Piernas',
    cues: ['Boca arriba, un pie apoyado y la otra pierna arriba', 'Subí la pelvis empujando con el talón', 'Apretá el glúteo arriba y bajá lento'],
    errors: ['Empujar con la punta del pie', 'Que la cadera se incline hacia un costado', 'Arquear la zona lumbar en vez de usar el glúteo'],
    figure: null,
  },
  {
    id: 'press-mancuernas', name: 'Press plano con mancuernas', group: 'Pecho',
    cues: ['Omóplatos juntos y apoyados en el banco', 'Bajá las mancuernas a los costados del pecho', 'Empujá hacia arriba juntándolas sin chocarlas'],
    errors: ['Abrir los codos a 90°', 'Despegar la espalda del banco', 'Bajar muy poco'],
    figure: null,
  },
  {
    id: 'remo-trx', name: 'Tirón en TRX', group: 'Espalda',
    cues: ['Cuerpo recto como una tabla, talones apoyados', 'Tirá llevando los codos atrás y juntando los omóplatos', 'Bajá lento hasta estirar los brazos'],
    errors: ['Dejar caer la cadera', 'Tirar solo con los brazos', 'Encoger los hombros'],
    figure: null,
  },
  {
    id: 'remo-polea-una-mano', name: 'Remo en polea a una mano', group: 'Espalda',
    cues: ['Torso quieto y de frente a la polea', 'Llevá el codo hacia atrás pegado al cuerpo', 'Estirá el brazo sin girar el torso'],
    errors: ['Girar el torso para tirar más', 'Encoger el hombro', 'Hacerlo con impulso'],
    figure: null,
  },
  {
    id: 'triceps-mancuerna-dos-manos', name: 'Tríceps con mancuerna a dos manos', group: 'Brazos',
    cues: ['Sostené una mancuerna con las dos manos arriba de la cabeza', 'Bajala detrás de la cabeza moviendo solo los codos', 'Codos apuntando hacia adelante'],
    errors: ['Abrir los codos hacia los costados', 'Arquear la zona lumbar', 'Mover los hombros en vez de los codos'],
    figure: null,
  },
  {
    id: 'crunch-banco', name: 'Abdominales en banco', group: 'Core',
    cues: ['Pies trabados en el banco', 'Subí enrollando la espalda, del pecho hacia abajo', 'Bajá controlando'],
    errors: ['Tirar del cuello con las manos', 'Subir con impulso', 'Dejarte caer al bajar'],
    figure: null,
  },
  {
    id: 'crunch-disco', name: 'Abdominales con disco', group: 'Core',
    cues: ['Sostené el disco contra el pecho', 'Subí enrollando la espalda', 'Bajá lento'],
    errors: ['Tirar con los brazos', 'Despegar la zona lumbar de golpe', 'Subir con impulso'],
    figure: null,
  },
  {
    id: 'oblicuos-disco', name: 'Oblicuos con disco', group: 'Core',
    cues: ['En el piso, con el torso un poco inclinado hacia atrás', 'Girá el torso llevando el disco de un lado al otro', 'El movimiento sale de la cintura, no de los brazos'],
    errors: ['Mover solo los brazos', 'Redondear la espalda', 'Hacerlo muy rápido'],
    figure: null,
  },
  // Plan de fuerza de Euge (2026-12-27): 4 días, prioridad piernas y glúteos.
  {
    id: 'sentadilla-hack', name: 'Sentadilla hack', group: 'Piernas',
    cues: ['Espalda y cadera apoyadas en el respaldo', 'Bajá hasta que la cadera quede por debajo de las rodillas', 'Empujá con todo el pie, rodillas en la línea de los pies'],
    errors: ['Despegar la cadera del respaldo al bajar', 'Rodillas que se cierran hacia adentro', 'Bajar solo hasta la mitad'],
    figure: null,
  },
  {
    id: 'prensa-una-pierna', name: 'Prensa a una pierna', group: 'Piernas',
    cues: ['Pie alto en la plataforma, en el centro', 'Bajá hasta que la rodilla se acerque al pecho', 'Empujá con el talón, cadera pegada al respaldo'],
    errors: ['Despegar la cola del respaldo al bajar', 'Rodilla que se cierra hacia adentro', 'Empujar con la punta del pie'],
    figure: null,
  },
  {
    id: 'zancada-atras', name: 'Zancada hacia atrás', group: 'Piernas',
    cues: ['Paso largo hacia atrás, torso firme', 'Bajá hasta que la rodilla de atrás casi toque el piso', 'Subí empujando con el talón de la pierna de adelante'],
    errors: ['Paso corto: la rodilla de adelante pasa mucho la punta del pie', 'Rodilla de adelante que se cae hacia adentro', 'Empujar con la pierna de atrás'],
    figure: null,
  },
  {
    id: 'curl-femoral-sentado', name: 'Curl femoral sentado', group: 'Piernas',
    cues: ['Rodilla alineada con el eje de la máquina', 'Torso inclinado hacia adelante para estirar más', 'Flexioná hasta el final y volvé lento'],
    errors: ['Echarte hacia atrás para ayudarte', 'Soltar la carga de golpe al volver', 'Recorrido corto por exceso de peso'],
    figure: null,
  },
  {
    id: 'hiperextension', name: 'Hiperextensión a 45° para glúteo', group: 'Piernas',
    cues: ['Pies girados hacia afuera, borde del apoyo debajo de la cadera', 'Espalda alta un poco redondeada durante todo el movimiento', 'Subí apretando la cola hasta alinear el cuerpo'],
    errors: ['Arquear la zona lumbar arriba', 'Subir con la espalda en vez de con la cadera', 'Bajar de golpe'],
    figure: null,
  },
  {
    id: 'press-pecho-maquina', name: 'Press de pecho en máquina', group: 'Pecho',
    cues: ['Omóplatos juntos y apoyados en el respaldo', 'Agarres a la altura del medio del pecho', 'Bajá hasta sentir el estiramiento en el pecho'],
    errors: ['Hombros que se van hacia adelante', 'Despegar la espalda del respaldo', 'Trabar los codos de golpe'],
    figure: null,
  },
  {
    id: 'press-hombros-maquina', name: 'Press de hombros en máquina', group: 'Hombros',
    cues: ['Espalda apoyada, abdomen firme', 'Agarres a la altura de los hombros al empezar', 'Empujá hacia arriba sin trabar los codos'],
    errors: ['Arquear la zona lumbar', 'Encoger los hombros hacia las orejas', 'Bajar solo un poco'],
    figure: null,
  },
  {
    id: 'pec-deck-invertido', name: 'Pec deck invertido', group: 'Hombros',
    cues: ['De frente al respaldo, pecho apoyado', 'Brazos casi rectos, abrí hasta la línea de los hombros', 'Volvé lento, sin que se choquen los pesos'],
    errors: ['Juntar los omóplatos en vez de mover los brazos', 'Doblar los codos para tirar más', 'Hacerlo con impulso'],
    figure: null,
  },
  {
    id: 'curl-polea', name: 'Curl de bíceps en polea', group: 'Brazos',
    cues: ['Codos quietos al costado del cuerpo', 'Subí hasta el final sin mover los hombros', 'Bajá lento hasta estirar del todo'],
    errors: ['Mover los codos hacia adelante', 'Balancear el torso', 'Cortar el recorrido abajo'],
    figure: null,
  },
  {
    id: 'crunch-polea', name: 'Crunch en polea, de rodillas', group: 'Core',
    cues: ['Soga a los costados de la cabeza', 'Enrollá la columna llevando las costillas hacia la pelvis', 'La cadera queda quieta'],
    errors: ['Tirar con los brazos', 'Sentarte sobre los talones en vez de enrollar', 'Subir con impulso'],
    figure: null,
  },
  {
    id: 'lenador-polea', name: 'Leñador en polea', group: 'Core',
    cues: ['Polea alta, de costado, brazos casi rectos', 'Bajá en diagonal cruzando el cuerpo', 'El giro sale del torso, no de los brazos'],
    errors: ['Tirar solo con los brazos', 'Redondear la espalda', 'Hacerlo muy rápido'],
    figure: null,
  },
];

// Geometría de las figuras, copiada del mockup (lienzo de 170 × 190).
// view: encuadre que acerca el dibujo; es el mismo para "así sí" y "así no", así se comparan
// a la misma escala. Mantiene la proporción 170:190 y deja adentro los tres puntos numerados.
// guide: [x1,y1,x2,y2] | null; bench: boolean; disc: [cx,cy,radio,radio del centro];
// body: trazos del cuerpo; head: [cx,cy]; dots: tres puntos numerados [x,y].
const FULL_VIEW = '0 0 170 190';
const FIGURES = {
  sentadilla: {
    view: '34 86 90 100',
    ok: {
      guide: [79, 127, 79, 176], bench: false, disc: [79, 113, 11, 2.5],
      body: ['M66 177H88', 'M72 175L90 146L54 148L81 116', 'M81 116L75 131L79 115'],
      head: [88, 104], dots: [[52, 120], [108, 140], [50, 168]],
    },
    bad: {
      guide: [94, 140, 94, 176], bench: false, disc: [94, 126, 11, 2.5],
      body: ['M72 169L92 177', 'M74 168L101 147L66 154Q64 124 96 130', 'M96 130L90 144L94 128'],
      head: [107, 124], dots: [[52, 124], [52, 164], [86, 100]],
    },
  },
  banca: {
    view: '21 26 143 160',
    ok: {
      guide: null, bench: true, disc: [50, 76, 12, 2.5],
      body: ['M50 123Q71 113 92 124L123 140L119 174', 'M112 177H134', 'M50 123V80'],
      head: [34, 120], dots: [[150, 158], [76, 98], [76, 68]],
    },
    bad: {
      guide: [37, 94, 37, 110], bench: true, disc: [37, 80, 12, 2.5],
      body: ['M50 123L90 109L120 129L128 162L140 177', 'M50 123L38 84'],
      head: [34, 120], dots: [[104, 92], [64, 72], [152, 156]],
    },
  },
  'remo-barra': {
    view: '18 40 131 146',
    ok: {
      guide: null, bench: false, disc: [83, 109, 11, 2.5],
      body: ['M70 177H90', 'M74 175L80 142L64 110L100 89', 'M100 89L80 86L83 108'],
      head: [111, 83], dots: [[48, 96], [70, 66], [108, 126]],
    },
    bad: {
      guide: null, bench: false, disc: [96, 120, 11, 2.5],
      body: ['M70 177H90', 'M74 175L76 141L68 106Q62 78 90 75', 'M90 75L96 118'],
      head: [100, 64], dots: [[46, 84], [116, 92], [122, 52]],
    },
  },
  militar: {
    ok: {
      guide: null, bench: false, disc: [77, 17, 12, 2.5],
      body: ['M70 177H90', 'M76 175L77 141V63', 'M77 63V21'],
      head: [85, 51], dots: [[106, 20], [54, 86], [110, 54]],
    },
    bad: {
      guide: [91, 44, 91, 176], bench: false, disc: [91, 29, 12, 2.5],
      body: ['M66 177H86', 'M72 175L82 143L80 107Q86 88 66 68', 'M66 68L89 33'],
      head: [70, 55], dots: [[54, 96], [120, 36], [108, 146]],
    },
  },
  'peso-muerto': {
    view: '33 58 114 127',
    ok: {
      guide: null, bench: false, disc: [86, 161, 16, 3],
      body: ['M72 177H92', 'M76 175L90 144L55 136L92 116', 'M92 116L86 159'],
      head: [103, 109], dots: [[64, 104], [120, 158], [116, 130]],
    },
    bad: {
      guide: null, bench: false, disc: [100, 161, 16, 3],
      body: ['M72 177H92', 'M76 175L80 141L62 110Q76 90 96 115', 'M96 115L100 159'],
      head: [108, 111], dots: [[72, 80], [134, 154], [46, 134]],
    },
  },
  'curl-barra': {
    view: '16 38 132 147',
    ok: {
      guide: null, bench: false, disc: [89, 66, 9, 2],
      body: ['M67 177H87', 'M73 175V63', 'M73 63L74 85L88 68'],
      head: [75, 50], dots: [[97, 93], [50, 86], [114, 60]],
    },
    bad: {
      guide: null, bench: false, disc: [87, 57, 9, 2],
      body: ['M66 177H86', 'M72 175L74 141L80 106Q85 86 66 66', 'M66 66L82 81L86 59'],
      head: [66, 53], dots: [[54, 92], [105, 88], [103, 114]],
    },
  },
};

export function hasFigure(key) {
  return Object.prototype.hasOwnProperty.call(FIGURES, key);
}

function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Devuelve el SVG como texto, o '' si no hay figura para esa clave.
export function figureSVG(key, kind, label) {
  if (!hasFigure(key)) return '';
  const f = FIGURES[key][kind === 'bad' ? 'bad' : 'ok'];
  const mark = kind === 'bad' ? 'var(--bad)' : 'var(--ok)';
  const out = [];

  out.push('<line x1="12" y1="178" x2="158" y2="178" stroke="var(--line)" stroke-width="2" stroke-linecap="round"/>');
  if (f.guide) {
    const [x1, y1, x2, y2] = f.guide;
    out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${mark}" stroke-width="1.5" stroke-dasharray="3 4"/>`);
  }
  if (f.bench) {
    out.push('<rect x="22" y="129" width="92" height="7" rx="3" fill="var(--line-strong)"/>');
    out.push('<path d="M38 136V178M98 136V178" fill="none" stroke="var(--line-strong)" stroke-width="3"/>');
  }
  const [dx, dy, dr, hub] = f.disc;
  out.push(`<circle cx="${dx}" cy="${dy}" r="${dr}" fill="none" stroke="var(--steel)" stroke-width="3"/>`);
  out.push(`<circle cx="${dx}" cy="${dy}" r="${hub}" fill="var(--steel)"/>`);
  out.push('<g fill="none" stroke="var(--text)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">'
    + f.body.map((d) => `<path d="${d}"/>`).join('') + '</g>');
  out.push(`<circle cx="${f.head[0]}" cy="${f.head[1]}" r="8" fill="var(--text)"/>`);
  out.push(`<g fill="${mark}">` + f.dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8"/>`).join('') + '</g>');
  out.push('<g fill="var(--bg)" font-size="10" font-weight="700" text-anchor="middle" font-family="Inter, sans-serif">'
    + f.dots.map(([x, y], i) => `<text x="${x}" y="${y + 3.5}">${i + 1}</text>`).join('') + '</g>');

  const view = FIGURES[key].view || FULL_VIEW;
  return `<svg viewBox="${view}" role="img" aria-label="${esc(label)}" style="display:block;width:100%;height:auto">${out.join('')}</svg>`;
}

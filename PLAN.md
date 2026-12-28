# Mi Gym — plan de construcción (v1)

"Mi Gym" es un nombre provisorio; se cambia en `manifest.webmanifest` e `index.html`.

## 1. Qué se construye

Una app web instalable en el teléfono (PWA) para registrar entrenamientos de gimnasio.
Un solo usuario, sin cuentas ni servidor: los datos viven en el teléfono y la app funciona sin conexión.

Requisitos del dueño:

1. Cargar los ejercicios de cada día de entrenamiento.
2. Ver en imágenes cómo se hace bien cada ejercicio y cómo no.
3. Registrar cada serie por separado. Cada serie tiene su propio peso y sus propias repeticiones
   (ejemplo real: 8, 6 y 5 repeticiones con el mismo peso, o con pesos distintos), y la cantidad de
   series puede cambiar de una semana a otra.
4. Al volver al mismo ejercicio la semana siguiente, ver lo que hizo la vez anterior serie por serie
   y saber si esta vez hizo más o menos series, repeticiones o peso.
5. Ver el historial de todas las sesiones anteriores de un ejercicio.
6. Instalarla en el teléfono como una app.

## 2. Decisiones técnicas

- HTML, CSS y JavaScript sin framework ni paso de compilación. Módulos ES nativos.
  Se publica copiando la carpeta a cualquier hosting estático con HTTPS.
- Todas las rutas son relativas (`./`), para que funcione también bajo una subcarpeta.
- Datos en IndexedDB (con localStorage como respaldo). Copia de seguridad por exportar/importar JSON.
- Interfaz en español rioplatense (voseo). Identificadores de código en inglés, comentarios en español.
- Tema oscuro único, el mismo lenguaje visual del mockup (`design/mockup.dc.html`).
- La rutina es semanal por día de la semana: cada día (lunes a domingo) tiene su lista de ejercicios
  y se repite todas las semanas.
- "La vez anterior" de un ejercicio es su última sesión con al menos una serie hecha antes de la
  fecha que se está mirando. Normalmente es la semana pasada, pero puede ser otro día.
- Solo cuentan las series marcadas como hechas. Las series sin marcar son un borrador.

## 3. Archivos y dueños

| Archivo | Dueño | Estado |
|---|---|---|
| `js/stats.js` | Agente Datos | Hecho. Se corrige solo si un test encuentra un error |
| `js/state.js`, `js/store.js`, `tests/*.test.mjs` | Agente Datos | Por hacer |
| `js/library.js` | Agente Biblioteca | Por hacer |
| `js/routine.js` | Coordinador | La rutina del usuario, día por día. Se agregó después de la v1 (ver sección 4) |
| `index.html`, `css/app.css`, `js/app.js` | Agente Interfaz | Por hacer |
| `manifest.webmanifest`, `sw.js`, `serve.mjs`, `package.json`, `icons/*`, `fonts/*` | Agente PWA | Por hacer |
| `design/mockup.dc.html` | Nadie | Referencia visual, no se edita ni se publica |

Cada agente escribe solo sus archivos. Nadie usa git (el proyecto no es un repositorio).

## 4. Modelo de datos

```js
state = {
  v: 1,
  exercises: {
    [id]: {
      id, name, group,          // group: uno de GROUPS
      cues: string[],           // claves de la técnica ("así sí")
      errors: string[],         // errores a evitar ("así no")
      figure: string | null,    // clave de una figura incluida en library.js
      photoOk: string | null,   // id de foto propia en el almacén de fotos
      photoBad: string | null,
      rest: number,             // segundos de descanso; 0 = sin temporizador. Por defecto 90
      step: number,             // kg que suma o resta cada toque. Por defecto 2.5
      custom: boolean           // true si lo creó el usuario
    }
  },
  plan: { 1: [ids], 2: [ids], 3: [ids], 4: [ids], 5: [ids], 6: [ids], 7: [ids] },  // 1 = lunes … 7 = domingo
  days: {                       // solo los días de la semana que tienen rutina cargada
    [1..7]: {
      name: string,             // "Push A + piernas pesadas"
      rev: number,              // revisión de routine.js que se aplicó a ese día
      targets: { [exerciseId]: { sets, min, max, zone: string, superset: string | null } }
    }
  },
  log: { 'AAAA-MM-DD': { [exerciseId]: [ { kg: number, reps: number, done: boolean } ] } },
  demo: boolean                 // true mientras se muestran datos de ejemplo
}
```

### Rutina (`js/routine.js`)

`ROUTINE = { [1..7]: { rev, name, items: [{ id, sets, reps: [min, max] | número, zone, superset }] } }`.
Al abrir la app y cada vez que se reemplaza el estado (ejemplo, borrar todo, importar), `applyRoutine`
carga los días cuyo `rev` no coincide con el guardado: pisa el plan, el nombre y los objetivos de
ese día y deja los demás como están. Lo que el usuario edite después dentro de la app se respeta
hasta que cambie el `rev` de ese día. El objetivo es por día de la semana y ejercicio, porque el
mismo ejercicio puede tener otro rango de repeticiones otro día. `superset` es la letra del grupo:
los ejercicios con la misma letra se muestran como A1, A2; el resto se numera 1, 2, 3.
Los objetivos todavía no se editan desde la app.

## 5. Contrato entre módulos

Los nombres y las firmas de esta sección son obligatorios: los agentes trabajan en paralelo y cada
uno programa contra este contrato.

### `js/stats.js` (ya existe, leerlo)

Fechas: `toISO, fromISO, isISO, addDays, weekday, mondayOf, daysBetween, dayName, dayShort, dayLetter,
fmtDate, fmtDateLong, fmtDateTiny, fmtGap`.
Números: `fmtNum, fmtInt, parseNum, fmtDiff, plural`.
Sesiones: `doneSets, e1rm, sessionStats, compareStats, setDiff, history, previousSession, draftFrom,
fmtSets, niceScale`.

### `js/state.js` (lógica pura sobre `state`; sin DOM, sin almacenamiento, sin importar `library.js`)

Todas las funciones que modifican lo hacen sobre el mismo objeto `state`. Guardar es tarea de quien llama.

| Función | Qué hace |
|---|---|
| `freshState(baseExercises)` | Estado inicial: copia cada ejercicio base agregando `photoOk: null, photoBad: null, rest: 90, step: 2.5, custom: false`; plan vacío; log vacío; `notes: {}`; `demo: false` |
| `migrate(state, baseExercises)` | Completa lo que falte (ejercicios base nuevos, campos, días del plan) y descarta objetivos mal formados. El nombre, el grupo y la figura de los ejercicios base siguen a la biblioteca. Idempotente. Devuelve `state` |
| `demoState(todayIso, baseExercises)` | Estado con `demo: true`: plan lunes/miércoles/viernes y 8 semanas de historial hacia atrás desde el lunes de la semana de `todayIso`, sin registros en esa semana. Debe incluir series con repeticiones distintas, algunas con pesos distintos y semanas con más o menos series. Determinístico (sin azar) |
| `dayExercises(state, date)` | Ids del plan de ese día de la semana, más los ejercicios con registro en esa fecha que no estén en el plan |
| `getSets(state, date, exId)` | Series guardadas de ese día; si no hay, un borrador con `draftFrom(previousSession(...))`. Si el ejercicio nunca se hizo y ese día tiene objetivo, el borrador trae las series del objetivo con el máximo de repeticiones. No modifica `state` |
| `applyRoutine(state, routine)` | Carga los días de `routine` que no estén aplicados con ese `rev`. Devuelve los días de la semana que cargó |
| `dayTitle(state, weekday)` | Nombre del día en la rutina, o `''` |
| `targetFor(state, date, exId)` | Objetivo del ejercicio para el día de la semana de `date`, o `null` |
| `planLabels(state, weekday)` | `{ [exId]: '1' \| 'A1' … }` según el orden del plan y las superseries |
| `hasStored(state, date, exId)` | `true` si hay series guardadas para esa fecha |
| `ensureSets(state, date, exId)` | Guarda el borrador en `state.log` si hacía falta y devuelve el arreglo guardado |
| `setField(state, date, exId, i, field, value)` | `field` es `'kg'` o `'reps'`. kg: mínimo 0, dos decimales. reps: entero, mínimo 1 |
| `stepField(state, date, exId, i, field, dir)` | `dir` es `1` o `-1`. kg cambia de a `exercise.step`; reps de a 1. Mismos mínimos |
| `toggleDone(state, date, exId, i)` | Marca o desmarca la serie. Devuelve el valor nuevo de `done` |
| `addSet(state, date, exId, from)` | Agrega una serie sin marcar. Copia `from` (`{kg, reps}`) si viene; si no, la última serie |
| `removeLastSet(state, date, exId)` | Quita la última serie. Siempre queda al menos una |
| `togglePlan(state, weekday, exId)` | Agrega o quita el ejercicio del día. Devuelve `true` si quedó agregado |
| `movePlan(state, weekday, exId, dir)` | Sube (`-1`) o baja (`1`) el ejercicio en la lista del día |
| `addExercise(state, { name, group })` | Crea un ejercicio propio (`custom: true`, sin claves ni figura). Devuelve el id nuevo |
| `updateExercise(state, exId, patch)` | Cambia `name, group, cues, errors, rest, step, photoOk, photoBad` |
| `deleteExercise(state, exId)` | Solo ejercicios propios: lo quita de `exercises` y de `plan`, borra sus comentarios y conserva el `log`. Devuelve los ids de fotos a borrar |
| `getNote(state, date, exId)` | Comentario `{text, next, doneOn}` de ese día y ejercicio, o `null` |
| `setNote(state, date, exId, patch)` | `patch`: `text` y/o `next`. Crea (next `true`, doneOn `null`) o edita; con texto vacío borra y devuelve `null`. No toca `doneOn` |
| `pendingNote(state, exId, date)` | Comentario con `next` más reciente anterior a `date`: `{date, text, next, doneOn, doneHere}` o `null` (cumplido: solo se ve el día en que se cumplió) |
| `setNoteDone(state, noteDate, exId, doneOn)` | Marca (fecha ISO) o desmarca (`null`) el comentario como cumplido. `null` si no existe |
| `notesOf(state, exId)` | `[{date, text, next, doneOn}]` del más nuevo al más viejo |
| `NOTE_CHIPS` | Atajos de texto para comentarios: `{id, label}` |
| `exportData(state)` | Texto JSON de la copia de seguridad |
| `importData(text, baseExercises)` | Devuelve un `state` válido y migrado, o lanza `Error` con un mensaje en español para mostrar |

Estado nuevo: `state.notes = { [fechaISO]: { [exId]: { text, next, doneOn } } }`. `next: true` = "para la próxima vez"; `doneOn` = fecha en que se tocó "Lo hice".

`setField`, `stepField`, `toggleDone`, `addSet` y `removeLastSet` llaman a `ensureSets` por dentro.

### `js/store.js` (almacenamiento en el navegador)

| Función | Qué hace |
|---|---|
| `loadState()` | Promesa con el `state` guardado o `null` |
| `saveState(state)` | Guarda con una espera de 200 ms para agrupar cambios |
| `flush()` | Promesa: guarda ya lo pendiente (usar al ocultarse la página) |
| `setSaveErrorHandler(fn)` | `fn` se llama si no se pudo guardar |
| `photosAvailable()` | `false` si IndexedDB no funciona |
| `putPhoto(blob)` | Promesa con el id de la foto guardada |
| `getPhoto(id)` | Promesa con el `Blob` o `undefined` |
| `deletePhoto(id)`, `clearPhotos()` | Promesas |
| `requestPersistence()` | Pide `navigator.storage.persist()`; promesa con `true` o `false` |

Base de datos IndexedDB `mi-gym`, versión 1, almacenes `kv` (clave `state`) y `photos`.
Si IndexedDB falla, el estado va a `localStorage` con la clave `mi-gym-state`.

### `js/library.js` (contenido)

```js
export const GROUPS = ['Piernas', 'Pecho', 'Espalda', 'Hombros', 'Brazos', 'Core'];
export const BASE_EXERCISES = [{ id, name, group, cues: [3 textos], errors: [3 textos], figure: clave | null }];
export function hasFigure(key) {}                 // boolean
export function figureSVG(key, kind, label) {}    // kind: 'ok' | 'bad'. Devuelve el SVG como texto, o '' si no hay figura
```

Ejercicios base (ids fijos; `state.js` usa algunos en los datos de ejemplo):

| Grupo | id → nombre |
|---|---|
| Piernas | `sentadilla` Sentadilla con barra · `prensa` Prensa de piernas · `zancadas` Zancadas · `peso-muerto-rumano` Peso muerto rumano · `extension-cuadriceps` Extensión de cuádriceps · `curl-femoral` Curl femoral · `hip-thrust` Hip thrust · `gemelos` Elevación de gemelos · `sentadilla-bulgara` Sentadilla búlgara |
| Pecho | `banca` Press de banca · `press-inclinado` Press inclinado con mancuernas · `aperturas` Aperturas con mancuernas · `fondos` Fondos en paralelas · `flexiones` Flexiones de brazos |
| Espalda | `peso-muerto` Peso muerto · `remo-barra` Remo con barra · `dominadas` Dominadas · `jalon` Jalón al pecho · `remo-mancuerna` Remo con mancuerna · `remo-polea` Remo en polea baja |
| Hombros | `militar` Press militar · `elevaciones-laterales` Elevaciones laterales · `pajaros` Pájaros · `face-pull` Face pull |
| Brazos | `curl-barra` Curl de bíceps con barra · `curl-martillo` Curl martillo · `curl-mancuernas` Curl con mancuernas · `triceps-polea` Extensión de tríceps en polea · `press-frances` Press francés · `fondos-banco` Fondos en banco |
| Core | `plancha` Plancha · `elevacion-piernas` Elevación de piernas · `crunch` Crunch abdominal · `rueda-abdominal` Rueda abdominal |

Cada ejercicio trae 3 claves y 3 errores, cortos (hasta unas 8 palabras), correctos y sin mitos
(por ejemplo, no decir que las rodillas no pueden pasar la punta de los pies).

Figuras incluidas (dibujo "así sí" y "así no"): `sentadilla`, `banca`, `remo-barra`, `militar`,
`peso-muerto`, `curl-barra`. La geometría ya está dibujada en `design/mockup.dc.html`: son los 12
`<svg viewBox="0 0 170 190">`; los seis primeros son "así sí" y los seis siguientes "así no", en el
orden sentadilla, banca, remo, militar, peso muerto, curl. Copiar esas coordenadas tal cual.
Los puntos numerados 1, 2, 3 de cada figura corresponden, en ese orden, a las 3 claves ("así sí") o
a los 3 errores ("así no") de ese ejercicio: usar para esos seis ejercicios los textos del mockup
(arreglos `si` y `no` del script).

El SVG que devuelve `figureSVG` es autónomo: `role="img"`, `aria-label` con `label`, `viewBox="0 0 170 190"`,
y colores tomados de las variables CSS de la sección 7 (`var(--text)` para el cuerpo, `var(--steel)`
para barra y discos, `var(--line)` para el piso, `var(--ok)` o `var(--bad)` para guías y puntos,
`var(--bg)` para el número dentro del punto). Sin `id` repetibles ni estilos globales.

## 6. Pantallas y comportamiento (`index.html`, `css/app.css`, `js/app.js`)

`js/app.js` importa `./stats.js`, `./state.js`, `./store.js` y `./library.js`, carga el estado
(`loadState` → `migrate`, o `freshState` si no hay nada), dibuja la pantalla según el hash y guarda con
`saveState` después de cada cambio. Registra `./sw.js` si la página se sirve por http o https.
Todo texto que escribe el usuario se escapa antes de insertarlo como HTML.

Rutas (hash): `#hoy` (por defecto), `#progreso`, `#biblioteca`, `#ajustes` y
`#ej/<id>/<pestaña>/<fecha>` con pestaña `registrar`, `tecnica` o `historial`; la fecha es opcional y
por defecto es el día seleccionado en Hoy.

Barra inferior con cuatro secciones: Hoy, Progreso, Biblioteca, Ajustes. No se muestra dentro de un ejercicio.

### Hoy

- Encabezado: fecha larga ("Hoy · 30 de noviembre" si es hoy) y el nombre del día en grande.
- Tira de la semana (lunes a domingo) con flechas para ir a la semana anterior y a la siguiente, y un
  botón para volver a hoy cuando se está en otro día. Cada día muestra un punto si tiene ejercicios
  planificados y otro color si ya tiene series hechas.
- Lista de ejercicios del día (`dayExercises`). Cada tarjeta lleva al ejercicio en la pestaña Registrar
  y muestra: nombre, grupo, "Última vez" con la fecha corta y las series de la vez anterior
  (`fmtSets`), y lo hecho ese día con el avance (por ejemplo `2/3`).
- Botón "Editar" que muestra en cada tarjeta subir, bajar y quitar del día.
- Botón "Agregar ejercicio": abre la Biblioteca en modo agregar para ese día de la semana.
- Si el plan y el registro están vacíos: bienvenida corta con "Agregar ejercicio" y
  "Probar con datos de ejemplo".
- Si `state.demo` es `true`: aviso "Estás viendo datos de ejemplo" con "Empezar con mis datos"
  (pide confirmación y deja el estado inicial).

### Ejercicio › Registrar (lo más importante)

- Tarjeta de comparación con la vez anterior: "Última vez · lun 23 nov · una semana antes" y una
  tabla con columnas Series, Reps, Peso máx. y Volumen, y filas "Antes", "Hoy" y "Diferencia".
  "Hoy" cuenta solo las series hechas. La diferencia de Peso máx. aparece en cuanto hay una serie
  hecha; las de Series, Reps y Volumen aparecen cuando no queda ninguna serie sin marcar (para no
  mostrar un "menos" engañoso a mitad del entrenamiento). Verde si sube, coral si baja.
  Si no hay vez anterior: "Primera vez que registrás este ejercicio. Lo de hoy va a ser tu
  referencia la próxima vez."
- Una fila por serie con: "Serie N", lo que se hizo en esa misma serie la vez anterior
  ("antes 60 kg × 8"), la diferencia de peso y la de repeticiones por separado ("+2,5 kg", "−1 rep",
  "igual", o "serie nueva" si antes no existía), peso con botones − y + y campo para escribir
  (`inputmode="decimal"`, acepta coma), repeticiones igual (`inputmode="numeric"`), y un botón grande
  para marcarla como hecha.
- Si la vez anterior hubo más series que las cargadas ahora, debajo aparecen esas series en gris:
  "La vez anterior hiciste una serie 4: 55 kg × 5" con un botón "Agregar".
- Botones "Agregar serie" y "Quitar última".
- Al abrir un ejercicio sin registro ese día se muestra el borrador (`getSets`); recién se guarda
  cuando el usuario toca algo.
- Descanso: control para cambiar los segundos del ejercicio de a 15 (0 lo apaga). Al marcar una serie
  como hecha, si quedan series sin marcar y el descanso es mayor que 0, aparece abajo una barra con la
  cuenta regresiva, "+15 s" y "Saltar". La cuenta se calcula contra la hora de fin, así no se atrasa
  si el teléfono se bloquea. Al terminar vibra si el teléfono lo permite.

### Ejercicio › Técnica

- Dos tarjetas lado a lado, "Así sí" (borde `--ok`) y "Así no" (borde `--bad`). En cada una se muestra,
  en este orden de prioridad: la foto propia, la figura incluida (`figureSVG`), o un espacio vacío que
  invita a agregar una foto.
- Debajo de cada tarjeta: "Agregar foto" o "Cambiar foto" (`<input type="file" accept="image/*">`) y
  "Quitar foto". La imagen se achica a 1280 px de lado mayor y se guarda como JPEG con `putPhoto`.
  Si `photosAvailable()` es `false`, se explica que las fotos no están disponibles.
- Listas numeradas "Claves de la técnica" y "Errores a evitar", con "Editar" para cambiarlas
  (un texto por línea).
- En ejercicios propios: "Eliminar ejercicio" con confirmación en la misma pantalla.

### Ejercicio › Historial

- Selector de qué medir: Peso máx., Volumen, Repeticiones, Series, 1RM est.
- Número grande con el valor de la sesión seleccionada (por defecto la última) y el cambio entre la
  primera y la última sesión mostradas.
- Gráfico de línea con puntos de las últimas 12 sesiones (`niceScale` para el eje). Tocar una columna
  selecciona esa sesión. Un punto por sesión, grilla tenue, sin número sobre cada punto.
- Lista de sesiones de la más nueva a la más vieja. Cada una muestra la fecha, un enlace "Editar"
  (va a Registrar en esa fecha) y sus series como fichas de ancho fijo en orden ("60 kg" arriba,
  "× 8" abajo), de modo que la serie 1 de una semana queda alineada con la serie 1 de la anterior.
  Debajo, la diferencia contra la sesión anterior: "+1 serie · −2 reps · +2,5 kg máx. · +120 kg vol.",
  cada parte en verde o coral; "Igual que la sesión anterior" o "Primera sesión registrada" cuando corresponde.
- Sin sesiones: texto que explica que el historial aparece al marcar la primera serie.

### Progreso

Lista de ejercicios con al menos una sesión, ordenados por la última fecha. Cada fila lleva al
Historial y muestra nombre, fecha y series de la última sesión, una línea mínima con el peso máximo
de las últimas 8 sesiones y el cambio entre la primera y la última.

### Biblioteca

- Buscador por nombre (filtra mientras se escribe, sin perder el foco), filtros por grupo, lista.
- Cada fila abre el ejercicio en Técnica. En modo agregar, cada fila tiene además "Agregar" o
  "Agregado" (alterna) y arriba hay un botón "Listo" que vuelve a Hoy.
- "Nuevo ejercicio": nombre y grupo. En modo agregar, el ejercicio creado se suma al día.

### Ajustes

- Instalar: botón si el navegador ofrece instalación (`beforeinstallprompt`); en iPhone, la
  instrucción "Compartir → Agregar a inicio"; si ya está instalada, lo dice.
- Copia de seguridad: "Exportar" (archivo `mi-gym-AAAA-MM-DD.json`; usar `navigator.share` con
  archivo si existe, si no un enlace de descarga) e "Importar" (reemplaza los datos, con confirmación).
  Las fotos no van en la copia y se avisa.
- Datos de ejemplo: cargar o borrar. Borrar todo, con confirmación.
- Las confirmaciones se resuelven en la misma pantalla; no se usa `confirm()` ni `alert()`.

### Piso para que se sienta una app en el teléfono

- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">`. No se bloquea el zoom.
- Contenedor de la app con `height: 100dvh`; encabezado y barra inferior respetan `env(safe-area-inset-*)`.
- `html { -webkit-tap-highlight-color: transparent; -webkit-text-size-adjust: 100%; overscroll-behavior: none }`;
  las zonas con scroll usan `overscroll-behavior: contain`.
- Campos de texto con 16 px o más. Botones y enlaces con `touch-action: manipulation` y
  `user-select: none`; el texto de contenido sigue siendo seleccionable.
- Todo `:hover` dentro de `@media (hover: hover) and (pointer: fine)`; respuesta al toque con `:active`.
- Zonas táctiles de 44 px o más. Foco visible con teclado. Se respeta `prefers-reduced-motion`.
- Botones reales (`<button>`), enlaces reales (`<a href>`), `aria-label` en los botones de solo ícono,
  `aria-pressed` en los que alternan.
- En escritorio la app se muestra como una columna centrada de hasta 480 px.

## 7. Diseño

Variables CSS (en `:root` de `css/app.css`):

```css
--bg: #12151C;  --surface: #1B2029;  --raised: #252B37;
--line: #323A49;  --line-strong: #4A5468;
--text: #F2EFE8;  --muted: #A3ABBA;
--accent: #FFC53D;  --ink: #12151C;      /* --ink: texto sobre --accent */
--ok: #3FD9B5;  --bad: #FF7A66;  --steel: #7C8798;
```

Tipografías, servidas desde el proyecto para que funcionen sin conexión:

- Títulos y números: `'Barlow Condensed'` 600 y 700, con respaldo `'Arial Narrow', sans-serif`.
  Archivos `fonts/barlow-condensed-600.woff2` y `fonts/barlow-condensed-700.woff2`.
- Texto: `Inter` variable 400 a 700, con respaldo `'Segoe UI', system-ui, sans-serif`.
  Archivo `fonts/inter-latin.woff2`.
- Los `@font-face` van en `css/app.css` con `font-display: swap`.

Tamaños, espaciados, radios e íconos: tomar los del mockup (`design/mockup.dc.html`), que tiene los
estilos escritos en línea. Números con `font-variant-numeric: tabular-nums`. Sin emojis; íconos SVG de trazo.

## 8. PWA (`manifest.webmanifest`, `sw.js`, `icons/`, `fonts/`, `serve.mjs`, `package.json`)

- `manifest.webmanifest`: `name` y `short_name` "Mi Gym", `lang` "es", `start_url` "./", `scope` "./",
  `display` "standalone", `background_color` y `theme_color` `#12151C`, íconos de 192 y 512 px con
  entradas `any` y `maskable`.
- Íconos PNG opacos, fondo `#12151C` a sangre y una mancuerna `#FFC53D` centrada que ocupe cerca del
  60 % del ancho (dentro de la zona segura de los íconos maskable):
  `icons/icon-180.png` (apple-touch-icon), `icons/icon-192.png`, `icons/icon-512.png`, y `icons/favicon.svg`.
- `sw.js`: en `install` guarda en caché la app completa (`./`, `index.html`, `css/app.css`, los cuatro
  módulos de `js/`, el manifest, los íconos y las tres tipografías). Para pedidos GET del mismo origen:
  primero la red con 3 segundos de espera, y si falla o tarda, la caché; lo que llega bien de la red
  actualiza la caché. Nombre de caché con versión; al activar borra las cachés viejas y toma control.
- `index.html` (lo escribe el Agente Interfaz) enlaza `manifest.webmanifest`, `icons/icon-180.png`
  como `apple-touch-icon`, `icons/favicon.svg`, `css/app.css`, `<script type="module" src="js/app.js">`,
  `theme-color` `#12151C` y `apple-mobile-web-app-capable`.
- `serve.mjs`: servidor estático local sin dependencias en el puerto 5173, con los tipos MIME
  correctos (`.js` y `.mjs` como `text/javascript`, `.webmanifest` como `application/manifest+json`,
  `.woff2`, `.svg`, `.png`, `.css`, `.html`, `.json`).
- `package.json`: `"type": "module"`, `"private": true`, scripts `start` (`node serve.mjs`) y
  `test` (`node --test`, que encuentra solo los `tests/*.test.mjs`; con `tests/` como argumento falla en Node 24).

## 9. Reparto y modelos

Fase 1, en paralelo:

| Agente | Modelo | Por qué ese modelo |
|---|---|---|
| Interfaz | Opus | Es la parte más grande y la que más criterio pide: pantallas, interacción, diseño y accesibilidad |
| Datos | Sonnet | Lógica bien especificada con tests; necesita precisión, no diseño |
| Biblioteca | Sonnet | Contenido de técnica en español que tiene que ser correcto, más el traslado exacto de las figuras |
| PWA | Haiku | Tareas mecánicas con especificación cerrada: manifest, service worker, íconos, tipografías, servidor local |

Fase 2, cuando termina la fase 1:

| Agente | Modelo | Tarea |
|---|---|---|
| Integración y pruebas | Sonnet | Correr los tests, levantar la app, recorrer las pantallas en un navegador, corregir lo que no encaje entre módulos |

Al final, quien coordina revisa el resultado contra los requisitos de la sección 1.

## 10. Cómo se verifica

- `npm test` pasa.
- `node --check` no da errores en ningún archivo de `js/`, ni en `sw.js` ni en `serve.mjs`.
- Con `npm start`, en `http://localhost:5173`: se puede cargar un día, registrar tres series con
  repeticiones y pesos distintos, y al ir a la semana siguiente el ejercicio muestra esas tres series
  como "antes", con las diferencias por serie y la tabla de totales.
- Con una serie menos que la vez anterior aparece la serie faltante en gris; con una de más, "serie nueva".
- El historial lista las sesiones con sus series alineadas y la diferencia contra la anterior.
- El navegador ofrece instalar la app y, una vez cargada, abre sin conexión.

## 11. Fuera de la v1

- Imágenes de técnica para los ejercicios sin figura incluida: en la v1 se cubren con fotos propias.
- Publicación en un hosting con HTTPS (hace falta para instalarla en el teléfono).
- Sincronización entre dispositivos.

## 12. Animaciones de técnica (v2)

Decidido por el dueño el 2026-12-22, después de aprobar el mockup
https://claude.ai/artifact/MsomshkV7xSdfL2jVKGuYG :

- Cada ejercicio muestra una animación en bucle (GIF) con los músculos que trabajan pintados en rojo,
  y la lista de músculos principal y secundarios, como en el mockup.
- Las animaciones salen de la versión gratis de ExerciseDB (`https://oss.exercisedb.dev/api/v1/exercises`,
  GIF de 180 × 180 px) y se copian dentro del proyecto. La app es de uso personal; el dueño aceptó
  guardarlas en el repositorio aunque sea público.
- "Así sí" y "Así no" quedan como texto (las claves y errores que ya existen). Ninguna biblioteca
  muestra la forma incorrecta.

### 12.1 Archivos nuevos y contrato

| Archivo | Qué es |
|---|---|
| `media/ejercicios/<id>.gif` | Una animación por ejercicio base, con el `id` de `library.js` como nombre |
| `js/media.js` | Datos de cada animación. Lo genera el Agente Animaciones; nadie lo edita a mano |
| `tools/media-map.json` | Qué ejercicio de ExerciseDB corresponde a cada `id`, con el motivo de la elección |
| `tools/fetch-media.mjs` | Baja los GIF y genera `js/media.js` a partir del mapa. Se puede volver a correr |
| `tests/media.test.mjs` | Pruebas del contenido de `js/media.js` |

```js
// js/media.js
export const MEDIA = {
  sentadilla: {
    gif: 'media/ejercicios/sentadilla.gif',
    primary: ['Glúteos'],                       // en español, de ExerciseDB
    secondary: ['Cuádriceps', 'Isquiotibiales', 'Gemelos', 'Core'],
    source: { id: 'qXTaZnJ', name: 'barbell full squat' },
    approx: false,                               // true si no está el ejercicio exacto y se usó el más parecido
  },
};
export function mediaFor(id) {}                 // la entrada, o null (ejercicios propios o sin animación)
export const MEDIA_CREDIT = 'Animaciones: ExerciseDB';
```

`js/app.js` importa `./media.js`. `library.js`, `state.js` y el modelo de datos no cambian.

### 12.2 Cómo se elige cada animación (Agente Animaciones)

- Cubrir los 53 ejercicios de `BASE_EXERCISES`, primero los que están en `routine.js`.
- Buscar por nombre en inglés en la API gratis y **mirar el GIF** antes de elegirlo: mismo
  implemento (barra, mancuerna, polea, máquina), mismo agarre y mismo movimiento.
- Si el ejercicio exacto no existe, usar el más parecido con `approx: true` y anotarlo en el mapa
  (ya se sabe: "Press declinado en máquina" → declinado en máquina Smith). Si no hay nada parecido,
  el ejercicio queda sin animación y se informa.
- Ejercicios con alternativa en el nombre ("Remo con barra o remo en T"): la primera opción.
- Músculos: se traducen con un diccionario fijo dentro de `tools/fetch-media.mjs`
  (`glutes` → Glúteos, `latissimus dorsi` → Dorsales, `rear deltoids` → Hombro posterior, etc.).
  Ningún músculo puede quedar en inglés: si aparece uno fuera del diccionario, el script falla.
- Al terminar, una tabla para el dueño: ejercicio, animación elegida, aproximadas y faltantes.

### 12.3 Pantallas (Agente Interfaz)

- **Ejercicio › Técnica**, como el mockup: animación grande en un recuadro blanco de esquinas
  redondeadas (los GIF tienen fondo blanco), chip "En bucle", botón de pantalla completa (capa que
  ocupa la pantalla, se cierra tocando, con Escape o con el botón Atrás del teléfono), y debajo
  "En rojo, los músculos que trabajan · Animaciones: ExerciseDB". Después "Músculos que trabaja"
  (principal en chip amarillo, secundarios con borde), y las tarjetas "Así sí" y "Así no" con las
  claves y errores de siempre, que se siguen editando como hoy.
- Si `approx` es `true`, una línea chica: "Animación aproximada: no está este ejercicio exacto".
- Ejercicios sin animación (los propios, o un base sin GIF): la pantalla de hoy, con figura o foto.
- En ejercicios con animación, la animación reemplaza las figuras dibujadas y "Agregar foto".
  Las fotos que ya se hayan cargado no se borran.
- Con "reducir movimiento" activado en el teléfono, la animación no arranca sola: un botón
  "Ver animación" la muestra.
- **Hoy** y **Biblioteca**: miniatura de 76 px a la izquierda de cada ejercicio (recuadro blanco),
  con la marca de superserie encima, como el mockup. Las imágenes con `loading="lazy"` y tamaño fijo
  para que la lista no salte al cargar.
- **Ajustes**: la línea de crédito "Animaciones: ExerciseDB".

### 12.4 Sin conexión (Agente PWA)

- Los GIF van en una caché aparte, `mi-gym-media-v1`, que **no** se borra al subir `CACHE_VERSION`:
  así una actualización de la app no vuelve a bajar unos 5 MB.
- Para `media/`: primero la caché, y si no está, la red (y se guarda). En `install` se intenta
  guardar todos los GIF de `MEDIA`, uno por uno y sin que un fallo rompa la instalación.
- Al activar se borran las cachés viejas de la app, pero no `mi-gym-media-*` vigente.
- `serve.mjs`: tipo `.gif` → `image/gif`. Subir `CACHE_VERSION`.

### 12.5 Reparto y modelos

Antes de arrancar: `git status` limpio y ninguna otra sesión tocando `js/app.js` o `css/app.css`
(hubo una trabajando en paralelo en el cronómetro y los comentarios).

Fase 1, en paralelo (archivos sin solaparse):

| Agente | Modelo | Archivos | Por qué ese modelo |
|---|---|---|---|
| Animaciones | Opus | `media/`, `js/media.js`, `tools/*`, `tests/media.test.mjs` | Elegir 53 animaciones mirándolas exige criterio; un error se nota en cada entrenamiento |
| Interfaz | Opus | `js/app.js`, `css/app.css` | Pantallas y accesibilidad; trabaja con un `js/media.js` provisorio de 3 entradas (las del mockup) hasta que llegue el real |
| PWA | Haiku | `sw.js`, `serve.mjs` | Cambios mecánicos con especificación cerrada |

Fase 2: Integración y pruebas (Sonnet): `npm test`, levantar la app, recorrer Hoy, Técnica,
pantalla completa y Biblioteca en tamaño teléfono, probar sin conexión, corregir lo que no encaje.

Al final, quien coordina revisa contra el mockup y le pasa al dueño la tabla de 12.2.
Publicar (push a `main`) solo con su confirmación.

### 12.6 Cómo se verifica

- `npm test` pasa, incluido `tests/media.test.mjs`: cada entrada apunta a un archivo que existe,
  es un GIF, y todos los músculos están en español.
- En Técnica de Sentadilla y de Jalón se ve lo mismo que en el mockup.
- Con la app ya abierta una vez, sin conexión, se ven las animaciones de todos los ejercicios.
- Subir `CACHE_VERSION` y recargar no vuelve a bajar los GIF.

## 13. Perfiles y respaldo en el VPS (v3)

Aprobado por el dueño el 2026-12-21, con este camino: **todo en Coolify y el repo privado**.
Se construye en la rama `perfiles` (worktree `gym-wt-perfiles`). El repo pasa a privado recién
cuando todo esté probado y la app nueva ande en los dos teléfonos.

Pedido: que sus cambios y anotaciones queden en su perfil, y que Euge use la app con sus propios
datos. Cada uno usa su propio teléfono. Usuarios: `fede` y `euge`. Euge tiene una rutina propia que
el dueño va a pasar; hasta entonces su perfil arranca sin rutina.

### 13.1 Cómo queda

- La app y los datos viven juntos en `https://gym.crossar.com.ar`. La dirección vieja de GitHub
  Pages deja de usarse: el dueño instala la app de nuevo una vez y pasa sus datos (13.6).
- Cada uno entra una sola vez en su teléfono con usuario y contraseña. La sesión dura 180 días y se
  renueva sola con el uso.
- La app sigue guardando todo en el teléfono y funciona sin conexión en el gimnasio. Con internet,
  sube los cambios al servidor en segundo plano y baja los que haya. En Ajustes, "Cuenta" muestra
  quién entró y el estado: "Respaldado hace 2 min", "Subiendo…" o "Sin conexión: se sube cuando vuelva".
- Cada perfil tiene su rutina, su registro, sus notas y sus ajustes. Nadie ve los datos del otro.
- No hay registro público: los usuarios se crean con un comando en la Terminal de Coolify.
- Fotos propias: en esta versión siguen solo en el teléfono.

### 13.2 Decisiones técnicas

- **Servidor sin dependencias**: Node 24 con `node:http`, `node:sqlite` y `node:crypto`. El mismo
  proceso sirve la app (archivos estáticos) y la API en `/api/`. Mismo origen: no hay CORS.
- **Archivos estáticos**: solo `index.html`, `manifest.webmanifest`, `sw.js`, y las carpetas `js/`,
  `css/`, `fonts/`, `icons/`, `media/`. Todo lo demás (`server/`, `tests/`, `PLAN.md`, `design/`,
  `.git`, `tools/`…) da 404. Sin listar carpetas, sin `..`. `Cache-Control: no-cache` en `index.html`
  y `sw.js`. Cabeceras de seguridad en todo: `Strict-Transport-Security` (solo en producción),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `X-Frame-Options: DENY`.
- **Base**: SQLite en `DATA_DIR` (en Coolify, un volumen persistente montado en `/data`). Tablas:
  `usuarios(usuario, hash, creado)`, `sesiones(token_hash, usuario, creado, vence)`,
  `estados(usuario, rev, estado, actualizado)`. Copia diaria con `VACUUM INTO` en
  `DATA_DIR/copias/gym-AAAA-MM-DD.db` al arrancar y cada 24 h, guardando las últimas 14. Sin cron.
- **Contraseñas**: scrypt con sal, comparación en tiempo constante. **Sesión**: token aleatorio de
  32 bytes en la cookie `gym_sesion` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` en producción).
  En la base se guarda solo el hash SHA-256 del token. Al usarla con menos de 90 días restantes se
  extiende a 180.
- **Protección de pedidos que cambian algo** (`POST`, `PUT`): exigen `Content-Type: application/json`
  y, si viene la cabecera `Origin`, que sea igual a `APP_ORIGIN`. Cuerpo máximo 5 MB.
- **Límite de intentos de entrada**: 5 fallidos por usuario y 20 por IP cada 15 minutos (en memoria).
  La IP sale del último valor de `X-Forwarded-For` (lo agrega el proxy de Coolify y no se puede
  inventar); `CF-Connecting-IP` solo con `TRUST_CLOUDFLARE=1`, si algún día va detrás del proxy de
  Cloudflare. El registro `gym` va en DNS only, como los demás subdominios.
- **Variables de entorno**: `PORT` (3000), `DATA_DIR` (`./.data` en desarrollo, `/data` en Coolify),
  `APP_ORIGIN` (`https://gym.crossar.com.ar`), `NODE_ENV=production` en Coolify.
- **Sincronización** del estado entero (el mismo JSON que hoy exporta Ajustes) con número de
  versión `rev`. El teléfono guarda una copia de lo último que acordó con el servidor (la "base").
  Si al subir hay una versión más nueva, combina en tres vías (13.4) y vuelve a subir.
- **Rutinas por perfil**: `js/routine.js` exporta `ROUTINES = { fede: {...}, euge: {} }` y la app
  aplica la del usuario que entró. Se sigue cargando igual: el dueño pasa la tabla y se agrega.
- **Service worker**: nunca guarda en caché ni responde nada de `/api/`.

### 13.3 Contrato de la API

Todas las respuestas son JSON (`Content-Type: application/json; charset=utf-8`), salvo 204.
Errores: `{ "error": "texto en español para mostrar" }`. Sin sesión válida: `401`.

| Pedido | Cuerpo | Respuesta |
|---|---|---|
| `GET /api/salud` | — | `200 {"ok":true}` si la base responde; si no, `503` |
| `POST /api/entrar` | `{"usuario","clave"}` | `200 {"usuario"}` y pone la cookie · `401` usuario o clave incorrectos (mismo mensaje para los dos) · `429` demasiados intentos |
| `POST /api/salir` | `{}` | `204`, borra la sesión y la cookie (también sin sesión) |
| `GET /api/yo` | — | `200 {"usuario"}` · `401` |
| `GET /api/estado` | — | `200 {"rev", "estado", "actualizado"}`. Perfil nuevo: `{"rev":0, "estado":null, "actualizado":null}` |
| `PUT /api/estado` | `{"baseRev", "estado"}` | Si `baseRev` es la `rev` actual: guarda, `rev+1`, `200 {"rev", "actualizado"}` · si no: `409 {"rev", "estado", "actualizado"}` con lo del servidor · `400` si `estado` no es un objeto · `413` si pasa 5 MB |

El servidor no interpreta `estado`: lo guarda y lo devuelve tal cual. Un usuario solo puede leer y
escribir el suyo. `actualizado` es ISO 8601.

Comando de usuarios (en la Terminal de Coolify, o en local con `DATA_DIR`):
`node server/usuarios.mjs agregar <usuario>` (crea el usuario con una contraseña aleatoria de 4
palabras o 16 caracteres y la muestra una sola vez), `clave <usuario>` (genera una nueva y cierra sus
sesiones), `listar`, `borrar <usuario>` (pide repetir el nombre). Usuarios: minúsculas, `a-z0-9`, 2 a 20.

### 13.4 Sincronización en el teléfono (`js/sync.js`)

- Guarda en el teléfono `{ usuario, rev, base }` (base = el estado acordado con el servidor la última
  vez) aparte del estado de trabajo.
- Cuándo sincroniza: al abrir la app, al volver a primer plano, al recuperar la conexión, y unos
  segundos después de cada cambio guardado. Nunca bloquea la pantalla.
- Subir: `PUT` con `baseRev = rev`. Con `200`, la base pasa a ser lo que se subió. Con `409`:
  `mergeStates(base, local, remoto)` → se aplica en pantalla → se vuelve a subir con la `rev` nueva.
- `mergeStates(base, local, remote)` es una función pura, con tests. Por cada entrada de
  `exercises[id]`, `plan[dia]`, `days[dia]`, `log[fecha][ejercicio]` y `notes[fecha][ejercicio]`: si
  lo local es igual a la base, gana lo remoto; si no, gana lo local (lo cambiado en este teléfono).
  Una entrada borrada cuenta como cambio. Lo demás (`v`, `demo`) sale de lo local.
- Primera entrada en un teléfono: si el servidor no tiene nada (`rev` 0), se sube lo del teléfono.
  Si el servidor tiene datos y el teléfono no tiene registros propios, se toma lo del servidor. Si los
  dos tienen, se combinan con base vacía (en conflicto gana lo del teléfono).
- `401` en cualquier pedido: se muestra la pantalla de entrada; lo del teléfono no se borra.
- Sin sesión y sin haber entrado nunca: pantalla de entrada (sin conexión, un aviso que lo explique).
  Habiendo entrado antes y sin conexión: la app funciona normal y sincroniza cuando vuelva.
- Cerrar sesión (Ajustes › Cuenta): intenta subir lo pendiente; si queda algo sin subir, avisa antes.
  Al salir se borran los datos del teléfono.

### 13.5 Archivos y reparto

| Agente | Modelo | Archivos | Tarea |
|---|---|---|---|
| Servidor | Sonnet | `server/*`, `tests/server.test.mjs`, `package.json`, `serve.mjs` (se borra: `npm start` levanta `server/server.mjs` en local) | API y archivos estáticos según 13.2 y 13.3, base, copias, comando de usuarios. Tests contra el servidor real en un puerto libre y un `DATA_DIR` temporal |
| Sincronización e interfaz | Opus | `js/sync.js`, `tests/sync.test.mjs`, `js/app.js`, `js/store.js`, `css/app.css`, `js/routine.js`, `sw.js` | 13.4, pantalla de entrada, Cuenta en Ajustes, rutina por perfil, `/api/` fuera del service worker |
| Despliegue | Sonnet | `Dockerfile`, `.dockerignore`, `deploy/COOLIFY.md` | Imagen de `node:24-alpine` sin npm install, usuario `node`, volumen `/data`, health check a `/api/salud`. Guía paso a paso basada en las guías reales de Coolify y Cloudflare del dueño |

Después, quien coordina: prueba de punta a punta en local (dos usuarios, sin conexión, conflicto),
revisión, y el dueño sigue `deploy/COOLIFY.md`.

### 13.6 Pasaje y cierre (en este orden)

1. El dueño despliega en Coolify siguiendo `deploy/COOLIFY.md` y crea `fede` y `euge`.
2. En el teléfono del dueño, en la app vieja (GitHub Pages): Ajustes › Exportar.
3. Instala la app desde `https://gym.crossar.com.ar`, entra como `fede` e importa el archivo: se sube
   a su perfil.
4. Euge instala la app y entra como `euge`.
5. Se prueba unos días (13.7). Recién ahí: el repo pasa a privado (la página de GitHub Pages se cae
   sola) y se borra la app vieja del teléfono.

### 13.7 Cómo se verifica

- `npm test` pasa, incluidos `tests/server.test.mjs` y `tests/sync.test.mjs`: clave mala falla, sin
  sesión no hay datos, un usuario no puede leer ni pisar lo del otro, `409` con versión vieja, la
  combinación no pierde sesiones ni notas, los archivos fuera de la lista dan 404.
- En local, dos navegadores con `fede`: cambios en los dos sin conexión, al volver se combinan.
- Modo avión: registra series, vuelve la conexión y se suben solas.
- `euge` entra y ve su perfil vacío, sin nada de `fede`.
- Después de redesplegar en Coolify los datos siguen ahí, y existe la copia del día en `/data/copias/`.

## 14. Maniquí 3D en lugar de los GIF (v4)

Decidido por el dueño el 2026-12-27, después de ver la prueba publicada en `prueba-3d/`:
el maniquí 3D de **Open Exercises 3D** (https://github.com/azaroual/open-exercises-3d, licencia MIT,
1500 ejercicios, three.js) reemplaza a las animaciones de ExerciseDB de la sección 12.
Se dibuja en vivo: nítido a cualquier tamaño, se gira con el dedo, pausa, cámara lenta y vistas,
y resalta el músculo que se toca. Tiene todos los ejercicios de la rutina, sin aproximados.

### 14.1 Archivos

| Archivo | Qué es |
|---|---|
| `vendor/open-exercises-3d/` | `player.js`, `body.bin`, `parts.bin`, `LICENSE`, `THIRD_PARTY.md`, fijados al commit `cedaeb8` (se mueven desde `prueba-3d/vendor/`). `catalog.json` no se sirve: solo lo usa la herramienta |
| `media/miniaturas/<id>.webp` | Miniatura de cada ejercicio base (`dist/thumbs/<modelo>.webp` del proyecto, 320 px, fondo transparente) |
| `js/media.js` | Generado. Reemplaza al de la sección 12 |
| `tools/build-media.mjs`, `tools/model-map.json`, `tools/oe3d-catalog.json` | Mapa `id` → modelo, el catálogo copiado y el script que baja las miniaturas y genera `js/media.js` |
| `tests/media.test.mjs` | Se reescribe para el nuevo formato |

Se borran: `media/ejercicios/` (los 53 GIF), `tools/fetch-media.mjs`, `tools/media-map.json`,
`tools/exercisedb-cache.json` y, al final, `prueba-3d/`.

```js
// js/media.js (generado)
export const MEDIA = {
  sentadilla: {
    model: 'barbell-squat',                      // id en Open Exercises 3D (byId del player)
    thumb: 'media/miniaturas/sentadilla.webp',
    primary: ['Cuádriceps', 'Glúteos'],          // de su catálogo, en español
    secondary: ['Aductores', 'Isquiotibiales', 'Lumbares'],
    muscles: { primary: ['quads', 'glutes'], secondary: ['adductors', 'hamstrings', 'lower-back'] }, // slugs para player.focus()
    approx: false,
  },
};
export function mediaFor(id) {}                 // la entrada, o null
export const PLAYER_BASE = 'vendor/open-exercises-3d/';
export const MEDIA_CREDIT = 'Maniquí 3D: Open Exercises 3D (licencia MIT)';
```

Diccionario de músculos (los 20 del catálogo): quads Cuádriceps · glutes Glúteos · hamstrings
Isquiotibiales · adductors Aductores · abductors Abductores · calves Gemelos · shins Tibiales ·
lower-back Lumbares · abs Abdomen · obliques Oblicuos · chest Pecho · front-delts Hombro frontal ·
side-delts Hombro lateral · rear-delts Hombro posterior · triceps Tríceps · biceps Bíceps ·
forearms Antebrazos · lats Dorsales · upper-back Espalda alta · traps Trapecio.

### 14.2 Mapa de ejercicios (Agente Datos 3D)

- Los 53 de `BASE_EXERCISES`. Elegir por nombre y equipo en el catálogo y **mirar la miniatura**
  antes de confirmar (implemento, agarre, movimiento). Ya probados en la prueba: `sentadilla`
  barbell-squat, `press-declinado-maquina` machine-decline-press, `jalon` cable-lat-pulldown,
  `cruce-poleas-alto-bajo` cable-high-crossover, `hip-thrust` barbell-hip-thrust, `triceps-polea` rope-pushdown.
- Alternativas en el nombre: la primera opción. Si algo no existe exacto: el más parecido con `approx: true`.
- Tabla final para el dueño: ejercicio → modelo, aproximados.

### 14.3 Pantallas (Agente Interfaz)

- **Técnica**, como `prueba-3d/index.html` dentro del diseño actual: escenario oscuro 1:1.05 con el
  maniquí, aviso "Arrastrá para girar", Pausa/Reproducir, Cámara lenta, Frente/Costado/Atrás,
  pantalla completa (el mismo reproductor pasado a la capa, que se sigue cerrando con Escape,
  tocando fuera o Atrás). Chips de músculos que al tocarse llaman a `player.focus(slug)`, y otra vez
  para volver. Así sí / Así no sin cambios. Crédito al pie.
- `player.js` (1,3 MB) se importa con `import()` recién al abrir Técnica; un solo reproductor a la
  vez y `destroy()` al salir de la pantalla o cambiar de ejercicio, para no gastar memoria ni batería.
- Sin WebGL 2 o si falla la carga: la miniatura quieta y "Este teléfono no puede mostrar el maniquí 3D".
- Reducir movimiento: el reproductor ya arranca en pausa; el botón dice "Reproducir".
- **Hoy** y **Biblioteca**: las miniaturas `thumb` reemplazan a los GIF, sobre el fondo oscuro de la
  tarjeta (no el recuadro blanco). Mismo tamaño y comportamiento que hoy.
- Ejercicios sin media (propios): igual que hoy.

### 14.4 Sin conexión (Agente PWA)

- Caché `mi-gym-3d-v1` (no se borra al subir `CACHE_VERSION`) con los archivos de `vendor/` y las
  miniaturas (rutas leídas de `js/media.js` como en 12.4). Primero caché para `vendor/` y `media/`.
- Al activar se borra `mi-gym-media-v1` (los GIF viejos).
- `serve.mjs`: `.webp` → `image/webp`, `.bin` → `application/octet-stream`. Subir `CACHE_VERSION`.

### 14.5 Reparto y modelos

| Agente | Modelo | Archivos |
|---|---|---|
| Datos 3D | Sonnet | `vendor/`, `media/`, `js/media.js`, `tools/*`, `tests/media.test.mjs` |
| Interfaz | Opus | `js/app.js`, `css/app.css` |
| PWA | Haiku | `sw.js`, `serve.mjs` |

Después, Integración y pruebas (Sonnet): tests, recorrido a 390×844, sin conexión, rendimiento al
entrar y salir de Técnica varias veces, y borrar `prueba-3d/`. Publicar solo con confirmación del dueño.

Estado (2026-12-27): construido y probado. `prueba-3d/` ya se borró. "Remo en máquina con apoyo de pecho"
quedó como aproximado (`machine-row`: el catálogo no tiene el remo sentado con almohadilla de pecho).

En la rama `perfiles` (2026-12-27): se juntó con `main`; `server/static.mjs` y `.dockerignore` permiten `vendor/` y `.bin`; los ejercicios propios de la rutina de Euge tienen su modelo en `tools/model-map.json`, salvo "Horcajadas al step", "Conos laterales" y "Vitalización", que siguen sin técnica.

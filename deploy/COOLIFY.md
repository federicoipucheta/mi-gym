# Desplegar Mi Gym en Coolify (VPS)

Guía paso a paso, de cero a la app andando en `https://gym.crossar.com.ar`. Al final quedan
`fede` y `euge` con su perfil cada uno, y los datos respaldados en el VPS.

> **La regla que no hay que romper:** el volumen en `/data` (Paso 2) tiene que existir **antes**
> del primer uso. Sin él, **cada despliegue borra todos los datos** (usuarios, contraseñas y
> registros de todos).

> Esta guía no lleva IPs, contraseñas ni tokens a propósito. Donde diga `<IP-DEL-VPS>`, usá la de
> tu VPS (la tenés en tu guía de nuevaintegra o en el panel de Hostinger).

---

## Antes de empezar

- Coolify ya andando en tu VPS (es el mismo de integracion y nuevaintegra).
- El dominio `crossar.com.ar` en Cloudflare.
- El repo `federicoipucheta/mi-gym` en GitHub (hoy público).
- La rama con esta versión (`perfiles`) subida al repo.

---

## Paso 1 — DNS en Cloudflare

1. Cloudflare → `crossar.com.ar` → **DNS → Records → Add record**.
2. Tipo **A**, Name `gym`, IPv4 `<IP-DEL-VPS>`, **Proxy status: Proxied** (nube naranja).
3. **SSL/TLS → Overview**: verificá que el modo sea **Full**. Vale para todo `crossar.com.ar`, así
   que si integracion ya anda, seguramente ya está así y no hay que tocar nada. (Coolify no siempre
   llega a emitir el certificado de Let's Encrypt a tiempo; con Cloudflare en el medio el navegador
   igual ve un certificado válido.)

> **Nunca uses "Flexible"**: deja el tramo Cloudflare → VPS en HTTP plano, y acá viajan
> contraseñas. Tampoco hace falta "Full (strict)" para empezar.

---

## Paso 2 — Crear la aplicación en Coolify

**Project → + New → Application → Public Repository** (hoy el repo es público; el pasaje a privado
está en el Paso 7).

1. **Repository URL:** `https://github.com/federicoipucheta/mi-gym`
2. **Branch:** `perfiles`.
   > La versión nueva todavía no está en `main`, y no conviene juntarla antes del Paso 7: `main` es
   > lo que publica GitHub Pages, y la app vieja del teléfono se actualizaría a una versión que pide
   > entrar y no tiene servidor. Después del Paso 7 se junta y acá se cambia a `main` (Paso 7.3).
3. **Build Pack: `Dockerfile`** (no Nixpacks). Dockerfile location: `/Dockerfile`.
4. **Port:** `3000`.
5. **Domain:** `https://gym.crossar.com.ar`.
6. **Health Checks** (pestaña): activado, Path `/api/salud`, Port `3000`. Si la app no arranca,
   Coolify no reemplaza la versión que anda.
7. **Environment Variables:**
   ```
   APP_ORIGIN=https://gym.crossar.com.ar
   ```
   `NODE_ENV`, `PORT` y `DATA_DIR` ya vienen dentro de la imagen: no las cargues.
8. **Persistent Storage** (pestaña) → **+ Add** → tipo **Volume**:
   - Name: `gym-data`
   - Destination Path (mount path): `/data`

   ⚠️ **No te saltees esto.** Sin el volumen, `/data` vive dentro del contenedor y se borra en
   cada despliegue. Ahí están la base de datos y las copias.
9. **Deploy.** Tarda un minuto. Mirá los logs hasta que el estado sea **Running (healthy)**.

---

## Paso 3 — Crear los usuarios `fede` y `euge`

No hay registro público: los usuarios se crean a mano.

1. En la aplicación → **Terminal** (conectado al contenedor de la app).
2. Corré, una vez por persona:
   ```bash
   node server/usuarios.mjs agregar fede
   node server/usuarios.mjs agregar euge
   ```
3. Cada comando muestra una **contraseña generada. Se ve una sola vez**: anotala en tu gestor de
   contraseñas y pasásela a cada uno por un canal privado.

Otros comandos útiles (mismo lugar):

```bash
node server/usuarios.mjs listar
node server/usuarios.mjs clave euge     # genera una contraseña nueva y cierra sus sesiones
node server/usuarios.mjs borrar euge    # pide repetir el nombre
```

---

## Paso 4 — Comprobar que anda

1. Abrí `https://gym.crossar.com.ar/api/salud`: tiene que mostrar `{"ok":true}`.
2. Abrí `https://gym.crossar.com.ar`: aparece la pantalla de entrada. Entrá con `fede`.
3. **Prueba del volumen** (importante): en Coolify apretá **Redeploy**, esperá a `healthy` y
   volvé a entrar. Si la contraseña sigue andando, el volumen funciona. Si dice "usuario o clave
   incorrectos", falta el volumen: ver *Problemas frecuentes*.

---

## Paso 5 — Pasar tus datos del teléfono

Hacelo con la app vieja todavía instalada.

1. **En la app vieja** (la de GitHub Pages): **Ajustes → Exportar**. Se baja un archivo `.json`.
   Dejalo en el teléfono (o mandátelo por WhatsApp/mail a vos mismo).
2. **Instalá la app nueva** desde `https://gym.crossar.com.ar`:
   - **Android (Chrome):** menú ⋮ → **Instalar app** (o *Agregar a pantalla principal*).
   - **iPhone (Safari):** botón Compartir → **Agregar a pantalla de inicio**. Tiene que ser Safari.
3. Abrí la app nueva, entrá como **fede** con su contraseña.
4. **Ajustes → Importar** y elegí el archivo. Se sube solo a tu perfil: en Ajustes → Cuenta
   debería decir "Respaldado hace un momento".

Las dos apps (vieja y nueva) conviven en el teléfono sin pisarse: son direcciones distintas.

---

## Paso 6 — Euge

1. Le pasás la dirección `https://gym.crossar.com.ar`, el usuario `euge` y su contraseña.
2. Instala la app como en el Paso 5 (punto 2) y entra.
3. Ve su rutina (lunes a viernes) y nada tuyo. Para cambiarle la rutina más adelante, se edita
   `js/routine.js` (subiendo el `rev` del día) y se redespliega.

---

## Paso 7 — Pasar el repo a privado (solo después de probar unos días)

No lo hagas antes de que los dos teléfonos anden bien unos días. **El orden importa**: si lo
pasás a privado sin dar acceso a Coolify, el próximo despliegue falla porque Coolify ya no puede
leer el repo.

**7.1 — Darle acceso a Coolify (con el repo todavía público)**

1. Coolify → **Sources → + Add → GitHub App** (como hiciste para nuevaintegra; si ya tenés una
   GitHub App creada ahí, usá esa).
2. En GitHub, al instalar la App, dale acceso al repo `mi-gym` (o a todos tus repos).
3. En la aplicación de gym → **General → Source** → cambiala a la GitHub App. Verificá que el repo
   y la rama siguen siendo los mismos.
4. Hacé un **Redeploy** para confirmar que funciona leyendo por la App.

**7.2 — Recién ahora, pasarlo a privado**

GitHub → repo `mi-gym` → **Settings → Danger Zone → Change visibility → Make private**.

Hacé un último **Redeploy** en Coolify para estar seguro de que sigue leyendo bien.

**Después:**
- **GitHub Pages se da de baja sola** al volverse privado. La app vieja instalada puede seguir
  abriendo un tiempo con lo que tenía guardado, pero ya no se actualiza.
- Ya podés **borrar la app vieja del teléfono** (la que se instaló desde GitHub Pages).

**7.3 — Juntar `perfiles` con `main`**

Con GitHub Pages ya dado de baja, se junta la rama `perfiles` con `main` y en Coolify →
aplicación → **General → Branch** se cambia a `main` y se hace **Redeploy**. Desde ahí, cada cambio
que se publique en `main` se despliega en `gym.crossar.com.ar`.

---

## Paso 8 — Copias de seguridad

- La app guarda sola una copia por día en `/data/copias/gym-AAAA-MM-DD.db` (al arrancar y cada
  24 h), y se queda con las últimas **14**. Están dentro del mismo volumen.
- Además, todo está en los teléfonos: cada uno tiene su copia local.
- Esas copias viven en el mismo VPS: si querés tener una **afuera**, bajate una de vez en cuando.

**Ver las copias:** Coolify → aplicación → **Terminal**:
```bash
ls -l /data/copias
```

**Bajar una al VPS/tu máquina:** por SSH al VPS:
```bash
docker ps | grep <nombre-de-la-app>        # buscá el nombre del contenedor
docker cp <contenedor>:/data/copias/gym-2026-12-21.db .
```
y después bajala a tu máquina con `scp` o con el cliente que uses.

**Restaurar una copia:** (si se rompió la base)

La base es `/data/gym.db`. Al lado puede haber `gym.db-wal` y `gym.db-shm`: son parte de la base
abierta y hay que borrarlos al restaurar, o SQLite mezcla lo viejo con la copia.

1. Coolify → aplicación → **Stop**.
2. Por SSH al VPS, buscá el volumen (`docker volume ls`, el que tiene el nombre de la app) y abrí un
   contenedor temporal que lo monte:
   ```bash
   docker run --rm -it -v <volumen>:/data alpine sh
   ```
3. Adentro, primero guardá la base rota por si acaso, y después poné la copia en su lugar:
   ```bash
   mkdir -p /data/rota && mv /data/gym.db* /data/rota/
   cp /data/copias/gym-2026-12-21.db /data/gym.db
   chown 1000:1000 /data/gym.db
   exit
   ```
   (`1000` es el usuario `node` de la imagen.)
4. Coolify → **Start**, y comprobá `https://gym.crossar.com.ar/api/salud`.
5. Lo que se cargó en los teléfonos después de esa copia no se pierde: está en cada teléfono y se
   vuelve a subir solo cuando cada uno abre la app.

Si dudás en este paso, no lo hagas solo: la copia no se pierde mientras no la borres.

---

## Problemas frecuentes

**Después de redesplegar, "usuario o clave incorrectos" o los datos desaparecieron**
Falta el volumen en `/data`. Coolify → aplicación → **Persistent Storage**: tiene que haber un
volumen con destino `/data`. Agregalo, redeployá y volvé a crear los usuarios (Paso 3). Los datos
que estaban en los teléfonos no se perdieron: al entrar de nuevo, la app los vuelve a subir.

**Cloudflare muestra 502**
Cloudflare no llega a la app. Mirá en Coolify si la app está `Running (healthy)` y que el puerto
sea `3000`. Revisá que el registro `gym` apunte a la IP correcta del VPS.

**Cloudflare muestra 525 o 526**
Problema de certificado entre Cloudflare y el VPS. Poné SSL/TLS en **Full** (no "Full (strict)",
porque el certificado del VPS puede ser autofirmado). Si estaba en "Flexible", cambialo: tampoco
es seguro. Esperá un minuto.

**La página dice "No seguro" o error de certificado**
El registro `gym` tiene que estar **Proxied** (nube naranja). Si está en gris (solo DNS), el
navegador ve el certificado del VPS, que puede ser autofirmado.

**"Demasiados intentos"**
Hay un límite por seguridad de entradas fallidas. Esperá **15 minutos** y probá de nuevo.

**Me olvidé la contraseña**
Terminal de Coolify: `node server/usuarios.mjs clave <usuario>`. Muestra una nueva (una sola vez)
y cierra las sesiones abiertas de ese usuario.

**El despliegue falla después de pasar el repo a privado**
Coolify no puede leer el repo: te saltaste el Paso 7.1. Pasá la aplicación a la GitHub App (o
volvé el repo a público un rato para destrabar).

---

## Resumen de qué quedó dónde

| Cosa | Dónde vive |
|---|---|
| Código | GitHub `federicoipucheta/mi-gym` (privado al final), rama `main` |
| App y API | Contenedor en Coolify → `https://gym.crossar.com.ar` |
| DNS y HTTPS | Cloudflare, registro `gym` Proxied, SSL/TLS **Full** |
| Variable de entorno | `APP_ORIGIN` en Coolify (no hay secretos en el repo ni en la imagen) |
| Base de datos (usuarios, sesiones, datos) | Volumen `gym-data` montado en `/data` |
| Copias diarias | `/data/copias/` (últimas 14) |
| Usuarios y contraseñas | Comando `node server/usuarios.mjs` en la Terminal de Coolify |
| Datos de cada uno | En su teléfono y respaldados en el servidor, por perfil |
| Acceso de Coolify al repo privado | GitHub App en Coolify → Sources |

// Usuarios, contraseñas, sesiones y límite de intentos.

import crypto from 'node:crypto';

export const SESION_DIAS = 180;
export const EXTENDER_SI_QUEDAN_DIAS = 90;
const DIA_MS = 24 * 60 * 60 * 1000;
const VENTANA_MS = 15 * 60 * 1000;
export const MAX_FALLOS_USUARIO = 5;
export const MAX_FALLOS_IP = 20;

const USUARIO_RE = /^[a-z0-9]{2,20}$/;
// Sin caracteres ambiguos (0/O, 1/l/I).
const ALFABETO = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function usuarioValido(usuario) {
  return typeof usuario === 'string' && USUARIO_RE.test(usuario);
}

export function generarClave(largo = 16) {
  let s = '';
  for (let i = 0; i < largo; i++) s += ALFABETO[crypto.randomInt(ALFABETO.length)];
  return s;
}

// ---- Contraseñas (scrypt con sal) ----

function scrypt(clave, sal) {
  return crypto.scryptSync(clave, sal, 64);
}

export function hashClave(clave) {
  const sal = crypto.randomBytes(16);
  return `scrypt$${sal.toString('hex')}$${scrypt(clave, sal).toString('hex')}`;
}

export function verificarClave(clave, guardado) {
  const [tipo, salHex, hashHex] = String(guardado).split('$');
  if (tipo !== 'scrypt' || !salHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, 'hex');
  const obtenido = scrypt(clave, Buffer.from(salHex, 'hex'));
  return esperado.length === obtenido.length && crypto.timingSafeEqual(esperado, obtenido);
}

// Hash de relleno: se verifica contra él cuando el usuario no existe, para que
// la respuesta tarde lo mismo.
const HASH_FALSO = hashClave('relleno-sin-usuario');

// ---- Usuarios ----

export function crearUsuario(db, usuario, clave) {
  if (!usuarioValido(usuario)) {
    throw new Error('El usuario tiene que ir en minúsculas y números, de 2 a 20 caracteres.');
  }
  if (db.prepare('SELECT 1 FROM usuarios WHERE usuario = ?').get(usuario)) {
    throw new Error(`El usuario "${usuario}" ya existe.`);
  }
  db.prepare('INSERT INTO usuarios (usuario, hash, creado) VALUES (?, ?, ?)').run(
    usuario,
    hashClave(clave),
    new Date().toISOString()
  );
}

export function cambiarClave(db, usuario, clave) {
  if (!db.prepare('SELECT 1 FROM usuarios WHERE usuario = ?').get(usuario)) {
    throw new Error(`El usuario "${usuario}" no existe.`);
  }
  db.prepare('UPDATE usuarios SET hash = ? WHERE usuario = ?').run(hashClave(clave), usuario);
  db.prepare('DELETE FROM sesiones WHERE usuario = ?').run(usuario);
}

export function listarUsuarios(db) {
  return db.prepare('SELECT usuario, creado FROM usuarios ORDER BY usuario').all();
}

export function borrarUsuario(db, usuario) {
  if (!db.prepare('SELECT 1 FROM usuarios WHERE usuario = ?').get(usuario)) {
    throw new Error(`El usuario "${usuario}" no existe.`);
  }
  db.prepare('DELETE FROM sesiones WHERE usuario = ?').run(usuario);
  db.prepare('DELETE FROM estados WHERE usuario = ?').run(usuario);
  db.prepare('DELETE FROM usuarios WHERE usuario = ?').run(usuario);
}

export function comprobarCredenciales(db, usuario, clave) {
  const fila = typeof usuario === 'string'
    ? db.prepare('SELECT hash FROM usuarios WHERE usuario = ?').get(usuario)
    : undefined;
  const ok = verificarClave(typeof clave === 'string' ? clave : '', fila ? fila.hash : HASH_FALSO);
  return Boolean(fila) && ok;
}

// ---- Sesiones ----

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function crearSesion(db, usuario, ahora = Date.now()) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sesiones (token_hash, usuario, creado, vence) VALUES (?, ?, ?, ?)').run(
    hashToken(token),
    usuario,
    ahora,
    ahora + SESION_DIAS * DIA_MS
  );
  return token;
}

// Devuelve { usuario, extendida } o null. Si quedan menos de 90 días, la lleva a 180.
export function buscarSesion(db, token, ahora = Date.now()) {
  if (!token) return null;
  const h = hashToken(token);
  const fila = db.prepare('SELECT usuario, vence FROM sesiones WHERE token_hash = ?').get(h);
  if (!fila) return null;
  if (fila.vence <= ahora) {
    db.prepare('DELETE FROM sesiones WHERE token_hash = ?').run(h);
    return null;
  }
  let extendida = false;
  if (fila.vence - ahora < EXTENDER_SI_QUEDAN_DIAS * DIA_MS) {
    db.prepare('UPDATE sesiones SET vence = ? WHERE token_hash = ?').run(
      ahora + SESION_DIAS * DIA_MS,
      h
    );
    extendida = true;
  }
  return { usuario: fila.usuario, extendida };
}

export function borrarSesion(db, token) {
  if (token) db.prepare('DELETE FROM sesiones WHERE token_hash = ?').run(hashToken(token));
}

export function limpiarSesionesVencidas(db, ahora = Date.now()) {
  db.prepare('DELETE FROM sesiones WHERE vence <= ?').run(ahora);
}

// ---- Límite de intentos fallidos (en memoria) ----

export function crearLimitador() {
  const fallos = new Map(); // clave -> [timestamps]

  function vigentes(clave, ahora) {
    const lista = (fallos.get(clave) || []).filter((t) => ahora - t < VENTANA_MS);
    if (lista.length) fallos.set(clave, lista);
    else fallos.delete(clave);
    return lista;
  }

  return {
    bloqueado(usuario, ip, ahora = Date.now()) {
      return (
        vigentes('u:' + usuario, ahora).length >= MAX_FALLOS_USUARIO ||
        vigentes('i:' + ip, ahora).length >= MAX_FALLOS_IP
      );
    },
    fallo(usuario, ip, ahora = Date.now()) {
      for (const clave of ['u:' + usuario, 'i:' + ip]) {
        const lista = vigentes(clave, ahora);
        lista.push(ahora);
        fallos.set(clave, lista);
      }
      if (fallos.size > 10000) {
        for (const clave of fallos.keys()) vigentes(clave, ahora);
      }
    },
    acierto(usuario) {
      fallos.delete('u:' + usuario);
    },
  };
}

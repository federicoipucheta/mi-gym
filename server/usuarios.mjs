// Comando para administrar usuarios de Mi Gym.
//   node server/usuarios.mjs agregar <usuario>
//   node server/usuarios.mjs clave <usuario>
//   node server/usuarios.mjs listar
//   node server/usuarios.mjs borrar <usuario>
// Usa DATA_DIR (por defecto ./.data, o /data en producción).

import path from 'node:path';
import readline from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { openDb } from './db.mjs';
import {
  crearUsuario,
  cambiarClave,
  listarUsuarios,
  borrarUsuario,
  generarClave,
  usuarioValido,
} from './auth.mjs';

export { crearUsuario, cambiarClave, listarUsuarios, borrarUsuario, generarClave };

const AYUDA = `Uso:
  node server/usuarios.mjs agregar <usuario>   crea el usuario con una contraseña aleatoria
  node server/usuarios.mjs clave <usuario>     genera una contraseña nueva y cierra sus sesiones
  node server/usuarios.mjs listar              muestra los usuarios
  node server/usuarios.mjs borrar <usuario>    borra el usuario y sus datos (pide confirmar)`;

async function confirmar(usuario) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const r = await rl.question(`Se borran el usuario y TODOS sus datos. Escribí "${usuario}" para confirmar: `);
    return r.trim() === usuario;
  } finally {
    rl.close();
  }
}

export async function main(args, dataDir) {
  const [comando, usuario] = args;
  if (!['agregar', 'clave', 'listar', 'borrar'].includes(comando)) {
    console.log(AYUDA);
    return comando ? 1 : 0;
  }
  if (comando !== 'listar' && !usuarioValido(usuario)) {
    console.error('Falta el usuario (minúsculas y números, de 2 a 20 caracteres).');
    return 1;
  }
  const db = openDb(dataDir);
  try {
    if (comando === 'listar') {
      const lista = listarUsuarios(db);
      if (!lista.length) console.log('No hay usuarios.');
      for (const u of lista) console.log(`${u.usuario}  (creado ${u.creado})`);
    } else if (comando === 'agregar' || comando === 'clave') {
      const clave = generarClave();
      if (comando === 'agregar') crearUsuario(db, usuario, clave);
      else cambiarClave(db, usuario, clave);
      console.log(`${comando === 'agregar' ? 'Usuario creado' : 'Contraseña nueva'}: ${usuario}`);
      console.log(`Contraseña: ${clave}`);
      console.log('Anotala ahora: no se vuelve a mostrar.');
    } else {
      if (!listarUsuarios(db).some((u) => u.usuario === usuario)) throw new Error(`El usuario "${usuario}" no existe.`);
      if (!(await confirmar(usuario))) {
        console.error('No coincide el nombre: no se borró nada.');
        return 1;
      }
      borrarUsuario(db, usuario);
      console.log(`Usuario "${usuario}" borrado.`);
    }
    return 0;
  } catch (err) {
    console.error(err.message);
    return 1;
  } finally {
    db.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const production = process.env.NODE_ENV === 'production';
  const dataDir = path.resolve(process.env.DATA_DIR || (production ? '/data' : './.data'));
  process.exitCode = await main(process.argv.slice(2), dataDir);
}

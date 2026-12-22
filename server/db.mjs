// Base SQLite de Mi Gym (node:sqlite, sin dependencias) y copias diarias.

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export const COPIAS_A_GUARDAR = 14;

export function openDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'gym.db'));
  // El servidor y el comando de usuarios pueden abrir la base a la vez.
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec('PRAGMA journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      usuario TEXT PRIMARY KEY,
      hash TEXT NOT NULL,
      creado TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sesiones (
      token_hash TEXT PRIMARY KEY,
      usuario TEXT NOT NULL,
      creado INTEGER NOT NULL,
      vence INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sesiones_usuario ON sesiones(usuario);
    CREATE TABLE IF NOT EXISTS estados (
      usuario TEXT PRIMARY KEY,
      rev INTEGER NOT NULL,
      estado TEXT NOT NULL,
      actualizado TEXT NOT NULL
    );
  `);
  return db;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

export function nombreCopia(fecha) {
  return `gym-${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}.db`;
}

// Hace la copia del día si todavía no existe y borra las que pasen de 14.
// Devuelve la ruta de la copia de hoy.
export function hacerCopiaDelDia(db, dataDir, ahora = new Date()) {
  const dir = path.join(dataDir, 'copias');
  fs.mkdirSync(dir, { recursive: true });
  const destino = path.join(dir, nombreCopia(ahora));
  if (!fs.existsSync(destino)) {
    const tmp = destino + '.tmp';
    fs.rmSync(tmp, { force: true });
    db.prepare('VACUUM INTO ?').run(tmp);
    fs.renameSync(tmp, destino);
  }
  const copias = fs
    .readdirSync(dir)
    .filter((f) => /^gym-\d{4}-\d{2}-\d{2}\.db$/.test(f))
    .sort();
  for (const vieja of copias.slice(0, Math.max(0, copias.length - COPIAS_A_GUARDAR))) {
    fs.rmSync(path.join(dir, vieja), { force: true });
  }
  return destino;
}

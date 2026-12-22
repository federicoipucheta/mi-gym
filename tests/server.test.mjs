// Tests del servidor: se levanta el real en un puerto libre con un DATA_DIR temporal.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server/server.mjs';
import { crearUsuario, borrarUsuario, listarUsuarios, cambiarClave, generarClave } from '../server/usuarios.mjs';
import { nombreCopia } from '../server/db.mjs';

const ORIGEN = 'http://localhost:3000';
let dataDir, server, base;

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-test-'));
  server = createServer({ dataDir, appOrigin: ORIGEN, production: false });
  crearUsuario(server.db, 'fede', 'clave-de-fede');
  crearUsuario(server.db, 'euge', 'clave-de-euge');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  fs.rmSync(dataDir, { recursive: true, force: true });
});

function llamar(ruta, { metodo = 'GET', cuerpo, cookie, headers = {}, json = true } = {}) {
  const h = { ...headers };
  if (cookie) h.Cookie = cookie;
  if (cuerpo !== undefined && json && !h['Content-Type']) h['Content-Type'] = 'application/json';
  return fetch(base + ruta, {
    method: metodo,
    headers: h,
    body: cuerpo === undefined ? undefined : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
    redirect: 'manual',
  });
}

async function entrar(usuario, clave, extra = {}) {
  const r = await llamar('/api/entrar', { metodo: 'POST', cuerpo: { usuario, clave }, ...extra });
  const set = r.headers.get('set-cookie');
  return { r, cookie: set ? set.split(';')[0] : null };
}

test('salud', async () => {
  const r = await llamar('/api/salud');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
});

test('entrar: cookie HttpOnly y SameSite=Lax, y /api/yo', async () => {
  const { r, cookie } = await entrar('fede', 'clave-de-fede');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { usuario: 'fede' });
  const set = r.headers.get('set-cookie');
  assert.match(set, /HttpOnly/);
  assert.match(set, /SameSite=Lax/);
  assert.match(set, /Path=\//);
  assert.doesNotMatch(set, /Secure/); // solo en producción

  const yo = await llamar('/api/yo', { cookie });
  assert.equal(yo.status, 200);
  assert.deepEqual(await yo.json(), { usuario: 'fede' });
});

test('/api/yo sin cookie o con cookie falsa da 401', async () => {
  assert.equal((await llamar('/api/yo')).status, 401);
  assert.equal((await llamar('/api/yo', { cookie: 'gym_sesion=inventada' })).status, 401);
  assert.equal((await llamar('/api/estado')).status, 401);
});

test('entrar mal: mismo mensaje para usuario inexistente y clave incorrecta', async () => {
  const a = await entrar('fede', 'mala');
  const b = await entrar('nadie', 'mala');
  assert.equal(a.r.status, 401);
  assert.equal(b.r.status, 401);
  assert.deepEqual(await a.r.json(), await b.r.json());
  assert.equal(a.cookie, null);
});

test('429 después de 5 fallos de un mismo usuario', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await entrar('limite', 'x')).r.status, 401);
  const r = await entrar('limite', 'x');
  assert.equal(r.r.status, 429);
  assert.ok((await r.r.json()).error);
});

test('el límite por IP usa el último X-Forwarded-For (el que agrega el proxy)', async () => {
  // El que pide puede inventar valores a la izquierda y CF-Connecting-IP: no tienen que servirle.
  const h = (i) => ({ 'X-Forwarded-For': `10.0.0.${i}, 203.0.113.9`, 'CF-Connecting-IP': `198.51.100.${i}` });
  for (let i = 0; i < 20; i++) {
    const r = await entrar('u' + (i % 4) + 'zz'.repeat(i % 2) + i, 'x', { headers: h(i) });
    assert.equal(r.r.status, 401);
  }
  assert.equal((await entrar('fede', 'clave-de-fede', { headers: h(99) })).r.status, 429);
  // Otra IP sigue pudiendo entrar.
  assert.equal((await entrar('fede', 'clave-de-fede', { headers: { 'X-Forwarded-For': '203.0.113.10' } })).r.status, 200);
});

test('estado: inicial rev 0, PUT correcto, 409 con baseRev viejo', async () => {
  const { cookie } = await entrar('fede', 'clave-de-fede');
  const ini = await (await llamar('/api/estado', { cookie })).json();
  assert.deepEqual(ini, { rev: 0, estado: null, actualizado: null });

  const p1 = await llamar('/api/estado', { metodo: 'PUT', cookie, cuerpo: { baseRev: 0, estado: { v: 1, log: { a: 1 } } } });
  assert.equal(p1.status, 200);
  const b1 = await p1.json();
  assert.equal(b1.rev, 1);
  assert.ok(!Number.isNaN(Date.parse(b1.actualizado)));

  const g = await (await llamar('/api/estado', { cookie })).json();
  assert.equal(g.rev, 1);
  assert.deepEqual(g.estado, { v: 1, log: { a: 1 } });

  const viejo = await llamar('/api/estado', { metodo: 'PUT', cookie, cuerpo: { baseRev: 0, estado: { v: 1, otro: true } } });
  assert.equal(viejo.status, 409);
  const bv = await viejo.json();
  assert.equal(bv.rev, 1);
  assert.deepEqual(bv.estado, { v: 1, log: { a: 1 } });

  const p2 = await llamar('/api/estado', { metodo: 'PUT', cookie, cuerpo: { baseRev: 1, estado: { v: 1, log: {} } } });
  assert.equal((await p2.json()).rev, 2);
});

test('PUT con estado que no es objeto da 400', async () => {
  const { cookie } = await entrar('euge', 'clave-de-euge');
  for (const estado of [null, 'texto', 5, [1]]) {
    const r = await llamar('/api/estado', { metodo: 'PUT', cookie, cuerpo: { baseRev: 0, estado } });
    assert.equal(r.status, 400);
  }
});

test('un usuario no ve ni pisa lo del otro', async () => {
  const f = await entrar('fede', 'clave-de-fede');
  const e = await entrar('euge', 'clave-de-euge');
  await llamar('/api/estado', { metodo: 'PUT', cookie: f.cookie, cuerpo: { baseRev: (await (await llamar('/api/estado', { cookie: f.cookie })).json()).rev, estado: { dueno: 'fede' } } });

  const deEuge = await (await llamar('/api/estado', { cookie: e.cookie })).json();
  assert.equal(deEuge.rev, 0);
  assert.equal(deEuge.estado, null);

  const pe = await llamar('/api/estado', { metodo: 'PUT', cookie: e.cookie, cuerpo: { baseRev: 0, estado: { dueno: 'euge' } } });
  assert.equal(pe.status, 200);
  assert.equal((await pe.json()).rev, 1);

  const deFede = await (await llamar('/api/estado', { cookie: f.cookie })).json();
  assert.deepEqual(deFede.estado, { dueno: 'fede' });
});

test('salir invalida la sesión (y sin sesión también da 204)', async () => {
  const { cookie } = await entrar('fede', 'clave-de-fede');
  const r = await llamar('/api/salir', { metodo: 'POST', cuerpo: {}, cookie });
  assert.equal(r.status, 204);
  assert.match(r.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await llamar('/api/yo', { cookie })).status, 401);
  assert.equal((await llamar('/api/salir', { metodo: 'POST', cuerpo: {} })).status, 204);
});

test('cambiar la clave cierra las sesiones', async () => {
  crearUsuario(server.db, 'temporal', 'una-clave');
  const { cookie } = await entrar('temporal', 'una-clave');
  assert.equal((await llamar('/api/yo', { cookie })).status, 200);
  cambiarClave(server.db, 'temporal', 'otra-clave');
  assert.equal((await llamar('/api/yo', { cookie })).status, 401);
  assert.equal((await entrar('temporal', 'una-clave')).r.status, 401);
  assert.equal((await entrar('temporal', 'otra-clave')).r.status, 200);
  borrarUsuario(server.db, 'temporal');
  assert.ok(!listarUsuarios(server.db).some((u) => u.usuario === 'temporal'));
});

test('POST/PUT sin Content-Type JSON se rechazan', async () => {
  const sin = await llamar('/api/entrar', { metodo: 'POST', cuerpo: JSON.stringify({ usuario: 'fede', clave: 'clave-de-fede' }), json: false });
  assert.equal(sin.status, 415);
  const texto = await llamar('/api/entrar', {
    metodo: 'POST',
    cuerpo: JSON.stringify({ usuario: 'fede', clave: 'clave-de-fede' }),
    headers: { 'Content-Type': 'text/plain' },
  });
  assert.equal(texto.status, 415);
});

test('Origin ajeno se rechaza; el propio pasa', async () => {
  const ajeno = await entrar('fede', 'clave-de-fede', { headers: { Origin: 'https://malo.example' } });
  assert.equal(ajeno.r.status, 403);
  assert.equal(ajeno.cookie, null);
  const propio = await entrar('fede', 'clave-de-fede', { headers: { Origin: ORIGEN } });
  assert.equal(propio.r.status, 200);
});

test('413 con más de 5 MB', async () => {
  const { cookie } = await entrar('euge', 'clave-de-euge');
  const grande = JSON.stringify({ baseRev: 0, estado: { relleno: 'x'.repeat(5 * 1024 * 1024 + 10) } });
  const r = await llamar('/api/estado', { metodo: 'PUT', cookie, cuerpo: grande });
  assert.equal(r.status, 413);
});

test('estáticos permitidos', async () => {
  const raiz = await llamar('/');
  assert.equal(raiz.status, 200);
  assert.match(raiz.headers.get('content-type'), /text\/html/);
  assert.equal(raiz.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(raiz.headers.get('x-frame-options'), 'DENY');
  assert.equal(raiz.headers.get('referrer-policy'), 'same-origin');
  assert.equal(raiz.headers.get('cache-control'), 'no-cache');
  assert.equal(raiz.headers.get('strict-transport-security'), null);
  assert.equal((await llamar('/index.html')).status, 200);
  const js = await llamar('/js/app.js');
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type'), /text\/javascript/);
  assert.equal((await llamar('/sw.js')).status, 200);
  assert.equal((await llamar('/manifest.webmanifest')).status, 200);
});

test('estáticos fuera de la lista dan 404', async () => {
  for (const ruta of [
    '/server/server.mjs',
    '/PLAN.md',
    '/package.json',
    '/tests/x',
    '/tests/server.test.mjs',
    '/../package.json',
    '/%2e%2e/package.json',
    '/js/../package.json',
    '/js/%2e%2e/package.json',
    '/js/..%5cpackage.json',
    '/js/%00',
    '/.git/config',
    '/js/',
    '/js',
    '/inexistente.js',
  ]) {
    const r = await llamar(ruta);
    assert.equal(r.status, 404, ruta);
  }
});

test('en producción: HSTS y cookie Secure', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-test-prod-'));
  const s = createServer({ dataDir: dir, appOrigin: 'https://gym.example', production: true });
  crearUsuario(s.db, 'fede', 'clave');
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  try {
    const url = `http://127.0.0.1:${s.address().port}`;
    const r = await fetch(url + '/index.html');
    assert.match(r.headers.get('strict-transport-security'), /max-age/);
    const e = await fetch(url + '/api/entrar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://gym.example' },
      body: JSON.stringify({ usuario: 'fede', clave: 'clave' }),
    });
    assert.equal(e.status, 200);
    assert.match(e.headers.get('set-cookie'), /Secure/);
  } finally {
    s.closeAllConnections();
    await new Promise((r) => s.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('existe la copia del día', () => {
  assert.ok(fs.existsSync(path.join(dataDir, 'copias', nombreCopia(new Date()))));
});

test('generarClave: 16 caracteres sin ambiguos', () => {
  const c = generarClave();
  assert.equal(c.length, 16);
  assert.doesNotMatch(c, /[0OIl1]/);
});

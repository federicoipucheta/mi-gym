import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeStates, canon, clone, hasOwnData, createApi, createSync, ApiError } from '../js/sync.js';
import { freshState, migrate } from '../js/state.js';

const EX = [
  { id: 'banca', name: 'Press de banca', group: 'Pecho', cues: [], errors: [], figure: null },
  { id: 'sentadilla', name: 'Sentadilla', group: 'Piernas', cues: [], errors: [], figure: null },
  { id: 'jalon', name: 'Jalón', group: 'Espalda', cues: [], errors: [], figure: null },
];

const set = (kg, reps, done = true) => ({ kg, reps, done });

function base() {
  const s = freshState(EX);
  s.plan[1] = ['banca', 'sentadilla'];
  s.days[1] = { name: 'Lunes', rev: 1, targets: {} };
  s.log['2026-12-14'] = { banca: [set(60, 8), set(60, 6)] };
  s.notes['2026-12-14'] = { banca: { text: 'Subir a 62,5', next: true, doneOn: null } };
  return s;
}

/* ---------- mergeStates ---------- */

test('mergeStates: sesiones nuevas de los dos lados se suman (log)', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  l.log['2026-12-21'] = { banca: [set(62.5, 8)] };
  r.log['2026-12-16'] = { jalon: [set(50, 10)] };
  const m = mergeStates(b, l, r);
  assert.deepEqual(Object.keys(m.log).sort(), ['2026-12-14', '2026-12-16', '2026-12-21']);
  assert.deepEqual(m.log['2026-12-21'].banca, [set(62.5, 8)]);
  assert.deepEqual(m.log['2026-12-16'].jalon, [set(50, 10)]);
});

test('mergeStates: el mismo día, ejercicios distintos en cada teléfono quedan los dos', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  l.log['2026-12-21'] = { banca: [set(62.5, 8)] };
  r.log['2026-12-21'] = { sentadilla: [set(80, 5)] };
  const m = mergeStates(b, l, r);
  assert.deepEqual(Object.keys(m.log['2026-12-21']).sort(), ['banca', 'sentadilla']);
});

test('mergeStates: misma entrada cambiada en los dos lados → gana lo local', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  l.log['2026-12-14'].banca[1].reps = 7;
  r.log['2026-12-14'].banca[1].reps = 5;
  assert.equal(mergeStates(b, l, r).log['2026-12-14'].banca[1].reps, 7);
});

test('mergeStates: si lo local no cambió, gana lo remoto', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  r.log['2026-12-14'].banca.push(set(60, 5));
  r.exercises.banca.rest = 120;
  r.plan[3] = ['jalon'];
  r.days[3] = { name: 'Miércoles', rev: 1, targets: {} };
  const m = mergeStates(b, l, r);
  assert.equal(m.log['2026-12-14'].banca.length, 3);
  assert.equal(m.exercises.banca.rest, 120);
  assert.deepEqual(m.plan[3], ['jalon']);
  assert.equal(m.days[3].name, 'Miércoles');
});

test('mergeStates: notas por fecha y ejercicio', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  l.notes['2026-12-21'] = { banca: { text: 'Molestia en el hombro', next: true, doneOn: null } };
  r.notes['2026-12-14'].banca.doneOn = '2026-12-21';        // cumplida en el otro teléfono
  r.notes['2026-12-16'] = { jalon: { text: 'Agarre más ancho', next: false, doneOn: null } };
  const m = mergeStates(b, l, r);
  assert.equal(m.notes['2026-12-14'].banca.doneOn, '2026-12-21');
  assert.equal(m.notes['2026-12-21'].banca.text, 'Molestia en el hombro');
  assert.equal(m.notes['2026-12-16'].jalon.text, 'Agarre más ancho');
});

test('mergeStates: plan y ejercicios, cada entrada por separado', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  l.plan[1] = ['sentadilla', 'banca'];                       // reordenado acá
  r.plan[1] = ['banca'];                                     // y quitado allá: gana lo local
  l.exercises.banca.step = 1.25;
  r.exercises.sentadilla.rest = 180;
  r.exercises['mi-remo'] = { id: 'mi-remo', name: 'Remo', group: 'Espalda', cues: [], errors: [], figure: null, rest: 90, step: 2.5, photoOk: null, photoBad: null, custom: true };
  const m = mergeStates(b, l, r);
  assert.deepEqual(m.plan[1], ['sentadilla', 'banca']);
  assert.equal(m.exercises.banca.step, 1.25);
  assert.equal(m.exercises.sentadilla.rest, 180);
  assert.equal(m.exercises['mi-remo'].name, 'Remo');
});

test('mergeStates: un borrado cuenta como cambio', () => {
  const b = base();
  b.exercises['mi-remo'] = { id: 'mi-remo', name: 'Remo', group: 'Espalda', custom: true };
  const l = clone(b);
  const r = clone(b);
  delete l.log['2026-12-14'].banca;                          // borrado acá, sin tocar allá
  delete l.log['2026-12-14'];
  delete r.notes['2026-12-14'];                              // borrado allá, sin tocar acá
  delete r.exercises['mi-remo'];
  const m = mergeStates(b, l, r);
  assert.equal(m.log['2026-12-14'], undefined);
  assert.equal(m.notes['2026-12-14'], undefined);
  assert.equal(m.exercises['mi-remo'], undefined);
});

test('mergeStates: borrado de un lado y cambio del otro → gana lo local', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  l.log['2026-12-14'].banca[0].kg = 65;                      // cambiado acá
  delete r.log['2026-12-14'];                                // borrado allá
  assert.equal(mergeStates(b, l, r).log['2026-12-14'].banca[0].kg, 65);

  const l2 = clone(b);
  const r2 = clone(b);
  delete l2.log['2026-12-14'];                               // borrado acá
  r2.log['2026-12-14'].banca[0].kg = 65;                     // cambiado allá
  assert.equal(mergeStates(b, l2, r2).log['2026-12-14'], undefined);
});

test('mergeStates: base vacía o null → se suma todo, en conflicto gana lo local', () => {
  const l = base();
  const r = base();
  r.log['2026-12-14'].banca[0].kg = 70;
  r.log['2026-11-30'] = { sentadilla: [set(80, 5)] };
  l.log['2026-12-21'] = { jalon: [set(50, 10)] };
  for (const b of [null, undefined, {}]) {
    const m = mergeStates(b, l, r);
    assert.equal(m.log['2026-12-14'].banca[0].kg, 60);
    assert.deepEqual(Object.keys(m.log).sort(), ['2026-11-30', '2026-12-14', '2026-12-21']);
  }
});

test('mergeStates: v y demo salen de lo local; no modifica los argumentos', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  r.demo = true;
  r.v = 9;
  r.log['2026-12-16'] = { jalon: [set(50, 10)] };
  const copies = [canon(b), canon(l), canon(r)];
  const m = mergeStates(b, l, r);
  assert.equal(m.demo, false);
  assert.equal(m.v, 1);
  assert.deepEqual([canon(b), canon(l), canon(r)], copies);
  m.log['2026-12-16'].jalon[0].kg = 1;                      // el resultado no comparte objetos
  assert.equal(r.log['2026-12-16'].jalon[0].kg, 50);
});

test('mergeStates: el resultado pasa migrate sin perder nada y queda igual', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  l.log['2026-12-21'] = { banca: [set(62.5, 8)] };
  r.log['2026-12-16'] = { jalon: [set(50, 10)] };
  const m = mergeStates(b, l, r);
  const migrated = migrate(clone(m), EX);
  assert.equal(canon(migrated), canon(m));
});

test('mergeStates: no pierde sesiones de ningún lado con muchas fechas', () => {
  const b = base();
  const l = clone(b);
  const r = clone(b);
  const dates = [];
  for (let i = 1; i <= 28; i++) {
    const d = `2026-11-${String(i).padStart(2, '0')}`;
    dates.push(d);
    (i % 2 ? l : r).log[d] = { banca: [set(50 + i, 8)] };
    if (i % 3 === 0) (i % 2 ? r : l).log[d] = { ...((i % 2 ? r : l).log[d] || {}), jalon: [set(40, 10)] };
  }
  const m = mergeStates(b, l, r);
  for (const d of dates) {
    for (const side of [l, r]) {
      for (const [id, sets] of Object.entries(side.log[d] || {})) assert.deepEqual(m.log[d][id], sets, `${d} ${id}`);
    }
  }
});

test('canon ignora el orden de las claves', () => {
  assert.equal(canon({ a: 1, b: { c: 2, d: [1, { e: 1, f: 2 }] } }), canon({ b: { d: [1, { f: 2, e: 1 }], c: 2 }, a: 1 }));
  assert.notEqual(canon([1, 2]), canon([2, 1]));
  assert.equal(canon(undefined), '');
});

test('hasOwnData: series, notas o ejercicios propios; la rutina y el ejemplo no cuentan', () => {
  const s = freshState(EX);
  s.plan[1] = ['banca'];
  s.days[1] = { name: 'x', rev: 1, targets: {} };
  assert.equal(hasOwnData(s), false);
  assert.equal(hasOwnData({ ...s, log: { '2026-12-21': { banca: [set(60, 8, false)] } } }), true);
  assert.equal(hasOwnData({ ...s, notes: { '2026-12-21': { banca: { text: 'x', next: true, doneOn: null } } } }), true);
  assert.equal(hasOwnData({ ...s, exercises: { ...s.exercises, 'mi-x': { custom: true } } }), true);
  assert.equal(hasOwnData({ ...base(), demo: true }), false);
});

/* ---------- Cliente y ciclo con un servidor falso ---------- */

/** Servidor en memoria que cumple el contrato de 13.3. */
function fakeServer() {
  const srv = { rev: 0, estado: null, user: 'fede', session: true, calls: [], online: true, puts: [], onPut: null };
  srv.fetch = async (url, opts = {}) => {
    const path = String(url).replace(/^.*api\//, '');
    const method = opts.method || 'GET';
    srv.calls.push(`${method} ${path}`);
    if (!srv.online) throw new TypeError('Failed to fetch');
    assert.equal(opts.credentials, 'same-origin');
    const body = opts.body ? JSON.parse(opts.body) : undefined;
    if (body !== undefined) assert.equal(opts.headers['Content-Type'], 'application/json');
    const reply = (status, data) => ({ status, json: async () => data });
    if (path === 'entrar') {
      if (body.usuario === 'fede' && body.clave === 'bien') { srv.session = true; return reply(200, { usuario: 'fede' }); }
      return reply(401, { error: 'Usuario o contraseña incorrectos.' });
    }
    if (path === 'salir') { srv.session = false; return reply(204); }
    if (!srv.session) return reply(401, { error: 'Tenés que entrar.' });
    if (path === 'yo') return reply(200, { usuario: srv.user });
    if (path === 'estado' && method === 'GET') return reply(200, { rev: srv.rev, estado: clone(srv.estado), actualizado: srv.rev ? '2026-12-21T10:00:00Z' : null });
    if (path === 'estado' && method === 'PUT') {
      if (srv.onPut) await srv.onPut(body);
      if (body.baseRev !== srv.rev) return reply(409, { rev: srv.rev, estado: clone(srv.estado), actualizado: '2026-12-21T10:00:00Z' });
      srv.estado = clone(body.estado);
      srv.rev += 1;
      srv.puts.push(body.baseRev);
      return reply(200, { rev: srv.rev, actualizado: '2026-12-21T10:00:00Z' });
    }
    return reply(404, { error: 'No encontrado' });
  };
  return srv;
}

/** Una "app" mínima alrededor del motor: estado vivo, meta guardada, adopt con migrate. */
function fakeApp(srv, { state = freshState(EX), meta = null } = {}) {
  const app = { state, meta: clone(meta), adopted: 0, unauthorized: 0, statuses: [] };
  app.sync = createSync({
    api: createApi({ fetch: srv.fetch, root: 'http://x/api/' }),
    storage: {
      saveMeta: async (m) => { app.meta = clone(m); },
      clearMeta: async () => { app.meta = null; },
    },
    getState: () => app.state,
    adopt: async (next) => { app.adopted += 1; app.state = migrate(next, EX); },
    onChange: (st) => app.statuses.push(st.kind),
    onUnauthorized: () => { app.unauthorized += 1; },
    isOnline: () => srv.online,
    setTimer: () => 0,
    clearTimer: () => {},
    warn: () => {},
  });
  app.sync.init(app.meta);
  return app;
}

test('createApi: entrar, clave mala y sin conexión', async () => {
  const srv = fakeServer();
  const api = createApi({ fetch: srv.fetch, root: 'http://x/api/' });
  assert.deepEqual(await api.login('fede', 'bien'), { usuario: 'fede' });
  await assert.rejects(api.login('fede', 'mal'), (e) => e instanceof ApiError && e.status === 401 && /incorrectos/.test(e.message));
  srv.online = false;
  await assert.rejects(api.getState(), (e) => e.status === 0);
});

test('primera entrada: servidor vacío → se sube lo del teléfono con baseRev 0', async () => {
  const srv = fakeServer();
  const app = fakeApp(srv);
  await app.sync.signIn('fede');
  await app.sync.syncNow();
  assert.deepEqual(srv.calls, ['GET estado', 'PUT estado', 'GET estado']);
  assert.deepEqual(srv.puts, [0]);
  assert.equal(app.meta.rev, 1);
  assert.equal(canon(app.meta.base), canon(app.state));
  assert.equal(app.sync.status().kind, 'ok');
  assert.equal(app.sync.hasPending(), false);
});

test('primera entrada: el servidor tiene datos y el teléfono no → se toma lo del servidor', async () => {
  const srv = fakeServer();
  srv.estado = base();
  srv.estado.exercises.banca.rest = 150;
  srv.rev = 7;
  const app = fakeApp(srv);
  await app.sync.signIn('fede');
  await app.sync.syncNow();
  assert.equal(app.state.exercises.banca.rest, 150);
  assert.deepEqual(app.state.log['2026-12-14'].banca, [set(60, 8), set(60, 6)]);
  assert.deepEqual(srv.puts, []);
  assert.equal(app.meta.rev, 7);
});

test('primera entrada: los dos tienen datos → se combinan con base vacía y se sube', async () => {
  const srv = fakeServer();
  srv.estado = base();
  srv.rev = 3;
  const local = base();
  local.log['2026-12-14'].banca[0].kg = 61;                  // conflicto: gana el teléfono
  local.log['2026-12-21'] = { jalon: [set(50, 10)] };
  const app = fakeApp(srv, { state: local });
  await app.sync.signIn('fede');
  await app.sync.syncNow();
  assert.deepEqual(srv.puts, [3]);
  assert.equal(srv.estado.log['2026-12-14'].banca[0].kg, 61);
  assert.ok(srv.estado.log['2026-12-21']);
});

test('409 → combina, aplica y vuelve a subir con la rev nueva sin perder sesiones', async () => {
  const srv = fakeServer();
  const agreed = base();
  srv.estado = clone(agreed);
  srv.estado.log['2026-12-16'] = { jalon: [set(50, 10)] };  // subido por el otro teléfono
  srv.rev = 5;
  const local = clone(agreed);
  local.log['2026-12-21'] = { banca: [set(62.5, 8)] };
  const app = fakeApp(srv, { state: local, meta: { usuario: 'fede', rev: 4, base: agreed } });
  await app.sync.syncNow();
  assert.deepEqual(srv.calls.slice(0, 2), ['PUT estado', 'PUT estado']);
  assert.deepEqual(srv.puts, [5]);
  assert.equal(srv.rev, 6);
  assert.ok(srv.estado.log['2026-12-16'].jalon);
  assert.ok(srv.estado.log['2026-12-21'].banca);
  assert.ok(app.state.log['2026-12-16'].jalon, 'lo del otro teléfono se ve en pantalla');
  assert.equal(app.adopted, 1);
  assert.equal(app.meta.rev, 6);
});

test('sin cambios locales: baja lo nuevo del servidor', async () => {
  const srv = fakeServer();
  const agreed = base();
  srv.estado = clone(agreed);
  srv.estado.notes['2026-12-16'] = { jalon: { text: 'Más ancho', next: true, doneOn: null } };
  srv.rev = 2;
  const app = fakeApp(srv, { state: clone(agreed), meta: { usuario: 'fede', rev: 1, base: agreed } });
  await app.sync.syncNow();
  assert.equal(app.state.notes['2026-12-16'].jalon.text, 'Más ancho');
  assert.deepEqual(srv.puts, []);
  assert.equal(app.meta.rev, 2);
});

test('cambio mientras sube → se vuelve a subir al terminar', async () => {
  const srv = fakeServer();
  const agreed = base();
  srv.estado = clone(agreed);
  srv.rev = 1;
  const app = fakeApp(srv, { state: clone(agreed), meta: { usuario: 'fede', rev: 1, base: agreed } });
  app.state.log['2026-12-21'] = { banca: [set(62.5, 8)] };
  let first = true;
  srv.onPut = async () => {
    if (!first) return;
    first = false;
    app.state.log['2026-12-21'].banca.push(set(62.5, 6));   // se marca otra serie durante el pedido
    app.sync.schedule();
  };
  await app.sync.syncNow();
  assert.deepEqual(srv.puts, [1, 2]);
  assert.equal(srv.estado.log['2026-12-21'].banca.length, 2);
  assert.equal(app.sync.hasPending(), false);
});

test('401 → sin sesión, avisa a la app y no toca lo del teléfono', async () => {
  const srv = fakeServer();
  srv.session = false;
  const local = base();
  const before = canon(local);
  const app = fakeApp(srv, { state: local, meta: { usuario: 'fede', rev: 1, base: freshState(EX) } });
  await app.sync.syncNow();
  assert.equal(app.unauthorized, 1);
  assert.equal(app.sync.status().kind, 'nosession');
  assert.equal(app.sync.isExpired(), true);
  assert.equal(canon(app.state), before);
  assert.ok(app.meta, 'la meta no se borra');
  srv.calls.length = 0;
  await app.sync.syncNow();
  assert.deepEqual(srv.calls, [], 'no insiste hasta que se entre de nuevo');
  srv.session = true;
  await app.sync.signIn('fede');
  await app.sync.syncNow();
  assert.equal(srv.estado.log['2026-12-14'].banca.length, 2);
});

test('sin conexión: queda pendiente y sube cuando vuelve', async () => {
  const srv = fakeServer();
  srv.estado = freshState(EX);
  srv.rev = 1;
  const app = fakeApp(srv, { state: base(), meta: { usuario: 'fede', rev: 1, base: freshState(EX) } });
  srv.online = false;
  await app.sync.syncNow();
  assert.equal(app.sync.status().kind, 'offline');
  assert.equal(app.sync.hasPending(), true);
  srv.online = true;
  await app.sync.syncNow();
  assert.equal(app.sync.status().kind, 'ok');
  assert.equal(srv.rev, 2);
});

test('el ejemplo nunca se sube; al salir vuelve lo real guardado aparte', async () => {
  const srv = fakeServer();
  const agreed = base();
  srv.estado = clone(agreed);
  srv.rev = 1;
  const real = clone(agreed);
  real.log['2026-12-21'] = { banca: [set(62.5, 8)] };        // pendiente de subir
  const app = fakeApp(srv, { state: real, meta: { usuario: 'fede', rev: 1, base: agreed } });
  await app.sync.holdForDemo(app.state);
  app.state = { ...freshState(EX), demo: true, log: { '2026-01-05': { banca: [set(1, 1)] } } };
  await app.sync.syncNow();
  assert.deepEqual(srv.calls, []);
  assert.equal(app.sync.status().kind, 'demo');
  assert.equal(app.sync.hasPending(), true, 'lo real guardado aparte sigue pendiente');
  app.state = migrate(app.sync.takeHeld(), EX);
  await app.sync.dropHeld();
  await app.sync.syncNow();
  assert.ok(srv.estado.log['2026-12-21']);
  assert.equal(srv.estado.log['2026-01-05'], undefined);
  assert.equal(srv.estado.demo, false);
});

test('servidor vacío con una rev guardada (perfil recreado): sube, no borra el teléfono', async () => {
  const srv = fakeServer();
  const local = base();
  const app = fakeApp(srv, { state: local, meta: { usuario: 'fede', rev: 9, base: clone(local) } });
  await app.sync.syncNow();
  assert.ok(app.state.log['2026-12-14'], 'lo del teléfono sigue');
  assert.ok(srv.estado.log['2026-12-14'], 'y se subió');
  assert.equal(srv.rev, 1);
});

test('servidor restaurado a una copia vieja: el teléfono no pierde lo posterior y lo vuelve a subir', async () => {
  const srv = fakeServer();
  const old = base();                                        // lo que tenía la copia
  srv.estado = clone(old);
  srv.rev = 3;
  const agreed = clone(old);                                 // lo último acordado antes de restaurar
  agreed.log['2026-12-21'] = { banca: [set(62.5, 8)] };
  agreed.notes = { '2026-12-21': { banca: { text: 'Subir a 65', next: true, doneOn: null } } };
  const app = fakeApp(srv, { state: clone(agreed), meta: { usuario: 'fede', rev: 7, base: clone(agreed) } });
  await app.sync.syncNow();
  assert.ok(app.state.log['2026-12-21'], 'la sesión posterior a la copia sigue en el teléfono');
  assert.ok(app.state.notes['2026-12-21'], 'y su comentario también');
  assert.ok(srv.estado.log['2026-12-21'], 'y se volvió a subir');
  assert.ok(srv.estado.log['2026-12-14'], 'lo de la copia sigue');
  assert.equal(srv.rev, 4);
});

test('signIn con otro usuario avisa que hay que borrar lo local; signOut cierra y olvida', async () => {
  const srv = fakeServer();
  const app = fakeApp(srv, { meta: { usuario: 'euge', rev: 2, base: null } });
  assert.deepEqual(await app.sync.signIn('fede'), { switched: true });
  assert.equal(app.meta.usuario, 'fede');
  assert.equal(app.meta.rev, null);
  assert.deepEqual(await app.sync.signIn('fede'), { switched: false });
  await app.sync.signOut();
  assert.equal(app.meta, null);
  assert.equal(srv.session, false);
  assert.equal(app.sync.user(), null);
  assert.equal(app.sync.status().kind, 'off');
});

test('stop corta un pedido en camino: lo que llega después no se aplica ni se guarda', async () => {
  const srv = fakeServer();
  const agreed = base();
  srv.estado = clone(agreed);
  srv.estado.log['2026-12-16'] = { jalon: [set(50, 10)] };
  srv.rev = 5;
  const local = clone(agreed);
  local.log['2026-12-21'] = { banca: [set(62.5, 8)] };
  const app = fakeApp(srv, { state: local, meta: { usuario: 'fede', rev: 4, base: agreed } });
  srv.onPut = async () => {
    app.sync.stop();                                         // se cerró sesión durante el pedido
    app.state = freshState(EX);                              // y se borró lo del teléfono
    app.meta = null;
  };
  await app.sync.syncNow();
  assert.equal(app.adopted, 0);
  assert.equal(app.meta, null);
  assert.equal(srv.rev, 5, 'no se subió el estado vacío');
  assert.equal(app.sync.status().kind, 'off');
});

test('error del servidor: queda el mensaje y no rompe', async () => {
  const srv = fakeServer();
  const app = fakeApp(srv, { state: base(), meta: { usuario: 'fede', rev: 0, base: null } });
  const real = srv.fetch;
  srv.fetch = async () => ({ status: 503, json: async () => ({ error: 'La base no responde.' }) });
  const app2 = fakeApp(srv, { state: base(), meta: { usuario: 'fede', rev: 0, base: null } });
  await app2.sync.syncNow();
  assert.equal(app2.sync.status().kind, 'error');
  assert.equal(app2.sync.status().message, 'La base no responde.');
  srv.fetch = real;
  await app.sync.syncNow();
  assert.equal(app.sync.status().kind, 'ok');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { GameManager } from '../server/game-manager.mjs';
import { games } from '../server/catalog.mjs';

test('el proceso sin conexiones se conserva cuatro horas con la configuración predeterminada', async () => {
  const manager = new GameManager();
  const idleMs = Number(process.env.GAME_IDLE_MS || 14400000);
  assert.equal(manager.idleMs, idleMs);
  manager.runtimes.set('bingo', { clients: 0, pending: 0, lastEmptyAt: 0 });
  await manager.collectIdle(idleMs - 1);
  assert.ok(manager.runtimes.has('bingo'));
  await manager.collectIdle(idleMs);
  assert.ok(!manager.runtimes.has('bingo'));
});

test('los cinco juegos usan puertos dinámicos privados y comparten el arranque por juego', async t => {
  const manager = new GameManager();
  t.after(() => manager.close());
  const endpoints = await Promise.all(games.map(game => manager.launch(game.id)));
  assert.equal(new Set(endpoints.map(endpoint => endpoint.origin)).size, games.length);
  for (const [index, endpoint] of endpoints.entries()) {
    assert.equal(new URL(endpoint.origin).hostname, '127.0.0.1');
    assert.equal((await fetch(endpoint.origin + '/health')).status, 200);
    const launches = await Promise.all(Array.from({ length: 10 }, () => manager.launch(games[index].id)));
    assert.ok(launches.every(launch => launch.socket === endpoint.socket));
  }
  assert.equal(manager.runtimes.size, games.length);
});

test('la retirada respeta las conexiones y un arranque simultáneo espera a que termine', async t => {
  const manager = new GameManager({ idleMs: 1000 });
  t.after(() => manager.close());
  const id = 'bingo';
  const client = await manager.launch(id, { reserve: true });
  const first = manager.runtimes.get(id);
  await manager.collectIdle(Date.now() + 2000);
  assert.equal(manager.runtimes.get(id), first);

  client.release();
  const retirement = manager.collectIdle(Date.now() + 2000);
  const reopened = manager.launch(id);
  await retirement;
  assert.equal(first.child.connected, false);
  assert.equal((await fetch((await reopened).origin + '/health')).status, 200);
  assert.notEqual(manager.runtimes.get(id), first);
});

test('una caída invalida el proceso y permite arrancar el juego de nuevo', async t => {
  const manager = new GameManager();
  t.after(() => manager.close());
  await manager.launch('bingo');
  const first = manager.runtimes.get('bingo');
  first.child.kill();
  await first.closed;
  assert.equal(manager.runtimes.has('bingo'), false);
  await manager.launch('bingo');
  assert.notEqual(manager.runtimes.get('bingo'), first);
  await manager.close();
  assert.equal(manager.runtimes.size, 0);
  await assert.rejects(manager.launch('bingo'), /no disponible/);
});

test('el centro se apaga con SIGTERM y un juego cierra al perder su canal IPC', { timeout: 10000 }, async t => {
  const center = fork(new URL('../server/index.mjs', import.meta.url), [], { env: { ...process.env, PORT: '0' }, execArgv: [] });
  t.after(() => { if (center.exitCode === null && center.signalCode === null) center.kill(); });
  const [{ port }] = await once(center, 'message');
  assert.equal((await fetch('http://127.0.0.1:' + port + '/api/games/bingo/launch', { method: 'POST' })).status, 200);
  // El hijo usa el mismo código que la aplicación, pero anuncia directamente su puerto a esta prueba.
  const child = fork(new URL('../games/bingo/server.mjs', import.meta.url), [], { execArgv: [] });
  t.after(() => { if (child.connected) child.disconnect(); });
  const [{ port: gamePort }] = await once(child, 'message');
  const url = 'http://127.0.0.1:' + gamePort + '/health';
  assert.equal((await fetch(url)).status, 200);
  child.disconnect();
  await once(child, 'exit');
  await assert.rejects(fetch(url));
  center.kill('SIGTERM');
  await once(center, 'exit');
  await delay(50);
  await assert.rejects(fetch('http://127.0.0.1:' + port + '/health'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GameHub as Domino } from '../games/domino/domain/hub.mjs';
import { GameHub as Colors } from '../games/four-colors/domain/hub.mjs';
import { GameHub as Parchis } from '../games/parchis/domain/hub.mjs';
import { GameHub as Imperio } from '../games/imperio-urbano/domain/hub.mjs';
import { GameHub as Template } from '../templates/game/domain/hub.mjs';
import { BingoGame } from '../games/bingo/domain/game.mjs';
import { readRoomIdleMs } from '../server/inactivity.mjs';

const hour = 3600000;
const customRoomIdleMs = readRoomIdleMs('900000');
const config = id => readFile(new URL(`../games/${id}/game.json`, import.meta.url), 'utf8').then(JSON.parse);
const template = { title: 'Prueba', avatars: ['avatar'], rooms: true, minPlayers: 1, maxPlayers: 40 };
const hubs = [
  ['Dominó', Domino, await config('domino')],
  ['4 Colors', Colors, await config('four-colors')],
  ['Parchís', Parchis, await config('parchis')],
  ['Imperio Urbano', Imperio, await config('imperio-urbano')],
  ['Plantilla', Template, template],
];

test('la caducidad de sala se configura en milisegundos enteros positivos', () => {
  assert.equal(customRoomIdleMs, 900000);
  for (const invalid of ['', '0', '-1', '1.5', 'Infinity', 'quince minutos']) {
    assert.equal(readRoomIdleMs(invalid), hour);
  }
});

for (const [name, Hub, config] of hubs) test(name + ': respeta el plazo de sala configurado', () => {
  let now = 0;
  const hub = new Hub(config, { now: () => now, roomIdleMs: customRoomIdleMs });
  const [roomId] = hub.rooms.keys();
  now = customRoomIdleMs - 1;
  hub.collectRooms();
  assert.ok(hub.rooms.has(roomId));
  now++;
  hub.collectRooms();
  assert.ok(!hub.rooms.has(roomId));
});

for (const [name, Hub, config] of hubs) test(name + ': caducidad por sala y cierre desde el selector', () => {
  let now = 0;
  const hub = new Hub(config, { now: () => now });
  const [roomId] = hub.rooms.keys();
  hub.connect('tv', { role: 'tv', roomId });
  hub.connect('visitor', { role: 'guest', roomId });
  const first = hub.connect('phone', { role: 'player', roomId });
  hub.action('phone', 'profile', { name: 'Persona', avatar: 0 });
  assert.equal(hub.view('visitor').room.count, 1);
  assert.throws(() => hub.action('phone', 'close-room', { roundId: hub.view('phone').roundId }));
  hub.detach('phone');
  now += hour - 1;
  hub.collectRooms();
  assert.ok(hub.rooms.has(roomId));
  hub.connect('phone', { role: 'player', roomId, token: first.token });
  now += hour;
  hub.collectRooms();
  assert.ok(hub.rooms.has(roomId));
  hub.detach('phone');
  now += hour;
  hub.collectRooms();
  assert.ok(!hub.rooms.has(roomId));
  assert.equal(hub.view('tv').room, null);
  assert.equal(hub.view('visitor').room, null);
  assert.throws(() => hub.connect('old', { role: 'player', roomId, token: first.token }), { code: 'ROOM_NOT_FOUND' });

  const [next] = hub.rooms.keys();
  hub.connect('visitor', { role: 'guest', roomId: next });
  hub.connect('phone', { role: 'player', roomId: next });
  hub.connect('lobby', { role: 'guest' });
  const { roomId: other } = hub.action('lobby', 'create-room');
  hub.connect('other-phone', { role: 'player', roomId: other });
  assert.throws(() => hub.action('visitor', 'close-room', { roundId: 'stale' }), { code: 'STALE_ROUND' });
  hub.action('visitor', 'close-room', { roundId: hub.view('visitor').roundId });
  assert.equal(hub.view('phone').role, 'guest');
  assert.equal(hub.view('phone').room, null);
  assert.equal(hub.rooms.size, 1);
  assert.equal(hub.view('other-phone').room.id, other);
  assert.equal(hub.view('other-phone').room.count, 1);
});

test('la plantilla sin selector repone su sesión única al cerrarla', () => {
  const hub = new Template({ ...template, rooms: false });
  hub.connect('visitor', { role: 'guest' });
  const before = hub.view('visitor').roundId;
  hub.action('visitor', 'close-room', { roundId: before });
  assert.notEqual(hub.view('visitor').roundId, before);
  assert.equal(hub.view('visitor').room.id, 'main');
  assert.equal(hub.view('visitor').room.count, 0);
});

for (const roomIdleMs of [undefined, customRoomIdleMs]) test(`Bingo reinicia su sala única e invalida sesiones con el plazo de ${roomIdleMs ?? hour} ms`, async () => {
  let now = 0;
  const tickets = JSON.parse(await readFile(new URL('../games/bingo/data/tickets.json', import.meta.url), 'utf8'));
  const bingo = new BingoGame({ tickets: tickets.slice(0, 5), now: () => now, roomIdleMs });
  bingo.connect('tv', { role: 'tv' });
  const { token } = bingo.connect('phone', { role: 'player' });
  bingo.action('phone', 'profile', { name: 'Persona', avatar: 0 });
  bingo.detach('phone');
  now = (roomIdleMs ?? hour) - 1;
  bingo.collectRoom();
  assert.equal(bingo.view('tv').count, 1);
  now++;
  bingo.collectRoom();
  assert.equal(bingo.view('tv').role, 'guest');
  assert.equal(bingo.view('tv').count, 0);
  assert.throws(() => bingo.connect('phone', { role: 'player', token }), { code: 'SESSION_EXPIRED' });
  bingo.connect('phone', { role: 'player' });
  bingo.action('tv', 'close-room', { roundId: bingo.view('tv').roundId });
  assert.equal(bingo.view('phone').role, 'guest');
  assert.equal(bingo.view('tv').maxPlayers, 40);
});

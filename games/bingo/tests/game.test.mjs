import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { BingoGame } from '../domain/game.mjs';
import { validateTicket, seededRandom } from '../domain/tickets.mjs';

const storedTickets = JSON.parse(await readFile(new URL('../data/tickets.json', import.meta.url), 'utf8'));
const catalog = storedTickets.slice(0, 250);
function setup(count = 2) {
  let timer, delay;
  const revoked = [];
  const game = new BingoGame({ tickets: catalog, random: seededRandom(42), schedule: (callback, ms) => { timer = callback; delay = ms; return 1; }, unschedule: () => { timer = null; }, revoke: id => revoked.push(id) });
  game.connect('tv', { role: 'tv' });
  const sessions = [];
  for (let i = 0; i < count; i++) {
    sessions.push(game.connect(`p${i}`, { role: 'player' }));
    game.action(`p${i}`, 'profile', { name: `Jugador ${i}`, avatar: i % 20 });
  }
  return { game, sessions, revoked, get delay() { return delay; }, draw() { const callback = timer; timer = null; callback(); }, turn() { return { roundId: game.roundId, turn: game.called.length }; } };
}
function markAll(fixture, client) {
  const me = fixture.game.view(client).me;
  me.cards.forEach((card, index) => card.filter(n => n && fixture.game.called.includes(n) && !me.marks[index].includes(n)).forEach(number => fixture.game.action(client, 'mark', { ...fixture.turn(), card: index, number })));
}
function completeTurn(fixture, client) {
  const { game } = fixture;
  const me = game.view(client).me;
  if (game.pendingNumbers(me)) markAll(fixture, client);
  else game.action(client, 'continue', fixture.turn());
}
test('el catálogo del juego conserva los 10.000 cartones planos, válidos y únicos', () => {
  assert.equal(storedTickets.length, 10000);
  assert.equal(new Set(storedTickets.map(ticket => ticket.join(','))).size, 10000);
  assert.ok(storedTickets.every(validateTicket));
});
test('la sala empieza con 3 cartones y no permite iniciar sin jugadores', () => {
  const { game } = setup(0);
  assert.equal(game.settings.cardsPerPlayer, 3);
  assert.throws(() => game.action('tv', 'start'));
  assert.throws(() => game.action('tv', 'settings', { cardsPerPlayer: 6 }));
  assert.throws(() => game.action('tv', 'settings', { cardsPerPlayer: 0 }));
});
test('la extracción dura cinco segundos y publica el mismo reloj para todas las pantallas',()=>{
  let scheduled,now=800;
  const game=new BingoGame({tickets:catalog,now:()=>now,schedule:(callback,ms)=>{scheduled={callback,ms};return 1;}});
  game.connect('tv',{role:'tv'});game.connect('p',{role:'player'});game.action('p','profile',{name:'Andrés',avatar:0});
  game.action('tv','start');
  assert.equal(scheduled.ms,5000);assert.equal(game.view('tv').drawDurationMs,5000);
  assert.equal(game.view('tv').drawEndsAt,game.view('p').drawEndsAt);
  assert.equal(game.view('tv').drawRemainingMs,5000);
  now+=2000;game.connect('tv-late',{role:'tv'});
  assert.equal(game.view('tv-late').drawRemainingMs,3000);
  now+=3000;
  assert.equal(game.view('tv').drawRemainingMs,0);
  assert.equal(game.phase,'drawing');assert.equal(game.current,null);
  scheduled.callback();assert.equal(game.phase,'marking');assert.ok(game.current>=1&&game.current<=90);
  assert.equal(game.view('tv').drawRemainingMs,null);
});
test('nombre único sin diferencias de mayúsculas, entre 3 y 40 caracteres', () => {
  const { game } = setup();
  for (const name of ['a', '   ', ' Al ', '\tAl\u00a0', 'x'.repeat(41), 'Juga\u0000dor']) assert.throws(() => game.action('p0', 'profile', { name, avatar: 0 }));
  assert.throws(() => game.action('p0', 'profile', { name: ' jugador  1 ', avatar: 1 }));
  game.action('p0', 'profile', { name: '  Ana\t', avatar: 1 });
  assert.equal(game.view('p0').me.name, 'Ana');
  assert.equal(game.view('tv').players.find(player => player.id === game.view('p0').me.id).name, 'Ana');
  assert.throws(() => game.action('p1', 'profile', { name: '\u00a0 ANA ', avatar: 1 }), /ya está en uso/);
  game.action('p0', 'profile', { name: `  ${'x'.repeat(40)}  `, avatar: 1 });
  assert.equal(game.view('p0').me.name, 'x'.repeat(40));
  game.action('p0', 'profile', { name: '<María>', avatar: 1 });
  assert.equal(game.view('p0').me.name, '<María>');
});
test('reparte cartones únicos, no expone cartones ni tokens de otros jugadores', () => {
  const { game } = setup(40); game.action('tv', 'settings', { cardsPerPlayer: 5 }); game.action('tv', 'start');
  const cards = [...game.players.values()].flatMap(player => player.cards);
  assert.equal(new Set(cards.map(card => card.join(','))).size, 200);
  assert.equal(game.view('tv').me, null);
  assert.ok(game.view('p0').players.every(player => !('cards' in player) && !('token' in player)));
  assert.equal(game.view('p0').me.cards.length, 5);
  assert.throws(() => game.action('p0', 'cancel'));
  assert.throws(() => game.action('p0', 'settings', { cardsPerPlayer: 1 }));
});
test('no acepta números antes de la bola ni turnos atrasados', () => {
  const f = setup(1); f.game.action('tv', 'start');
  assert.throws(() => f.game.action('p0', 'mark', { ...f.turn(), card: 0, number: 1 }));
  f.draw();
  assert.throws(() => f.game.action('p0', 'continue', { roundId: 'anterior', turn: 1 }));
  const me = f.game.view('p0').me;
  const notCalled = me.cards[0].find(n => n && n !== f.game.current);
  assert.throws(() => f.game.action('p0', 'mark', { ...f.turn(), card: 0, number: notCalled }));
});
test('la barrera espera a todos y excluye a desconectados', () => {
  const f = setup(); f.game.action('tv', 'start'); f.draw(); completeTurn(f, 'p0');
  assert.equal(f.game.phase, 'marking');
  f.game.detach('p1'); assert.equal(f.game.phase, 'drawing');
});
test('si no queda nadie conectado la partida permanece pausada', () => {
  const f = setup(); f.game.action('tv', 'start'); f.draw();
  f.game.detach('p0'); f.game.detach('p1'); assert.equal(f.game.phase, 'marking');
  f.game.connect('new', { role: 'player', token: f.sessions[0].token });
  assert.deepEqual(f.game.view('new').me.cards, f.game.players.get(f.sessions[0].playerId).cards);
});
test('un perfil confirmado recibe cartones aunque se desconecte antes de empezar', () => {
  const f = setup(), session = f.sessions[1];
  f.game.detach('p1');
  f.game.connect('draft', { role: 'player' });
  f.game.action('tv', 'start');
  const dealt = f.game.players.get(session.playerId).cards.map(card => [...card]);
  assert.equal(dealt.length, 3);
  assert.equal(f.game.view('draft').me.playing, false);
  assert.deepEqual(f.game.view('draft').me.cards, []);

  const fromCard = dealt[0].find(Boolean);
  f.game.bag = [fromCard];
  f.draw();
  f.game.connect('returning', { role: 'player', token: session.token });
  assert.equal(f.game.view('returning').me.playing, true);
  assert.deepEqual(f.game.view('returning').me.cards, dealt);
  assert.throws(() => f.game.action('returning', 'continue', f.turn()), /números por marcar/);
  markAll(f, 'returning');
  assert.ok(f.game.view('returning').me.marks[0].includes(fromCard));
});
test('no continúa mientras falten números por marcar en cualquier cartón', () => {
  const f = setup(1); f.game.action('tv', 'start');
  const me = f.game.view('p0').me;
  const number = me.cards[0].find(n => n && me.cards[1].includes(n));
  assert.ok(number);
  f.game.bag = [90, number]; f.draw();
  assert.throws(() => f.game.action('p0', 'continue', f.turn()));
  f.game.action('p0', 'mark', { ...f.turn(), card: 0, number });
  assert.equal(f.game.phase, 'marking');
  assert.equal(f.game.view('tv').players[0].bestMarked, 1);
  markAll(f, 'p0');
  assert.equal(f.game.phase, 'drawing');
  assert.equal(f.game.view('tv').players[0].bestMarked, 1, 'No se suman marcas de cartones empatados');
});
test('una bola ajena a todos los cartones conserva la confirmación manual', () => {
  const f = setup(1); f.game.action('tv', 'start');
  const number = f.game.bag.find(n => f.game.view('p0').me.cards.every(card => !card.includes(n)));
  f.game.bag = [90, number]; f.draw();
  assert.equal(f.game.phase, 'marking');
  assert.equal(f.game.view('p0').me.continued, false);
  f.game.action('p0', 'continue', f.turn());
  assert.equal(f.game.phase, 'drawing');
});
test('las nuevas líneas se agrupan tras la última marca, pausan todas las TV y no se repiten', () => {
  const f = setup(); f.game.connect('tv2', { role: 'tv' }); f.game.action('tv', 'start');
  const players = [...f.game.players.values()];
  const first = players[0].cards[0];
  const second = players[1].cards[0];
  const number = first.find(n => n && second.includes(n));
  assert.ok(number);
  const rowOf = card => {
    const start = Math.floor(card.indexOf(number) / 9) * 9;
    return card.slice(start, start + 9);
  };
  f.game.called = [...new Set([first, second].flatMap(rowOf).filter(n => n && n !== number))];
  for (const player of players) player.marks = player.cards.map(card => card.filter(n => n && f.game.called.includes(n)));
  const next = f.game.bag.find(n => n !== number && !f.game.called.includes(n));
  f.game.bag = [1, next, number]; f.draw();
  markAll(f, 'p0');
  assert.equal(f.game.phase, 'marking');
  assert.deepEqual(f.game.view('tv').linePlayers, []);
  markAll(f, 'p1');
  assert.equal(f.game.phase, 'line');
  assert.equal(f.delay, 5000);
  assert.deepEqual(f.game.view('tv').linePlayers, players.map(player => player.id));
  assert.deepEqual(f.game.view('tv2').linePlayers, f.game.view('tv').linePlayers);
  assert.equal(f.game.current, number);
  assert.equal(f.game.bag.at(-1), next);
  assert.throws(() => f.game.action('p1', 'continue', f.turn()));
  f.draw(); assert.equal(f.game.phase, 'drawing'); assert.deepEqual(f.game.view('tv').linePlayers, []);
  f.draw(); assert.equal(f.game.current, next);
  for (const client of ['p0', 'p1']) completeTurn(f, client);
  assert.equal(f.game.phase, 'drawing');
});
test('recuperación con confirmación invalida token y conexión anteriores', () => {
  const f = setup(1), session = f.sessions[0];
  f.game.connect('guest', { role: 'guest' });
  assert.throws(() => f.game.connect('guest', { role: 'player', claimPlayerId: session.playerId }), error => error.code === 'CONFIRM_TAKEOVER');
  const recovered = f.game.connect('guest', { role: 'player', claimPlayerId: session.playerId, force: true });
  assert.deepEqual(f.revoked, ['p0']); assert.notEqual(recovered.token, session.token);
  assert.throws(() => f.game.connect('other', { role: 'player', token: session.token }), error => error.code === 'SESSION_EXPIRED');
  f.game.detach('p0'); assert.equal(f.game.view('guest').me.id, session.playerId);
});
test('dos televisiones comparten configuración y un jugador pendiente no inicia', () => {
  const f = setup(0); f.game.connect('tv2', { role: 'tv' }); f.game.connect('draft', { role: 'player' });
  assert.throws(() => f.game.action('tv2', 'start'));
  f.game.action('tv2', 'settings', { cardsPerPlayer: 2, effects: false });
  assert.deepEqual(f.game.view('tv').settings, { cardsPerPlayer: 2, effects: false });
  f.game.detach('draft'); assert.equal(f.game.players.size, 0);
});
test('recargar con un token activo también rota la credencial del dispositivo anterior', () => {
  const f = setup(1); const old = f.sessions[0];
  const next = f.game.connect('reload', { role: 'player', token: old.token });
  assert.notEqual(next.token, old.token); assert.deepEqual(f.revoked, ['p0']);
  assert.throws(() => f.game.connect('stale', { role: 'player', token: old.token }), error => error.code === 'SESSION_EXPIRED');
});
test('bingo simultáneo espera la barrera, pasa a resultados sin anunciar línea y conserva las victorias', () => {
  const f = setup(); f.game.action('tv', 'start');
  // Forzamos una última bola común, conservando cartones válidos del catálogo.
  const players = [...f.game.players.values()];
  const number = players[0].cards[0].find(n => n && players[1].cards[0].includes(n));
  assert.ok(number);
  for (const player of players) player.marks = player.cards.map((card, i) => i === 0 ? card.filter(n => n && n !== number) : []);
  f.game.bag = [number]; f.draw();
  markAll(f, 'p0'); assert.equal(f.game.phase, 'marking');
  markAll(f, 'p1'); assert.deepEqual(f.game.view('tv').linePlayers, []);
  assert.equal(f.game.phase, 'results'); assert.equal(f.game.winners.length, 2); assert.ok(players.every(player => player.wins === 1));
  f.game.action('tv', 'restart'); assert.equal(f.game.phase, 'drawing'); assert.ok(players.every(player => player.wins === 1));
});
test('cancelar borra todos los datos y cancela la animación pendiente', () => {
  const f = setup(); f.game.action('tv', 'start'); f.game.action('tv', 'cancel');
  assert.equal(f.game.phase, 'lobby'); assert.equal(f.game.players.size, 0); assert.equal(f.game.view('p0').role, 'guest');
  assert.throws(() => f.draw());
});
test('volver a selección al terminar reinicia también las TV y lo recibe todo el mundo',()=>{
  const f=setup(2);f.game.connect('tv2',{role:'tv'});
  assert.throws(()=>f.game.action('tv','reset'));
  f.game.action('tv','start');assert.throws(()=>f.game.action('p0','reset'));
  f.game.finish([...f.game.players.values()].slice(0,1));
  f.game.action('tv2','reset');
  for(const id of ['tv','tv2','p0','p1']){
    const state=f.game.view(id);assert.equal(state.role,'guest');assert.equal(state.phase,'lobby');assert.equal(state.me,null);assert.equal(state.players.length,0);assert.equal(state.called.length,0);
  }
});
test('partida completa: no repite bolas y termina con ganador verificable', () => {
  const f = setup(3); f.game.action('tv', 'start');
  let turns = 0;
  while (f.game.phase !== 'results' && turns++ < 90) {
    if (f.game.phase === 'line') f.draw();
    f.draw();
    for (let i = 0; i < 3; i++) completeTurn(f, `p${i}`);
  }
  assert.equal(f.game.phase, 'results'); assert.ok(f.game.winners.length > 0);
  assert.equal(new Set(f.game.called).size, f.game.called.length);
  for (const id of f.game.winners) assert.ok(f.game.players.get(id).cards.some(card => card.filter(Boolean).every(n => f.game.called.includes(n))));
});

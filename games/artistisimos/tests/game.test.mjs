import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../game.json' with {type: 'json'};
import words from '../data/words.json' with {type: 'json'};
import {GameHub} from '../domain/hub.mjs';
import {createRules, normalizeGuess} from '../domain/game.mjs';

function setup(names = ['Alicia', 'Borja', 'Celia'], rounds = 1) {
  let now = 1000;
  const messages = [];
  const hub = new GameHub(config, {
    now: () => now,
    notify: (client, message) => messages.push({client, message}),
    rules: createRules({random: limit => limit - 1}),
  });
  const roomId = [...hub.rooms.keys()][0];
  hub.connect('tv', {role: 'tv', roomId});
  const participants = names.map(name => {
    const session = hub.connect(name, {role: 'player', roomId});
    hub.action(name, 'profile', {name, avatar: 0});
    return session;
  });
  const view = (client = 'tv') => hub.view(client);
  const action = (client, type, payload = {}) => {
    const state = view(client);
    const gameFields = state.game ? {turn: state.game.turn} : {};
    return hub.action(client, type, {roundId: state.roundId, ...gameFields, ...payload});
  };
  const advance = elapsed => { now += elapsed; hub.tick(); };
  action('tv', 'settings', {rounds});
  return {hub, roomId, action, advance, view, participants, messages};
}

test('el vocabulario tiene formato válido y carece de duplicados al normalizar', () => {
  assert.ok(words.length >= 400);
  assert.equal(new Set(words.map(normalizeGuess)).size, words.length);
  assert.ok(words.every(word => /^[\p{L}]+(?: [\p{L}]+)*$/u.test(word) && word.length <= 32));
  assert.equal(normalizeGuess('  ¡ÁRBOL   de  NAVIDÁD!  '), 'arbol de navidad');
});

test('mínimo de dos jugadores y configuración de rondas validada en servidor', () => {
  const {action} = setup(['Alicia']);
  assert.throws(() => action('tv', 'start'), /2 participantes/);
  assert.throws(() => action('tv', 'settings', {rounds: 6}), /entre 1 y 5/);
});

test('opciones y solución privadas, reloj del servidor, pistas y puntuación por rapidez', () => {
  const {action, advance, view, participants} = setup();
  const [artist, first, second] = participants.map(player => player.playerId);
  action('tv', 'start');
  const options = view('Alicia').me.privateData.options;
  assert.equal(new Set(options).size, 3);
  assert.deepEqual(view('Borja').me.privateData, {});
  assert.throws(() => action('Borja', 'choose-word', {index: 0}), {code: 'FORBIDDEN'});
  const word = options[0];
  action('Alicia', 'choose-word', {index: 0});
  assert.equal(view('Alicia').me.privateData.word, word);
  assert.equal(view().game.answer, null);
  assert.equal(view().game.mask.join(''), '');
  assert.equal(view().game.deadline - view().serverNow, 100000);
  action('Borja', 'guess', {text: 'respuesta inventada'});
  assert.equal(view().game.chat[0].text, 'respuesta inventada');
  assert.throws(() => action('Borja', 'guess', {text: word}), /Espera/);
  advance(25000);
  assert.equal(view().game.mask.filter(Boolean).length, 1);
  action('Borja', 'guess', {text: normalizeGuess(word).toUpperCase()});
  assert.equal(view().game.scores[first], 48);
  assert.equal(view().game.scores[artist], 12);
  assert.equal(view().game.chat.at(-1).text, undefined);
  assert.throws(() => action('Borja', 'guess', {text: word}), /Ya has acertado/);
  advance(25000);
  action('Celia', 'guess', {text: word});
  assert.deepEqual(view().game.scores, {[artist]: 21, [first]: 48, [second]: 35});
  assert.equal(view().game.answer, word);
  assert.equal(view().game.stage, 'reveal');
});

test('valida trazos, envía deltas solo en la sala y recupera la pizarra por instantánea', () => {
  const {hub, roomId, action, view, participants, messages} = setup();
  hub.connect('other', {role: 'guest'});
  const otherRoom = hub.action('other', 'create-room').roomId;
  hub.connect('other', {role: 'tv', roomId: otherRoom});
  hub.connect('guest', {role: 'guest', roomId});
  action('tv', 'start');
  action('Alicia', 'choose-word', {index: 0});
  const stroke = {color: 0, width: 7, points: [0, 0, 500, 300]};
  assert.throws(() => action('Celia', 'ink', stroke), {code: 'FORBIDDEN'});
  assert.throws(() => action('Celia', 'board-format', {format: 'wide'}), {code: 'FORBIDDEN'});
  assert.throws(() => action('Alicia', 'board-format', {format: 'unknown'}), /Formato/);
  action('Alicia', 'board-format', {format: 'portrait'});
  assert.equal(view().game.format, 'portrait');
  assert.throws(() => action('Alicia', 'ink', {...stroke, color: -1}), /Herramienta/);
  assert.throws(() => action('Alicia', 'ink', {...stroke, width: 26}), /Herramienta/);
  assert.throws(() => action('Alicia', 'ink', {...stroke, points: [1, -3]}), /Trazo inválido/);
  assert.throws(() => action('Alicia', 'ink', {...stroke, turn: 2}), {code: 'STALE_TURN'});
  messages.length = 0;
  action('Alicia', 'ink', stroke);
  assert.deepEqual(messages.map(entry => entry.client).sort(), ['Alicia', 'tv']);
  assert.equal(view('Borja').drawing, undefined);
  assert.ok(messages.every(entry => entry.message.type === 'drawing' && entry.message.revision === 1));
  assert.equal(view('guest').game, null);
  const snapshot = {revision: 1, batches: [[0, 7, [-300, -400, 0, -160]]]};
  assert.deepEqual(view().drawing, snapshot);
  action('Alicia', 'board-format', {format: 'wide'});
  assert.equal(view().game.format, 'wide');
  assert.equal(view().game.boardScale, 540 / 807);
  assert.deepEqual(view().drawing, snapshot);
  const token = participants[0].token;
  hub.detach('Alicia');
  hub.connect('mobile', {role: 'player', roomId, token});
  assert.deepEqual(view('mobile').drawing, snapshot);
  assert.equal(view('mobile').me.privateData.word, words[0]);
  assert.equal(view('mobile').game.format, 'wide');
  action('mobile', 'clear');
  assert.deepEqual(view().drawing, {revision: 2, batches: []});
});

test('cada jugador dibuja por ronda, los turnos expiran solos y la revancha mantiene los resultados', () => {
  const {action, advance, view, participants} = setup(['Alicia', 'Borja'], 2);
  const [first, second] = participants.map(player => player.playerId);
  action('tv', 'start');
  const used = new Set();
  for (const [index, artistName] of ['Alicia', 'Borja', 'Alicia', 'Borja'].entries()) {
    assert.equal(view().game.artistId, artistName === 'Alicia' ? first : second);
    assert.equal(view().game.round, Math.floor(index / 2) + 1);
    const secret = view(artistName).me.privateData.options[0];
    assert.ok(!used.has(secret));
    used.add(secret);
    advance(15000);
    if (index === 0) {
      action('Borja', 'guess', {text: secret});
    } else {
      advance(100000);
    }
    assert.equal(view().game.answer, secret);
    advance(4500);
  }
  assert.equal(view().phase, 'results');
  assert.deepEqual(view().result.winners, [second]);
  assert.deepEqual(view().players.map(player => [player.wins, player.score]), [[0, 30], [1, 60]]);
  const roundId = view().roundId;
  action('tv', 'restart');
  assert.notEqual(view().roundId, roundId);
  assert.deepEqual(view().players.map(player => player.wins), [0, 1]);
  assert.ok(Object.values(view().game.scores).every(points => points === 0));
});

test('una partida grande vuelve a ofrecer opciones libres sin repetir palabras dibujadas', () => {
  const roster = Array.from({length: 40}, (_, index) => ({id: String(index)}));
  const rules = createRules({random: limit => limit - 1});
  const match = rules.start({players: roster, settings: {rounds: 5}, now: 0});
  const used = new Set();
  for (let turn = 0; turn < 200; turn++) {
    assert.equal(new Set(match.options).size, 3);
    assert.ok(match.options.every(word => !used.has(word)));
    rules.tick(match, match.publicData.deadline);
    used.add(match.word);
    rules.tick(match, match.publicData.deadline);
    rules.tick(match, match.publicData.deadline);
  }
  assert.equal(used.size, 200);
});

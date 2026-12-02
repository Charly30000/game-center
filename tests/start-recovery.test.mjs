import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GameHub as Domino} from '../games/domino/domain/hub.mjs';
import {GameHub as FourColors} from '../games/four-colors/domain/hub.mjs';
import {GameHub as Parchis} from '../games/parchis/domain/hub.mjs';
import {GameHub as ImperioUrbano} from '../games/imperio-urbano/domain/hub.mjs';

for (const [id, GameHub] of [['domino', Domino], ['four-colors', FourColors], ['parchis', Parchis], ['imperio-urbano', ImperioUrbano]]) {
  const config = JSON.parse(await readFile(new URL(`../games/${id}/game.json`, import.meta.url)));
  test(`${id} conserva en el reparto a los perfiles confirmados sin conexión`, () => {
    let now = 100_000;
    const hub = new GameHub(config, {now: () => now});
    const [room] = hub.rooms.values();
    const connect = (clientId, payload) => hub.connect(clientId, {...payload, roomId: room.id});
    const action = (clientId, type, payload) => hub.action(clientId, type, {roundId: room.roundId, ...payload});
    connect('tv', {role: 'tv'});
    const offline = connect('old', {role: 'player'});
    const online = connect('live', {role: 'player'});
    const draft = connect('draft', {role: 'player'});
    action('old', 'profile', {name: 'Desconectado', avatar: 0});
    action('live', 'profile', {name: 'Conectado', avatar: 1});
    hub.detach('old');
    hub.detach('live');
    assert.throws(() => action('tv', 'start'), /conectad/);
    connect('live', {role: 'player', token: online.token});
    now += 2 * 60 * 60 * 1000;

    action('tv', 'start');
    const participants = () => hub.view('tv').players.filter(player => player.playing).map(player => player.id);
    assert.deepEqual(participants(), [offline.playerId, online.playerId]);
    assert.equal(hub.view('draft').me.playing, false);
    assert.ok(!participants().includes(draft.playerId));

    const recovered = connect('recovered', {role: 'player', token: offline.token});
    assert.equal(recovered.playerId, offline.playerId);
    assert.equal(hub.view('recovered').me.playing, true);
    const original = hub.view('recovered').me.privateData;
    if (id === 'domino' || id === 'four-colors') assert.equal(original.hand.length, 7);
    hub.detach('recovered');
    const manually = connect('manual', {role: 'player', claimPlayerId: offline.playerId});
    assert.equal(manually.playerId, offline.playerId);
    assert.deepEqual(hub.view('manual').me.privateData, original);

    hub.detach('manual');
    room.phase = 'results';
    now += 2 * 60 * 60 * 1000;
    action('tv', 'restart');
    assert.deepEqual(participants(), [offline.playerId, online.playerId]);
    connect('again', {role: 'player', token: manually.token});
    assert.equal(hub.view('again').me.playing, true);
  });
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {hostGames, makeHostGame} from './fixtures/host-games.mjs';

for (const spec of hostGames) {
  test(`${spec[0]} conserva el asiento del anfitrión al alternar y al recuperar la conexión`, async () => {
    const {hub, roomId, finish} = await makeHostGame(spec, {now:()=>1});
    const enter = (id, payload) => hub.connect(id, {roomId, ...payload});
    const action = (id, type, payload) => hub.action(id, type, {roundId:hub.view(id).roundId, ...payload});
    const switchView = (id, mode) => action(id, 'switch-host-view', {mode});

    let host = 'host';
    const first = enter(host, {role:'player', host:true});
    const other = enter('other', {role:'player'});
    enter('tv', {role:'tv'});
    assert.throws(() => action(host, 'start'));
    assert.throws(() => switchView('other', 'tv'), {code:'FORBIDDEN'});
    assert.throws(() => switchView('tv', 'player'), {code:'FORBIDDEN'});
    action(host, 'profile', {name:'Anfitriona', avatar:0});
    action('other', 'profile', {name:'Invitada', avatar:0});

    assert.throws(() => hub.action(host, 'switch-host-view', {roundId:'old', mode:'tv'}), {code:'STALE_ROUND'});
    switchView(host, 'tv');
    const setup = hub.view(host);
    assert.equal(setup.role, 'tv');
    assert.equal(setup.host, true);
    assert.equal(setup.me, null);
    assert.equal(setup.players.find(player => player.id === first.playerId).online, true);
    action(host, 'settings', spec[0] === 'artistisimos' ? {rounds:1} : {effects:false});
    action(host, 'start');
    const started = hub.view(host);
    assert.equal(started.role, 'player');
    assert.equal(started.me.id, first.playerId);
    assert.equal(started.me.playing, true);

    switchView(host, 'tv');
    assert.equal(hub.view(host).roundId, started.roundId);
    assert.equal(hub.view(host).me, null);
    switchView(host, 'player');
    assert.deepEqual(hub.view(host).me, started.me);

    hub.detach(host);
    finish([other.playerId]);
    host = 'reconnected';
    const resumed = enter(host, {role:'player', token:first.token});
    assert.equal(resumed.playerId, first.playerId);
    assert.equal(hub.view(host).role, 'tv');
    assert.equal(hub.view(host).phase, 'results');
    assert.equal(hub.view('other').role, 'player');

    switchView(host, 'player');
    assert.equal(hub.view(host).phase, 'results');
    switchView(host, 'tv');
    action('tv', 'restart');
    assert.equal(hub.view(host).role, 'tv');
    switchView(host, 'player');
    finish([first.playerId, other.playerId]);
    assert.equal(hub.view(host).role, 'tv');
    action(host, 'restart');
    assert.equal(hub.view(host).role, 'player');
    assert.notEqual(hub.view(host).roundId, started.roundId);
    finish([other.playerId]);
    assert.equal(hub.view(host).role, 'tv');
    assert.equal(hub.view('other').role, 'player');
    action(host, 'cancel');
    assert.equal(hub.view(host).role, 'guest');
    assert.equal(hub.view(host).host, false);
    assert.throws(() => enter('expired', {role:'player', token:resumed.token}), {code:'SESSION_EXPIRED'});
  });
}

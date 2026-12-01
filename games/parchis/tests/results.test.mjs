import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {defaults} from '../domain/settings.mjs';
import {createMatch,rollDice,movePiece,goal,publicView} from '../domain/engine.mjs';
import {createRules} from '../domain/game.mjs';
import {GameHub} from '../domain/hub.mjs';
import {createViews} from '../public/views.js';
import {createAnnouncementQueue} from '../public/announcements.js';
import {medalMarkup,podiumPlace} from '../public/podium.js';

const roster=count=>Array.from({length:count},(_,i)=>({id:`p${i}`,name:`Jugador ${i+1}`,seat:i,avatar:0,team:i%2+1}));
const match=(count,settings={})=>createMatch(roster(count),{...defaults,board:Math.max(3,count),pieces:1,finishFirst:false,finishLast:true,...settings},0);
function arrive(g){const player=g.players[g.turn],piece=g.pieces.find(p=>p.owner===player.id);piece.step=goal(g)-1;rollDice(g,{value:1,seed:1,now:g.notBefore});movePiece(g,piece.id,g.notBefore);return player.id;}
const views=createViews({avatars:['avatar.svg']});
const starPoints=html=>[...html.matchAll(/class="win-counter" aria-label="(\d+) puntos? acumulados?"><span class="ui-icon" data-icon="star" aria-hidden="true"><\/span> (\d+)</g)].map(([,label,value])=>{assert.equal(label,value);return Number(value);});
function state(g,role='tv'){
  return {role,settings:g.settings,startAvailability:{allowed:true},result:g.result,game:publicView(g),players:g.players.map(p=>({...p,ready:true,playing:true,online:true,wins:g.result.winners.includes(p.id)?1:0,score:g.result.scores[p.id]}))};
}

test('la puntuación depende de los participantes y cubre todos los puestos en tableros de 3 a 6',()=>{
  for(const board of [3,4,5,6])for(let count=2;count<=board;count++){
    const g=match(count,{board});for(let i=0;i<count-1;i++){arrive(g);assert.equal(Boolean(g.result),i===count-2);}
    assert.deepEqual(g.rankings,g.players.map(p=>p.id));assert.deepEqual(g.result.scores,Object.fromEntries(g.players.map((p,i)=>[p.id,count-i-1])));assert.deepEqual(g.result.winners,['p0']);
    const snapshot=state(g);snapshot.players.push({id:'spectator',playing:false,score:900,ready:true,name:'Espectador'});const html=views.results(snapshot);assert.equal((html.match(/data-result-player=/g)||[]).length,count);assert.equal((html.match(/class="podium-medal"/g)||[]).length,count);assert.match(html,/\+0 puntos esta partida/);assert.deepEqual(starPoints(html),g.players.map(p=>g.result.scores[p.id]));for(let place=1;place<=count;place++)assert.ok(html.includes(`aria-label="Puesto ${place}"`));
  }
});

test('en cuatro jugadores, primero y tercero suman cuatro puntos para cada compañero',()=>{
  const g=match(4,{teams:true});arrive(g);arrive(g);assert.equal(g.result,null);arrive(g);
  assert.deepEqual(g.result.scores,{p0:4,p1:2,p2:4,p3:2});assert.deepEqual(g.result.winners,['p0','p2']);assert.match(views.results(state(g)),/Equipo ganador/);assert.equal((views.results(state(g)).match(/winner-card/g)||[]).length,2);
});

test('completar un equipo no corta la clasificación y los empates de puntos reconocen a ambos equipos',()=>{
  const g=match(6,{teams:true});g.players[1].team=1;arrive(g);arrive(g);assert.equal(g.result,null);assert.equal(g.rankings.length,2);
  const tie=match(4,{teams:true});tie.players[2].team=2;tie.players[3].team=1;arrive(tie);arrive(tie);arrive(tie);assert.deepEqual(tie.result.scores,{p0:3,p1:3,p2:3,p3:3});assert.equal(tie.result.winners.length,4);assert.match(views.results(state(tie)),/Empate entre equipos/);
});

test('final al primero concede un punto al ganador o a cada integrante de su equipo, sin puntos por metas ni capturas',()=>{
  for(const board of [3,4,5,6])for(let count=2;count<=board;count++)for(const teams of [false,true])for(const pieces of [1,4,8]){
    const g=match(count,{board,teams,pieces,finishFirst:true,finishLast:false});for(const p of g.players)g.stats[p.id].captures=20;
    g.pieces.filter(p=>p.owner==='p0').slice(1).forEach(p=>p.step=goal(g));g.stats.p0.goals=pieces-1;arrive(g);
    const winners=teams?g.players.filter(p=>p.team===g.players[0].team).map(p=>p.id):['p0'];assert.deepEqual(g.result.winners,winners);assert.deepEqual(g.result.scores,Object.fromEntries(g.players.map(p=>[p.id,winners.includes(p.id)?1:0])));assert.deepEqual(starPoints(views.results(state(g))),g.players.map(p=>winners.includes(p.id)?1:0));
  }
});

test('el centro acumula el total del equipo a todos sus integrantes y conserva las puntuaciones públicas',async()=>{
  const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8')),hub=new GameHub(config),roomId=[...hub.rooms.keys()][0];hub.connect('tv',{role:'tv',roomId});hub.connect('phone',{role:'player',roomId});hub.action('phone','profile',{name:'Persona real',avatar:0});const request=(type,payload={})=>hub.action('tv',type,{roundId:hub.view('tv').roundId,...payload});request('set-bot-count',{count:3});request('start');const room=hub.rooms.get(roomId),g=createMatch(room.match.players.map((p,i)=>({...p,team:i%2+1})),{...defaults,teams:true,pieces:1},0);g.stats[g.players[2].id].captures=2;arrive(g);room.match=g;room.settings=g.settings;g.publicData=publicView(g);hub.complete(roomId,g.result,room.roundId);
  const snapshot=hub.view('tv');assert.equal(snapshot.players.length,4);for(const p of snapshot.players){assert.equal(p.score,g.result.scores[p.id]);assert.equal(p.wins,g.result.winners.includes(p.id)?1:0);}assert.deepEqual(snapshot.result.scores,g.result.scores);assert.throws(()=>hub.complete(roomId,g.result,room.roundId));
});

test('la estrella acumula dos partidas de las cuatro modalidades y conserva el total al recuperar un jugador',async()=>{
  const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
  const cases=[
    {teams:false,finishLast:false,rounds:[[1,0,0,0],[1,0,0,1]],wins:[1,0,0,1]},
    {teams:false,finishLast:true,rounds:[[3,2,1,0],[3,3,3,3]],wins:[1,0,0,1]},
    {teams:true,finishLast:false,rounds:[[1,0,1,0],[1,1,1,1]],wins:[1,1,1,1]},
    {teams:true,finishLast:true,rounds:[[4,2,4,2],[6,6,6,6]],wins:[1,1,1,1]},
  ];
  for(const scenario of cases){
  const hub=new GameHub(config),roomId=[...hub.rooms.keys()][0];
  hub.connect('tv',{role:'tv',roomId});hub.connect('phone',{role:'player',roomId});hub.action('phone','profile',{name:'Persona real',avatar:0});
  const request=(type,payload={})=>hub.action('tv',type,{roundId:hub.view('tv').roundId,...payload});request('settings',{teams:scenario.teams,finishLast:scenario.finishLast,pieces:1});request('set-bot-count',{count:3});
  const room=hub.rooms.get(roomId),players=[...room.players.values()];players.forEach((p,i)=>p.team=i%2+1);
  assert.deepEqual(starPoints(views.lobbyRoster(hub.view('tv'))),[0,0,0,0]);
  for(let round=0;round<2;round++){
    request(round?'restart':'start');const ordered=round?[...players].reverse():players,g=createMatch(ordered,room.settings,0);
    for(let i=0;i<(scenario.finishLast?players.length-1:1);i++)arrive(g);
    room.match=g;g.publicData=publicView(g);hub.complete(roomId,g.result,room.roundId);
    const snapshot=hub.view('tv'),expected=scenario.rounds[round];assert.deepEqual(snapshot.players.map(p=>p.score),expected);
    const order=[...g.rankings,...snapshot.players.filter(p=>!g.rankings.includes(p.id)).map(p=>p.id)];assert.deepEqual(starPoints(views.results(snapshot)),order.map(id=>expected[players.findIndex(item=>item.id===id)]));
    assert.deepEqual(starPoints(views.recover(snapshot)),[expected[0]]);assert.deepEqual(starPoints(views.waiting(hub.view('phone'))),[expected[0]]);
    assert.throws(()=>hub.complete(roomId,g.result,room.roundId),{code:'STALE_ROUND'});assert.deepEqual(hub.view('tv').players.map(p=>p.score),expected);
  }
  assert.deepEqual(hub.view('tv').players.map(p=>p.wins),scenario.wins);
  request('cancel');assert.deepEqual(hub.view('tv').players,[]);hub.connect('phone',{role:'player',roomId});hub.action('phone','profile',{name:'Persona real',avatar:0});
  assert.deepEqual(starPoints(views.waiting(hub.view('phone'))),[0]);
  }
});

test('las llegadas se anuncian una vez en todas las pantallas y tienen medallas para todos los puestos',()=>{
  const g=match(6);for(let i=0;i<4;i++)arrive(g);const event=g.finishEvents.at(-1),queue=createAnnouncementQueue(),snapshot={roundId:'round',role:'player',me:{id:'p5'},game:publicView(g)};assert.equal(queue.update(snapshot,event.startedAt-1),null);assert.equal(podiumPlace(snapshot.game,event.playerId,event.startedAt-1),null);assert.equal(podiumPlace(snapshot.game,event.playerId,event.startedAt),4);const cue=queue.update(snapshot,event.startedAt);assert.equal(cue.kind,'finish');assert.equal(cue.place,4);assert.equal(cue.detail,'Jugador 4');assert.equal(queue.update(snapshot,event.startedAt+event.duration),null);assert.equal(queue.update(snapshot,event.startedAt+event.duration+100),null);assert.match(medalMarkup(6),/Puesto 6/);assert.equal(medalMarkup(null),'');
});

test('la última llegada conserva su aviso completo antes de publicar el resultado',()=>{
  const g=match(3);arrive(g);let time=g.notBefore;const rules=createRules({now:()=>time,die:()=>1}),room={match:g,players:new Map()},player=g.players[g.turn],piece=g.pieces.find(p=>p.owner===player.id);piece.step=goal(g)-1;
  rules.action({room,player,role:'player',type:'roll',payload:{revision:g.revision}});time=g.notBefore;rules.tick({room,observed:true,now:time});const result=rules.action({room,player,role:'player',type:'move',payload:{pieceId:piece.id,revision:g.revision}});assert.equal(result,null);const event=g.finishEvents.at(-1);assert.ok(g.notBefore>=event.startedAt+event.duration);assert.equal(rules.tick({room,observed:true,now:g.notBefore-1}),null);assert.deepEqual(rules.tick({room,observed:true,now:g.notBefore}).result.scores,{p0:2,p1:1,p2:0});
});

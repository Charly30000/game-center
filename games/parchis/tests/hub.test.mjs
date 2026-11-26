import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GameHub} from '../domain/hub.mjs';
import {createRules} from '../domain/game.mjs';
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
function setup(){let time=0,orderIndex=0;const rules=createRules({now:()=>time,die:()=>5,orderDie:()=>6-orderIndex++%6,seed:()=>7,random:()=>.3}),hub=new GameHub(config,{now:()=>time,rules}),roomId=[...hub.rooms.keys()][0];hub.connect('tv',{role:'tv',roomId});const request=(type,payload={})=>hub.action('tv',type,{roundId:hub.view('tv').roundId,...payload});return {hub,roomId,request,advance:ms=>time+=ms};}
function human(hub,roomId,id='phone',name='Ana'){hub.connect(id,{role:'player',roomId});hub.action(id,'profile',{name,avatar:0});return hub.view(id).me.id;}
test('bots con dificultad, nombre único entre salas y límite por tablero',()=>{
  const {hub,roomId,request}=setup();human(hub,roomId);request('settings',{board:3});request('add-bot',{level:'beginner'});request('add-bot',{level:'advanced'});assert.throws(()=>request('add-bot',{level:'normal'}));assert.throws(()=>request('settings',{board:2}));
  hub.connect('other',{role:'guest'});const second=hub.action('other','create-room',{}).roomId;hub.connect('other',{role:'tv',roomId:second});hub.action('other','add-bot',{roundId:hub.view('other').roundId,level:'normal'});const names=[...hub.rooms.values()].flatMap(r=>[...r.players.values()].map(p=>p.name));assert.equal(new Set(names).size,names.length);
});
test('solo TV configura bots y equipos; las identidades CPU no se recuperan',()=>{
  const {hub,roomId,request}=setup();human(hub,roomId);request('add-bot',{level:'normal'});const bot=hub.view('tv').players.find(p=>p.bot);
  assert.throws(()=>hub.action('phone','add-bot',{roundId:hub.view('phone').roundId,level:'normal'}),{code:'FORBIDDEN'});
  assert.throws(()=>hub.connect('claim',{role:'player',roomId,claimPlayerId:bot.id,force:true}));
  request('set-team',{playerId:bot.id,team:1});request('settings',{teams:true});assert.throws(()=>request('start'));request('set-team',{playerId:bot.id,team:2});request('start');assert.equal(hub.view('tv').phase,'playing');
});
test('dos TV comparten configuración y el inicio no admite una partida solitaria',()=>{
  const {hub,roomId,request}=setup();hub.connect('tv2',{role:'tv',roomId});human(hub,roomId);assert.throws(()=>request('start'));request('settings',{theme:'night',pieces:8});assert.equal(hub.view('tv2').settings.theme,'night');assert.equal(hub.view('tv2').settings.pieces,8);
});
test('no se inicia solo con bots, con perfiles pendientes ni con humanos desconectados',()=>{
  const {hub,roomId,request}=setup();hub.connect('tv2',{role:'tv',roomId});request('set-bot-count',{count:2});
  const room=hub.rooms.get(roomId),roundId=room.roundId;
  const blocked=()=>{assert.equal(hub.view('tv').startAvailability.allowed,false);assert.match(hub.view('tv2').startAvailability.reason,/jugador real/);assert.throws(()=>request('start'),/jugador real/);assert.equal(room.phase,'lobby');assert.equal(room.roundId,roundId);assert.equal(room.match,null);assert.ok([...room.players.values()].every(p=>p.seat===null));};
  blocked();const session=hub.connect('phone',{role:'player',roomId});blocked();hub.action('phone','profile',{name:'Ana',avatar:0});assert.equal(hub.view('tv').startAvailability.allowed,true);
  hub.detach('phone');blocked();hub.connect('phone2',{role:'player',roomId,token:session.token});request('start');assert.equal(room.phase,'playing');assert.equal(room.match.players.filter(p=>!p.bot).length,1);
});
test('la revancha exige volver a conectar un jugador humano y conserva el resultado si se rechaza',()=>{
  const {hub,roomId,request}=setup();const playerId=human(hub,roomId);request('set-bot-count',{count:2});request('start');const room=hub.rooms.get(roomId);
  hub.complete(roomId,{winners:[playerId],scores:{}},room.roundId);const roundId=room.roundId,match=room.match,wins=room.players.get(playerId).wins;
  hub.detach('phone');assert.equal(hub.view('tv').startAvailability.allowed,false);assert.throws(()=>request('restart'),/jugador real/);assert.equal(room.phase,'results');assert.equal(room.roundId,roundId);assert.equal(room.match,match);assert.equal(room.players.get(playerId).wins,wins);
  hub.connect('phone2',{role:'player',roomId,claimPlayerId:playerId});assert.equal(hub.view('tv').startAvailability.allowed,true);request('restart');assert.equal(room.phase,'playing');assert.notEqual(room.roundId,roundId);
});
test('relevo tras desconexión, lanzamiento automático y pausa sin observadores',()=>{
  const {hub,roomId,request,advance}=setup();human(hub,roomId);request('add-bot',{level:'normal'});request('start');advance(2000);hub.tick();hub.detach('phone');hub.tick();advance(21000);hub.tick();assert.equal(hub.view('tv').game.die.value,5);assert.equal(hub.view('tv').game.phase,'rolling');advance(1500);hub.tick();assert.equal(hub.view('tv').game.phase,'move');advance(1000);hub.tick();assert.ok(hub.rooms.get(roomId).match.pieces.some(p=>p.step===0));
  hub.detach('tv');const revision=hub.rooms.get(roomId).match.revision;advance(10000);hub.tick();assert.equal(hub.rooms.get(roomId).match.revision,revision);
});
test('cancelar una sala no modifica la partida de otra ni sus nombres',()=>{
  const {hub,roomId,request}=setup();human(hub,roomId);request('add-bot',{level:'normal'});request('start');hub.connect('tv2',{role:'guest'});const other=hub.action('tv2','create-room').roomId;hub.connect('tv2',{role:'tv',roomId:other});human(hub,other,'phone2','Eva');hub.action('tv2','add-bot',{roundId:hub.view('tv2').roundId,level:'normal'});hub.action('tv2','start',{roundId:hub.view('tv2').roundId});const roundId=hub.view('tv2').roundId;request('cancel');assert.equal(hub.view('tv2').roundId,roundId);assert.equal(hub.view('tv2').phase,'playing');assert.equal(hub.view('phone2').me.name,'Eva');
});
test('cancelar conserva todos los ajustes de la sala para la siguiente partida',()=>{
  for(const phase of ['lobby','playing','results']){
    const {hub,roomId,request}=setup(),initial=hub.view('tv').settings;
    const session=hub.connect('phone',{role:'player',roomId});hub.action('phone','profile',{name:'Ana',avatar:0});
    request('settings',{board:6,theme:'christmas',pieces:8,teams:true,autoRoll:true,tvFollowMovement:false,finishLast:true,emptyHomeSix:7,threeSixes:'skip',protectLastSafe:false,effects:false,laneBridges:true,stopTwelveAfterGoal:true});
    request('add-bot');const chosen=hub.view('tv').settings;
    if(phase!=='lobby')request('start');
    if(phase==='results')hub.complete(roomId,{winners:[session.playerId],scores:{[session.playerId]:3}},hub.view('tv').roundId);
    hub.connect('tv2',{role:'tv',roomId});const oldRound=hub.view('tv').roundId;request('cancel');
    for(const id of ['tv','tv2','phone']){const view=hub.view(id);assert.deepEqual(view.settings,chosen);assert.equal(view.phase,'lobby');assert.equal(view.players.length,0);assert.equal(view.game,null);assert.equal(view.result,null);assert.notEqual(view.roundId,oldRound);}
    assert.equal(hub.view('phone').role,'guest');assert.throws(()=>hub.connect('expired',{role:'player',roomId,token:session.token}),{code:'SESSION_EXPIRED'});
    assert.throws(()=>hub.action('tv2','settings',{roundId:oldRound,theme:'classic'}),{code:'STALE_ROUND'});
    hub.connect('other',{role:'guest'});const other=hub.action('other','create-room').roomId;hub.connect('other',{role:'tv',roomId:other});assert.deepEqual(hub.view('other').settings,initial);
    human(hub,roomId);request('add-bot');request('start');assert.deepEqual(hub.rooms.get(roomId).match.settings,chosen);
  }
});
test('volver a selección mediante reset sigue restaurando los ajustes iniciales',()=>{
  const {hub,roomId,request}=setup(),initial=hub.view('tv').settings,playerId=human(hub,roomId);
  request('settings',{theme:'halloween',pieces:2,effects:false});request('add-bot');request('start');
  hub.complete(roomId,{winners:[playerId],scores:{}},hub.view('tv').roundId);request('reset');
  assert.deepEqual(hub.view('tv').settings,initial);assert.equal(hub.view('tv').role,'guest');assert.equal(hub.view('tv').players.length,0);
});

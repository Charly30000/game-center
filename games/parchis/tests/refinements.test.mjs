import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolveSeats} from '../domain/seating.mjs';
import {GameHub} from '../domain/hub.mjs';
import {defaults,updateSettings} from '../domain/settings.mjs';
import {createMatch,goal,lastSafe,legalMoves,rollDice,movePiece,publicView,cellAt} from '../domain/engine.mjs';
import {progressOf} from '../public/progress.js';
import {createAnnouncementQueue} from '../public/announcements.js';
const players=[{id:'a',name:'Ana',seat:0,team:1},{id:'b',name:'Luis',seat:1,team:2}];
const match=settings=>createMatch(players,{...defaults,...settings},0);
test('el centro admite a todos y sortea solo las casas libres, respetando incluso reservas desconectadas',()=>{
  for(let reserved=0;reserved<6;reserved++){
    const all=Array.from({length:6},(_,i)=>({id:String(i),seat:i===reserved?reserved:null}));
    const resolved=resolveSeats(all,all,6,n=>n-1);assert.equal(resolved[reserved].seat,reserved);assert.equal(new Set(resolved.map(p=>p.seat)).size,6);assert.equal(all.filter(p=>p.seat===null).length,5);
  }
  assert.deepEqual(resolveSeats([{id:'a',seat:null}],[{id:'a',seat:null},{id:'offline',seat:0}],3,()=>0).map(p=>p.seat),[1]);
});
test('jugadores y bots empiezan en el centro, intercambian pasando por él y el inicio fallido no asigna casas',async()=>{
  const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8')),hub=new GameHub(config,{randomIndex:()=>0}),roomId=[...hub.rooms.keys()][0];
  hub.connect('tv',{role:'tv',roomId});for(const id of ['one','two']){hub.connect(id,{role:'player',roomId});hub.action(id,'profile',{name:'Jugador '+id,avatar:0});}
  const act=(id,type,p={})=>hub.action(id,type,{roundId:hub.view(id).roundId,...p});
  act('tv','set-bot-count',{count:1});assert.ok(hub.view('tv').players.every(p=>p.seat===null));
  act('one','choose-seat',{seat:0});act('two','choose-seat',{seat:1});assert.throws(()=>act('two','choose-seat',{seat:0}));
  act('one','choose-seat',{seat:null});act('two','choose-seat',{seat:0});act('one','choose-seat',{seat:1});
  act('tv','settings',{teams:true});const bot=hub.view('tv').players.find(p=>p.bot);act('one','choose-team',{team:1});act('two','choose-team',{team:1});act('tv','set-team',{playerId:bot.id,team:1});
  assert.throws(()=>act('tv','start'));assert.equal(hub.view('tv').players.find(p=>p.bot).seat,null);
  act('tv','set-team',{playerId:bot.id,team:2});act('tv','start');assert.equal(hub.view('one').me.seat,1);assert.equal(hub.view('two').me.seat,0);assert.equal(hub.view('tv').players.find(p=>p.bot).seat,2);
});
test('puentes del pasillo bloquean al propio jugador solo con la regla activa y el seis obliga a abrirlos',()=>{
  for(const enabled of [false,true])for(const jumpUnsafe of [false,true]){
    const g=match({laneBridges:enabled,jumpUnsafe,pieces:4,emptyHomeSix:6}),own=g.pieces.filter(p=>p.owner==='a'),start=lastSafe(g);
    own[0].step=start;own[1].step=start+2;own[2].step=start+2;own[3].step=10;
    rollDice(g,{value:3,seed:1,now:0});assert.equal(legalMoves(g).some(m=>m.pieceId===own[0].id),!enabled);
    g.phase='roll';rollDice(g,{value:6,seed:1,now:1200});const moves=legalMoves(g);
    assert.ok(moves.length);assert.equal(moves.some(m=>m.pieceId===own[3].id),!enabled);
    if(enabled)assert.ok(moves.every(m=>[own[1].id,own[2].id].includes(m.pieceId)));
  }
});
test('la primera ficha en meta anula cualquier extra del seis solo con la regla activa',()=>{
  for(const board of [3,4,5,6])for(const stopTwelveAfterGoal of [false,true])for(const emptyHomeSix of [6,7,12])for(const reachedGoal of [false,true]){
    const g=match({board,stopTwelveAfterGoal,emptyHomeSix});const own=g.pieces.filter(p=>p.owner==='a');own.forEach(p=>p.step=0);if(reachedGoal)own[0].step=goal(g);
    rollDice(g,{value:6,seed:1,now:0});assert.equal(g.steps,stopTwelveAfterGoal&&reachedGoal?6:emptyHomeSix);
  }
  assert.equal(updateSettings(defaults,{laneBridges:true,stopTwelveAfterGoal:true}).laneBridges,true);
});
test('el progreso individual o agregado solo llega al cien con todas las fichas en meta',()=>{
  for(const board of [3,4,5,6])for(let count=1;count<=48;count++){
    const end=board*17+3,pieces=Array.from({length:count},()=>({step:end}));assert.equal(progressOf(pieces,end).percent,100);pieces[0].step--;assert.ok(progressOf(pieces,end).percent<100);assert.equal(progressOf(pieces,end).goals,count-1);
  }
  assert.equal(progressOf([],71).percent,0);
  assert.equal(progressOf([{step:70}],71).percent,98.61);
  assert.equal(progressOf([{step:0},{step:-1},{step:-1},{step:-1}],71).percent,.35);
  assert.equal(progressOf([{step:71},{step:71},{step:71},{step:70}],71).percent,99.65);
  assert.equal(progressOf([{step:8},{step:-1},{step:-1},{step:-1}],71).percent,3.12);
  const g=match({startOutside:true});assert.equal(g.stats.a.history[0],100/288);
  rollDice(g,{value:5,seed:1,now:0});movePiece(g,legalMoves(g)[0].pieceId,1100);assert.equal(g.stats.a.history.at(-1),200/288);
});
test('capturas publican un evento único con atacante y víctimas para TV y móviles',()=>{
  const g=match(),piece=g.pieces[0],victim=g.pieces.find(p=>p.owner==='b');piece.step=1;const destination=cellAt(g,piece,3);victim.step=Array.from({length:lastSafe(g)+1},(_,i)=>i).find(step=>cellAt(g,victim,step)===destination);
  rollDice(g,{value:2,seed:1,now:0});movePiece(g,piece.id,1100);const event=publicView(g).lastEvent;assert.equal(event.kind,'capture');assert.deepEqual(event.victims,['b']);assert.equal(event.playerId,'a');assert.equal(event.count,1);
});
test('avisos grandes se deduplican, caducan y esperan al final del dado sin repetirse con otro seis',()=>{
  const g=publicView(match()),state={roundId:'r',role:'player',me:{id:'a'},game:g},queue=createAnnouncementQueue();
  g.phase='ordering';assert.equal(queue.update(state,0),null);g.phase='rolling';assert.equal(queue.update(state,1100),null);g.phase='roll';assert.equal(queue.update(state,1200).kind,'turn');assert.equal(queue.update(state,3000),null);
  g.revision++;assert.equal(queue.update(state,3100),null);
  g.lastEvent={id:'c1',kind:'capture',playerId:'b',victims:['a'],count:1,startedAt:3200,duration:1900};assert.equal(queue.update(state,3300).kind,'capture');assert.equal(queue.update(state,5101),null);assert.equal(queue.update(state,5200),null);
  g.turnId='b';g.turnStartedAt=5300;assert.equal(queue.update(state,5300),null);state.role='tv';g.turnStartedAt=5400;assert.equal(queue.update(state,5400).title,'¡Turno de Luis!');g.turnId='a';g.turnStartedAt=5500;assert.equal(queue.update(state,5500).title,'¡Turno de Ana!');
});
test('cerrar el aviso de turno no juega ni lo repite y permite anunciar el siguiente turno',()=>{
  const g=publicView(match()),state={roundId:'r',role:'player',me:{id:'a'},game:g},queue=createAnnouncementQueue();
  assert.equal(queue.update(state,0).kind,'turn');queue.dismissTurn();assert.equal(queue.update(state,100),null);g.revision++;assert.equal(queue.update(state,200),null);assert.equal(g.phase,'roll');assert.equal(g.die,null);
  g.turnId='b';g.turnStartedAt=300;assert.equal(queue.update(state,300),null);g.turnId='a';g.turnStartedAt=400;assert.equal(queue.update(state,400).kind,'turn');
});
test('TV cierra el aviso al lanzar y no lo recupera al revelar el dado o repetir por un seis',()=>{
  const g=publicView(match()),state={roundId:'r',role:'tv',game:g},queue=createAnnouncementQueue();
  assert.equal(queue.update(state,0).kind,'turn');g.die={startedAt:100};g.phase='rolling';assert.equal(queue.update(state,100),null);g.phase='move';assert.equal(queue.update(state,1200),null);g.phase='roll';assert.equal(queue.update(state,1300),null);
  g.turnId='b';g.turnStartedAt=1400;assert.equal(queue.update(state,1400).kind,'turn');
  g.lastEvent={id:'capture',playerId:'b',victims:['a'],count:1,startedAt:1500,duration:1900};g.phase='rolling';g.die={startedAt:1600};assert.equal(queue.update(state,1600).kind,'capture');queue.dismissTurn();assert.equal(queue.update(state,1700).kind,'capture');
});
test('el aviso de captura identifica al atacante y a todas las víctimas',()=>{
  const g=publicView(match()),state={roundId:'r',role:'tv',game:g};g.players.push({id:'c',name:'Eva'});g.phase='move';
  g.lastEvent={id:'one',playerId:'a',victims:['b'],count:1,startedAt:100,duration:1900};const queue=createAnnouncementQueue();assert.equal(queue.update(state,100).detail,'Ana ha comido una ficha a Luis');
  g.lastEvent={id:'two',playerId:'a',victims:['b','c'],count:2,startedAt:200,duration:1900};assert.equal(queue.update(state,200).detail,'Ana ha comido 2 fichas a Luis y Eva');
});

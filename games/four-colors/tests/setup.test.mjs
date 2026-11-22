import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GameHub} from '../domain/hub.mjs';
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
function setup(){
  const revoked=[],hub=new GameHub(config,{revoke:id=>revoked.push(id)});
  hub.connect('tv',{role:'guest'});
  const roomId=config.rooms?hub.action('tv','create-room',{}).roomId:'main';
  hub.connect('tv',{role:'tv',roomId});return {hub,roomId,revoked};
}
test('perfiles normalizados, nombres únicos y reglas reservadas a TV',()=>{
  const {hub,roomId}=setup();hub.connect('p1',{role:'player',roomId});
  if(config.maxPlayers>1)hub.connect('p2',{role:'player',roomId});else assert.throws(()=>hub.connect('p2',{role:'player',roomId}));
  assert.throws(()=>hub.action('p1','profile',{name:' Al ',avatar:0}));
  hub.action('p1','profile',{name:' Ana ',avatar:0});assert.equal(hub.view('p1').me.name,'Ana');
  if(config.maxPlayers>1)assert.throws(()=>hub.action('p2','profile',{name:'ANA',avatar:0}),{code:'NAME_TAKEN'});
  assert.throws(()=>hub.action('p1','settings',{effects:false,roundId:hub.view('p1').roundId}),{code:'FORBIDDEN'});
});
test('recuperar una sesión no duplica al jugador y revoca la pantalla anterior',()=>{
  const {hub,roomId,revoked}=setup(),session=hub.connect('p1',{role:'player',roomId});hub.action('p1','profile',{name:'Ana',avatar:0});
  assert.throws(()=>hub.connect('p2',{role:'player',roomId,claimPlayerId:session.playerId}),{code:'CONFIRM_TAKEOVER'});
  const next=hub.connect('p2',{role:'player',roomId,claimPlayerId:session.playerId,force:true});
  assert.equal(hub.view('tv').players.length,1);assert.deepEqual(revoked,['p1']);assert.notEqual(next.token,session.token);
  assert.throws(()=>hub.connect('p3',{role:'player',roomId,token:session.token}),{code:'SESSION_EXPIRED'});
  hub.detach('p2');hub.connect('p3',{role:'player',roomId,token:next.token});assert.equal(hub.view('p3').me.name,'Ana');
});
test('resumen final validado y conservado para TV, móvil y recuperación; revancha reinicia contadores',()=>{
  const {hub,roomId}=setup(),session=hub.connect('p1',{role:'player',roomId});hub.action('p1','profile',{name:'Ana',avatar:0});
  hub.action('tv','settings',{roundId:hub.view('tv').roundId,botCount:1});hub.action('tv','start',{roundId:hub.view('tv').roundId});
  const room=hub.rooms.get(roomId);let result;
  for(let turn=0;turn<5000&&!result;turn++)result=hub.rules.automatic(room);
  assert.ok(result);const expected=structuredClone(result.matchStats);
  for(const matchStats of [{cardsPlayed:-1,recycleCount:0},{cardsPlayed:1,recycleCount:1.5},{cardsPlayed:NaN,recycleCount:0},{cardsPlayed:1}]){
    assert.throws(()=>hub.complete(roomId,{...result,matchStats},room.roundId),/Estadísticas de partida/);assert.equal(room.phase,'playing');
  }
  hub.syncHands(room);hub.complete(roomId,result,room.roundId);result.matchStats.cardsPlayed=999999;
  for(const id of ['tv','p1'])assert.deepEqual(hub.view(id).result.matchStats,expected);
  const view=hub.view('tv');view.result.matchStats.recycleCount=999;assert.deepEqual(hub.view('tv').result.matchStats,expected);
  hub.detach('p1');hub.connect('recovered',{role:'player',roomId,token:session.token});assert.deepEqual(hub.view('recovered').result.matchStats,expected);
  hub.action('tv','restart',{roundId:room.roundId});assert.equal(room.result,null);assert.equal(room.match.recycleCount,0);assert.equal(room.match.totalDiscarded,1);
});

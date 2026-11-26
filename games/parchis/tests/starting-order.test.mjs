import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch} from '../domain/engine.mjs';
import {createRules} from '../domain/game.mjs';
import {defaults} from '../domain/settings.mjs';
import {rollStartingOrder,settleStartingOrder} from '../domain/starting-order.mjs';
const players=Array.from({length:6},(_,i)=>({id:String(i),name:'Jugador '+i,seat:i,team:i+1}));
function fixture(values,count=6){
  const match=createMatch(players.slice(0,count),{...defaults,board:6},0);let calls=0,seeds=0;
  const roll=now=>rollStartingOrder(match,{die:()=>values[calls++],seed:()=>++seeds,now});
  const settle=now=>settleStartingOrder(match,{die:()=>values[calls++],seed:()=>++seeds,now});
  return {match,roll,settle,calls:()=>calls,seeds:()=>seeds};
}
test('dos empates independientes conservan su prioridad aunque el grupo inferior saque más',()=>{
  const f=fixture([5,5,3,3,6,1,1,1,6,2,2,6]);f.roll(0);
  assert.deepEqual(f.match.orderRound.groups.map(g=>g.playerIds),[['4'],['0','1'],['2','3'],['5']]);
  f.settle(1650);assert.equal(f.calls(),10);assert.equal(f.match.orderRound.unique,false);
  assert.deepEqual(f.match.orderRound.rolls.filter(r=>r.rolling).map(r=>r.playerId),['0','1','2','3']);
  f.settle(3300);assert.equal(f.calls(),12);assert.equal(f.seeds(),12);assert.equal(f.match.orderRound.unique,true);
  assert.deepEqual(f.match.orderRound.rolls.filter(r=>r.rolling).map(r=>r.playerId),['0','1']);
  f.settle(4950);assert.deepEqual(f.match.players.map(p=>p.id),['4','1','0','2','3','5']);assert.deepEqual(f.match.players.map(p=>p.seat),[4,1,0,2,3,5]);
  assert.ok(Object.values(f.match.stats).every(s=>s.rolls===0));
});
test('un empate de tres se subdivide sin volver a lanzar las posiciones ya resueltas',()=>{
  const f=fixture([5,5,5,2,1,1,1,4,4,6,2,2,5]);f.roll(0);f.settle(1650);
  assert.deepEqual(f.match.orderRound.groups.map(g=>g.playerIds),[['1','2'],['0'],['3'],['4'],['5']]);
  f.settle(3300);assert.equal(f.calls(),13);f.settle(4950);assert.deepEqual(f.match.players.map(p=>p.id),['2','1','0','3','4','5']);
});
test('los empates pueden repetirse sin límite ni volver a sortear al jugador ya situado',()=>{
  const values=[6,6,1,...Array(80).fill(3),1,6],f=fixture(values,3);f.roll(0);
  for(let n=1;n<=40;n++){f.settle(n*1650);assert.equal(f.match.phase,'ordering');assert.equal(f.match.orderRound.unique,false);assert.equal(f.match.orderRound.rolls.find(r=>r.playerId==='2').rolling,false);}
  f.settle(41*1650);assert.equal(f.match.orderRound.unique,true);f.settle(42*1650);assert.deepEqual(f.match.players.map(p=>p.id),['1','0','2']);assert.equal(f.calls(),85);
});
test('un dado de desempate inválido no altera la ronda ni los grupos',()=>{
  const f=fixture([5,5,2,7,1],3);f.roll(0);const before=structuredClone(f.match);assert.throws(()=>f.settle(1650),/Dado de sorteo inválido/);assert.deepEqual(f.match,before);
});
test('el servidor publica y reanuda los grupos, y una revancha empieza sorteando a todos',()=>{
  let now=0,calls=0;const values=[5,5,3,3,6,1,1,2,6,2],rules=createRules({now:()=>now,orderDie:()=>values[calls++%values.length],seed:()=>7});
  const settings={...defaults,board:6},match=rules.start({players,settings});assert.equal(match.publicData.orderRound.rolls.filter(r=>r.rolling).length,6);
  const room={match,players:new Map(players.map(p=>[p.id,{...p,clientId:p.id}]))};now=1650;assert.equal(rules.tick({room,observed:false,now}),null);assert.equal(calls,6);
  rules.tick({room,observed:true,now});assert.equal(calls,10);assert.equal(match.publicData.orderRound.unique,true);assert.equal(match.publicData.orderRound.rolls.filter(r=>r.rolling).length,4);
  now=3300;rules.tick({room,observed:true,now});assert.deepEqual(match.publicData.players.map(p=>p.id),['4','1','0','2','3','5']);assert.equal(match.phase,'roll');
  const replay=rules.start({players,settings});assert.equal(replay.orderRound.attempt,1);assert.equal(replay.orderRound.rolls.filter(r=>r.rolling).length,6);
});

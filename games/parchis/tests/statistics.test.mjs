import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,captureFaces,cellAt,lastSafe,rollDice,movePiece,legalMoves,publicView,goal} from '../domain/engine.mjs';
import {defaults} from '../domain/settings.mjs';
import {statisticalScore} from '../domain/statistics.mjs';
const players=[{id:'a',name:'Ana',seat:0,team:1},{id:'b',name:'Luis',seat:1,team:2}];
const match=settings=>createMatch(players,{...defaults,...settings},0);
const own=g=>g.pieces.filter(p=>p.owner==='a');
const enemy=(g,i=0)=>g.pieces.filter(p=>p.owner==='b')[i];
function place(g,p,cell){p.step=Array.from({length:lastSafe(g)+1},(_,n)=>n).find(step=>cellAt(g,p,step)===cell);assert.notEqual(p.step,undefined);}
const roll=(g,value)=>rollDice(g,{value,seed:1,now:g.notBefore});
const move=(g,id)=>movePiece(g,id,g.notBefore);
test('la previsión enumera el dado sin mutar la partida y no consulta el resultado futuro',()=>{
  const g=match();own(g)[0].step=1;place(g,enemy(g),cellAt(g,own(g)[0],4));const before=structuredClone(g);
  assert.deepEqual(captureFaces(g),[3]);assert.deepEqual(g,before);
  roll(g,2);assert.equal(g.stats.a.predictedCaptures,1);assert.equal(g.stats.a.predictionOutcomes,6);assert.equal(g.stats.a.threatOpportunities,1);assert.equal(g.stats.a.capturingActions,0);
});
test('solo se acumulan situaciones con amenaza, como en la app, y se distinguen los aciertos reales',()=>{
  const empty=match();roll(empty,5);assert.equal(empty.stats.a.predictionOutcomes,0);assert.equal(empty.stats.a.threatOpportunities,0);
  const g=match();own(g)[0].step=1;place(g,enemy(g),cellAt(g,own(g)[0],4));roll(g,2);
  g.turn=0;g.phase='roll';roll(g,3);move(g,own(g)[0].id);
  assert.equal(g.stats.a.predictedCaptures,2);assert.equal(g.stats.a.predictionOutcomes,12);assert.equal(g.stats.a.threatOpportunities,2);assert.equal(g.stats.a.capturingActions,1);assert.equal(g.stats.a.capturesByOwner.b,1);
});
test('el tercer seis, la salida protegida y la salida doble participan en la previsión',()=>{
  const g=match({pieces:1,emptyHomeSix:6});own(g)[0].step=0;place(g,enemy(g),cellAt(g,own(g)[0],6));assert.deepEqual(captureFaces(g),[6]);g.sixes=2;assert.deepEqual(captureFaces(g),[]);g.settings.threeSixes='continue';assert.deepEqual(captureFaces(g),[6]);
  const exit=match();place(exit,enemy(exit),cellAt(exit,own(exit)[0],0));assert.deepEqual(captureFaces(exit),[]);exit.settings.doubleAlways=true;assert.deepEqual(captureFaces(exit),[5]);
});
test('los premios de captura cuentan una posibilidad cierta y mantienen la matriz por víctima',()=>{
  const g=match();own(g)[0].step=1;place(g,enemy(g),cellAt(g,own(g)[0],3));place(g,enemy(g,1),cellAt(g,own(g)[0],23));roll(g,2);move(g,own(g)[0].id);
  assert.equal(g.stats.a.predictedCaptures,2);assert.equal(g.stats.a.predictionOutcomes,7);assert.equal(g.stats.a.threatOpportunities,2);assert.equal(g.bonuses[0],20);move(g,own(g)[0].id);assert.equal(g.stats.a.capturingActions,2);assert.equal(g.stats.a.capturesByOwner.b,2);assert.equal(g.stats.b.lost,2);
});
test('comer dos fichas cuenta dos piezas pero una acción de captura',()=>{
  const g=match({exitLastOnly:false});place(g,enemy(g),cellAt(g,own(g)[0],0));place(g,enemy(g,1),cellAt(g,own(g)[0],0));roll(g,5);move(g,legalMoves(g)[0].pieceId);assert.equal(g.stats.a.captures,2);assert.equal(g.stats.a.capturesByOwner.b,2);assert.equal(g.stats.a.capturingActions,1);
});
test('la puntuación estadística sigue capturas, pérdidas, metas, avance, rivales, dados y puesto',()=>{
  const g=match();assert.equal(statisticalScore(g,'a'),288);own(g)[0].step=0;assert.equal(statisticalScore(g,'a'),298);
  own(g)[0].step=goal(g);g.stats.a.goals=1;g.stats.a.captures=2;g.stats.a.lost=1;g.stats.a.rolls=3;assert.equal(statisticalScore(g,'a'),1278);g.rankings=['a'];assert.equal(publicView(g).stats.a.score,6278);
});
test('en equipos completos, todos los compañeros reciben el premio del mismo puesto',()=>{
  const roster=[...players,{id:'c',name:'Eva',seat:2,team:1},{id:'d',name:'Juan',seat:3,team:2}],g=createMatch(roster,{...defaults,teams:true,finishFirst:false,finishLast:true},0);
  for(const p of g.pieces.filter(p=>['a','c'].includes(p.owner)))p.step=goal(g);
  g.stats.a.goals=4;g.stats.c.goals=4;g.rankings=['a','c'];g.result={winners:['a','c']};assert.equal(statisticalScore(g,'a'),statisticalScore(g,'c'));assert.equal(statisticalScore(g,'a'),4*200+4*72*10+8*72+5000);
});


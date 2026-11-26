import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../domain/settings.mjs';
import {createMatch,rollDice,movePiece,legalMoves,cellAt,lastSafe,captureFaces,chooseBotMove,publicView} from '../domain/engine.mjs';
import {createAnnouncementQueue} from '../public/announcements.js';

function create(settings={},seat=2){
  const board=settings.board||4,players=[{id:'red',name:'Rojo',seat,team:1},{id:'yellow',name:'Amarillo',seat:(seat+board-2)%board,team:1},{id:'blue',name:'Azul',seat:(seat+board-1)%board,team:2}];
  return createMatch(players,{...defaults,teams:true,...settings},0);
}
const piece=(g,owner='red',index=0)=>g.pieces.find(p=>p.owner===owner&&p.index===index);
function place(g,p,cell){p.step=Array.from({length:lastSafe(g)+1},(_,step)=>step).find(step=>cellAt(g,p,step)===cell);assert.notEqual(p.step,undefined);}
const roll=g=>rollDice(g,{value:5,seed:1,now:g.notBefore});
const move=(g,p)=>movePiece(g,p.id,g.notBefore);

test('salir sobre una propia y una aliada envía la aliada a casa, en todos los tableros y variantes',()=>{
  for(const board of [3,4,5,6])for(const counterclockwise of [true,false])for(let seat=0;seat<board;seat++)for(const exitLastOnly of [true,false])for(const exitCaptureBonus of [true,false])for(const mixedBarrier of [true,false]){
    const g=create({board,counterclockwise,exitLastOnly,exitCaptureBonus,mixedBarrier},seat),p=piece(g),own=piece(g,'red',1),ally=piece(g,'yellow'),cell=cellAt(g,p,0);own.step=0;own.arrived=10;place(g,ally,cell);ally.arrived=1;
    roll(g);assert.ok(legalMoves(g).length);assert.ok(legalMoves(g).every(m=>m.exit&&m.captures.length===1&&m.captures[0]===ally.id));move(g,p);
    assert.equal(ally.step,-1);assert.equal(own.step,0);assert.equal(p.step,0);assert.equal(g.pieces.filter(p=>p.step>=0&&cellAt(g,p)===cell).length,2);assert.equal(g.stats.red.captures,1);assert.equal(g.stats.red.capturesByOwner.yellow,1);assert.equal(g.stats.yellow.lost,1);assert.deepEqual(g.bonuses,exitCaptureBonus?[20]:[]);assert.deepEqual(g.lastEvent.victims,['yellow']);
  }
});

test('una aliada sola en la salida sigue protegida y ambas fichas comparten la casilla',()=>{
  const g=create(),p=piece(g),ally=piece(g,'yellow');place(g,ally,cellAt(g,p,0));const before=ally.step;assert.deepEqual(captureFaces(g),[]);roll(g);move(g,p);assert.equal(ally.step,before);assert.equal(p.step,0);assert.equal(g.stats.red.captures,0);assert.deepEqual(g.bonuses,[]);assert.equal(g.lastEvent,undefined);
});

test('dos fichas propias impiden sacar una tercera y permiten contar cinco con una que está fuera',()=>{
  const g=create(),p=piece(g),a=piece(g,'red',1),b=piece(g,'red',2);a.step=b.step=0;roll(g);const moves=legalMoves(g);assert.equal(moves.length,2);assert.ok(moves.every(m=>!m.exit&&[a.id,b.id].includes(m.pieceId)));move(g,a);assert.equal(p.step,-1);assert.equal(b.step,0);assert.equal(a.step,5);
});

test('la salida ocupada elige la última ficha de otro color sin preferir rivales a aliados',()=>{
  for(const exitLastOnly of [true,false])for(const allyLast of [true,false]){
    const g=create({exitLastOnly}),p=piece(g),ally=piece(g,'yellow'),enemy=piece(g,'blue'),cell=cellAt(g,p,0);place(g,ally,cell);place(g,enemy,cell);ally.arrived=allyLast?2:1;enemy.arrived=allyLast?1:2;
    const oldAlly=ally.step,oldEnemy=enemy.step;roll(g);move(g,p);assert.equal(ally.step,!exitLastOnly||allyLast?-1:oldAlly);assert.equal(enemy.step,!exitLastOnly||!allyLast?-1:oldEnemy);assert.equal(g.stats.red.captures,exitLastOnly?1:2);assert.equal(g.stats.red.capturingActions,1);assert.deepEqual(g.bonuses,[20]);
  }
});

test('la salida doble captura a la aliada con la segunda ficha y lo anuncia al aterrizar',()=>{
  const g=create({doubleAlways:true}),p=piece(g),ally=piece(g,'yellow');place(g,ally,cellAt(g,p,0));const old=ally.step,before=structuredClone(g);assert.deepEqual(captureFaces(g),[5]);assert.deepEqual(g,before);roll(g);move(g,p);
  const animation=g.animation;assert.equal(animation.tracks.length,2);assert.deepEqual(animation.tracks[0].captures,[]);assert.deepEqual(animation.tracks[1].captures,[ally.id]);assert.equal(animation.beforePieces.find(p=>p.id===ally.id).step,old);assert.equal(ally.step,-1);assert.equal(g.stats.red.capturingActions,1);assert.equal(g.stats.red.predictedCaptures,1);assert.equal(g.stats.red.predictionOutcomes,6);assert.deepEqual(g.bonuses,[20]);
  const queue=createAnnouncementQueue(),state={roundId:'round',role:'player',me:{id:'yellow'},game:publicView(g)},arrival=g.lastEvent.startedAt;assert.equal(queue.update(state,arrival-1),null);const cue=queue.update(state,arrival);assert.equal(cue.kind,'capture');assert.match(cue.detail,/Rojo.*Amarillo/);
});

test('la salida con cinco es obligatoria salvo variante y los movimientos normales conservan a los aliados',()=>{
  for(const optionalFive of [true,false]){
    const g=create({optionalFive}),p=piece(g),own=piece(g,'red',1),ally=piece(g,'yellow');own.step=0;place(g,ally,cellAt(g,p,0));roll(g);assert.equal(legalMoves(g).some(m=>!m.exit),optionalFive);assert.ok(legalMoves(g).some(m=>m.exit));
  }
  const g=create(),p=piece(g),ally=piece(g,'yellow');p.step=1;place(g,ally,cellAt(g,p,3));const old=ally.step;rollDice(g,{value:2,seed:1,now:0});move(g,p);assert.equal(ally.step,old);assert.equal(g.stats.red.captures,0);
});

test('los bots evitan la captura aliada opcional y respetan una salida obligatoria',()=>{
  for(const optionalFive of [true,false]){
    const g=create({optionalFive}),p=piece(g),own=piece(g,'red',1),ally=piece(g,'yellow');own.step=0;place(g,ally,cellAt(g,p,0));roll(g);for(const level of ['normal','advanced'])assert.equal(chooseBotMove(g,level,()=>.9).exit,!optionalFive);
  }
});

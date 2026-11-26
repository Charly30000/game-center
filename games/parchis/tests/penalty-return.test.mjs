import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../domain/settings.mjs';
import {createMatch,rollDice,cellAt,lastSafe,publicView} from '../domain/engine.mjs';
import {createRules} from '../domain/game.mjs';
import {boardLayout} from '../public/board-layout.js';
import {pieceLayout} from '../public/piece-layout.js';
import {sampleStep,movementCamera} from '../public/step-motion.js';

const players=[{id:'a',name:'Ana',seat:0,team:1},{id:'b',name:'Luis',seat:1,team:2}];
test('la penalización regresa en línea recta después del dado en todos los tamaños, colores y sentidos',()=>{
  for(const board of [3,4,5,6])for(const counterclockwise of [true,false])for(let seat=0;seat<board;seat++){
    const g=createMatch(players.map((p,i)=>({...p,seat:(seat+i)%board})),{...defaults,board,counterclockwise,protectLastSafe:false},0),p=g.pieces[0];p.step=lastSafe(g);g.sixes=2;g.lastDie=p.id;
    const from=cellAt(g,p),untouched=g.pieces.slice(1).map(p=>({...p}));rollDice(g,{value:6,seed:1,now:100});
    const a=g.animation,track=a.tracks[0],layout=boardLayout(g.settings),before=pieceLayout(a.beforePieces,g.settings,layout),after=pieceLayout(publicView(g).pieces,g.settings,layout),route=[before.get(p.id),after.get(p.id)];
    assert.equal(p.step,-1);assert.equal(g.turn,1);assert.equal(g.stats.a.penalties,1);assert.equal(g.stats.a.captures,0);assert.equal(g.stats.a.lost,0);assert.equal(g.lastEvent,undefined);assert.deepEqual(g.pieces.slice(1),untouched);
    assert.equal(a.startedAt,100+g.die.duration);assert.equal(track.motion,'direct');assert.equal(track.fromCell,from);assert.deepEqual(track.path,[cellAt(g,p)]);assert.equal(track.duration,600);assert.equal(a.duration,280+600+420);assert.equal(g.notBefore,a.startedAt+a.duration);assert.equal(g.turnStartedAt,g.notBefore);
    assert.deepEqual(sampleStep(track,route,0,a.stepDuration),{x:route[0].x,y:route[0].y,lift:0,scale:1});
    for(const t of [0,.1,.25,.5,.9,1]){const elapsed=track.offset+t*track.duration,pose=sampleStep(track,route,elapsed,a.stepDuration);assert.ok(Math.abs(pose.x-(route[0].x+(route[1].x-route[0].x)*t))<1e-8);assert.ok(Math.abs(pose.y-(route[0].y+(route[1].y-route[0].y)*t))<1e-8);assert.equal(pose.lift,0);const view=movementCamera(a,[route],[pose],elapsed);assert.equal(view.x,pose.x);assert.equal(view.y,pose.y);}
    assert.equal(movementCamera(a,[route],[route[1]],a.duration),null);
  }
});
test('no se crea un regreso si no hay ficha penalizable, está protegida o la regla no la devuelve',()=>{
  for(const scenario of ['none','safe','lane','skip','continue']){
    const g=createMatch(players,{...defaults},0),p=g.pieces[0];g.sixes=2;
    if(scenario!=='none'){p.step=scenario==='safe'?12:scenario==='lane'?lastSafe(g)+1:1;g.lastDie=p.id;}
    if(['skip','continue'].includes(scenario))g.settings.threeSixes=scenario;
    rollDice(g,{value:6,seed:1,now:0});assert.equal(g.animation,undefined);assert.equal(g.stats.a.penalties,0);
  }
});
test('el servidor revela el regreso al acabar el dado y bloquea el siguiente turno hasta terminar la animación',()=>{
  let time=0;const g=createMatch(players,{...defaults,protectLastSafe:false},0),p=g.pieces[0],rules=createRules({now:()=>time,die:()=>6,seed:()=>1}),room={match:g,players:new Map(players.map(p=>[p.id,{clientId:p.id}]))};p.step=7;g.sixes=2;g.lastDie=p.id;
  rules.action({room,player:g.players[0],role:'player',type:'roll',payload:{revision:g.revision}});
  assert.equal(g.publicData.phase,'rolling');assert.equal(g.publicData.pieces[0].step,7);assert.equal(g.publicData.animation,null);assert.equal(g.publicData.turnId,'a');assert.equal(g.publicData.notBefore,1100);
  time=1099;assert.equal(rules.tick({room,observed:true,now:time}),null);time=1100;assert.equal(rules.tick({room,observed:false,now:time}),null);
  assert.equal(rules.tick({room,observed:true,now:time}).changed,true);assert.equal(g.publicData.animation.startedAt,1100);assert.equal(g.publicData.animation.beforePieces[0].step,7);assert.equal(g.publicData.turnId,'b');assert.equal(g.publicData.notBefore,2400);
  assert.throws(()=>rules.action({room,player:g.players[1],role:'player',type:'roll',payload:{revision:g.revision}}),/termine el movimiento/);
  time=2399;assert.equal(rules.tick({room,observed:true,now:time}),null);time=2400;rules.action({room,player:g.players[1],role:'player',type:'roll',payload:{revision:g.revision}});assert.equal(g.publicData.phase,'rolling');assert.equal(g.stats.b.rolls,1);
});

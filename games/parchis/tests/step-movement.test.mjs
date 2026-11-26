import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,updateSettings} from '../domain/settings.mjs';
import {createMatch,rollDice,movePiece,cellAt,lastSafe,goal,publicView} from '../domain/engine.mjs';
import {createRules} from '../domain/game.mjs';
import {boardLayout} from '../public/board-layout.js';
import {pieceLayout} from '../public/piece-layout.js';
import {sampleStep,movementCamera} from '../public/step-motion.js';
import {createAnnouncementQueue} from '../public/announcements.js';
const players=[{id:'a',name:'Ana',seat:0,team:1},{id:'b',name:'Luis',seat:1,team:2}];
const create=settings=>createMatch(players,{...defaults,...settings},0);
function routes(g){const a=g.animation,layout=boardLayout(g.settings),before=pieceLayout(a.beforePieces,g.settings,layout),after=pieceLayout(publicView(g).pieces,g.settings,layout);return a.tracks.map(track=>{const route=[before.get(track.pieceId),...track.path.map(cell=>layout.points.get(cell))];route[route.length-1]=after.get(track.pieceId);return route;});}
function place(g,p,cell){p.step=Array.from({length:lastSafe(g)+1},(_,i)=>i).find(step=>cellAt(g,p,step)===cell);assert.notEqual(p.step,undefined);}

test('el movimiento siempre recorre las casillas y solo el seguimiento de TV es opcional',()=>{
  assert.equal(defaults.tvFollowMovement,true);assert.equal(updateSettings(defaults,{tvFollowMovement:false}).tvFollowMovement,false);assert.throws(()=>updateSettings(defaults,{tvFollowMovement:'true'}));
  assert.equal(Object.hasOwn(defaults,'stepMovement'),false);assert.throws(()=>updateSettings(defaults,{stepMovement:false}));
  const timelines=[];
  for(const tvFollowMovement of [true,false]){
    const g=create({tvFollowMovement});g.pieces[0].step=1;rollDice(g,{value:6,seed:1,now:0});movePiece(g,g.pieces[0].id,1100);assert.equal(g.animation.duration,2260);assert.equal(g.animation.style,'step');assert.equal(g.notBefore,3360);assert.ok(g.animation.beforePieces);timelines.push(g.animation);
  }
  assert.deepEqual(timelines[0],timelines[1]);
});
test('cada casilla tiene elevación, aterrizaje y pausa, también con premios largos y ambos sentidos',()=>{
  for(const board of [3,4,5,6])for(const counterclockwise of [true,false])for(const steps of [1,6,12,20]){
    const g=create({board,counterclockwise});g.pieces[0].step=1;rollDice(g,{value:3,seed:1,now:0});g.steps=steps;movePiece(g,g.pieces[0].id,1100);
    const a=g.animation,track=a.tracks[0],route=routes(g)[0];assert.equal(a.style,'step');assert.equal(track.path.length,steps);assert.equal(g.notBefore,1100+a.duration);
    for(let i=0;i<steps;i++){
      const airborne=sampleStep(track,route,track.offset+(i+.38)*a.stepDuration,a.stepDuration);assert.ok(airborne.lift>19&&airborne.scale>1.13);
      const landed=sampleStep(track,route,track.offset+(i+.9)*a.stepDuration,a.stepDuration);assert.ok(Math.abs(landed.x-route[i+1].x)<1e-8&&Math.abs(landed.y-route[i+1].y)<1e-8);assert.ok(Math.abs(landed.lift)<1e-8);
    }
    const end=sampleStep(track,route,a.duration,a.stepDuration);assert.equal(end.x,route.at(-1).x);assert.equal(end.y,route.at(-1).y);
  }
});
test('las capturas se anuncian al aterrizar, sin perder el aviso por recibirse antes',()=>{
  const g=create(),p=g.pieces[0],victim=g.pieces.find(piece=>piece.owner==='b');p.step=1;place(g,victim,cellAt(g,p,3));const old=victim.step;rollDice(g,{value:2,seed:1,now:0});movePiece(g,p.id,1100);
  const a=g.animation,arrival=a.startedAt+a.arrivalAt;assert.equal(victim.step,-1);assert.equal(a.beforePieces.find(piece=>piece.id===victim.id).step,old);assert.equal(g.lastEvent.startedAt,arrival);assert.deepEqual(a.tracks[0].captures,[victim.id]);
  const queue=createAnnouncementQueue(),state={roundId:'round',role:'tv',game:publicView(g)};assert.equal(queue.update(state,1100),null);assert.equal(queue.update(state,arrival-1),null);assert.equal(queue.update(state,arrival).kind,'capture');assert.match(queue.update(state,arrival).detail,/Luis/);
});
test('la salida doble mueve ambas fichas por separado y mantiene el orden del premio',()=>{
  const g=create({doubleAlways:true}),p=g.pieces[0],victim=g.pieces.find(piece=>piece.owner==='b');place(g,victim,cellAt(g,p,0));rollDice(g,{value:5,seed:1,now:0});movePiece(g,p.id,1100);
  const a=g.animation;assert.equal(a.tracks.length,2);assert.deepEqual(a.tracks.map(track=>track.from),[-1,-1]);assert.equal(a.tracks[0].captures.length,0);assert.deepEqual(a.tracks[1].captures,[victim.id]);assert.equal(a.tracks[1].offset,a.tracks[0].offset+a.tracks[0].duration+a.leadIn);assert.equal(g.lastEvent.startedAt,1100+a.arrivalAt);assert.deepEqual(g.bonuses,[20]);
  const r=routes(g),time=a.tracks[1].offset+a.stepDuration*.38,poses=a.tracks.map((track,i)=>sampleStep(track,r[i],time,a.stepDuration)),camera=movementCamera(a,r,poses,time);assert.ok(camera.zoom>2);assert.equal(camera.x,poses[1].x);assert.equal(camera.y,poses[1].y);assert.equal(movementCamera(a,r,poses,a.duration),null);
});
test('el pasillo y la meta se recorren en orden sin perder ninguna casilla',()=>{
  for(const board of [3,4,5,6]){
    const g=create({board}),p=g.pieces[0];p.step=lastSafe(g)-1;rollDice(g,{value:3,seed:1,now:0});g.steps=goal(g)-p.step;movePiece(g,p.id,1100);const a=g.animation,route=routes(g)[0];assert.ok(a.path.some(cell=>cell.startsWith('l')));assert.equal(a.path.at(-1),'g0');assert.equal(route.length,a.path.length+1);
  }
});
test('la cámara se acerca, sigue las casillas y retorna exactamente al tablero completo',()=>{
  const g=create();g.pieces[0].step=1;rollDice(g,{value:3,seed:1,now:0});movePiece(g,g.pieces[0].id,1100);const a=g.animation,r=routes(g),posesAt=t=>a.tracks.map((track,i)=>sampleStep(track,r[i],t,a.stepDuration));
  assert.deepEqual(movementCamera(a,r,posesAt(0),0),{x:500,y:500,zoom:1});const t=a.leadIn+a.stepDuration*.5,pose=posesAt(t)[0],camera=movementCamera(a,r,posesAt(t),t);assert.equal(camera.x,pose.x);assert.equal(camera.y,pose.y);assert.equal(camera.zoom,2.35);
  assert.ok(movementCamera(a,r,posesAt(a.duration-1),a.duration-1).zoom<1.001);assert.equal(movementCamera(a,r,posesAt(a.duration),a.duration),null);
});
test('el resultado espera a que termine el recorrido y la cámara vuelva, sin adelantar la siguiente acción',()=>{
  let now=0;const rules=createRules({now:()=>now,die:()=>1}),g=create({pieces:1});g.pieces[0].step=goal(g)-1;rollDice(g,{value:1,seed:1,now:0});now=1100;
  const room={match:g,players:new Map(players.map(player=>[player.id,{...player,clientId:player.id}]))},result=rules.action({room,player:players[0],role:'player',type:'move',payload:{pieceId:g.pieces[0].id,revision:g.revision}});
  assert.equal(result,null);assert.ok(g.result);assert.equal(g.pendingResult,true);assert.equal(rules.tick({room,observed:true,now:g.notBefore-1}),null);assert.throws(()=>rules.action({room,player:players[0],role:'player',type:'roll',payload:{revision:g.revision}}));
  now=g.notBefore;assert.equal(rules.tick({room,observed:false,now}),null);assert.deepEqual(rules.tick({room,observed:true,now}).result.winners,['a']);assert.equal(g.pendingResult,false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../domain/settings.mjs';
import {createMatch,rollDice,movePiece,cellAt,lastSafe,publicView} from '../domain/engine.mjs';
import {boardLayout} from '../public/board-layout.js';
import {pieceLayout} from '../public/piece-layout.js';
import {sampleCapture,sampleStep,movementCamera} from '../public/step-motion.js';
const players=[{id:'a',name:'Ana',seat:0,team:1},{id:'b',name:'Luis',seat:1,team:2}];
const create=settings=>createMatch(players,{...defaults,...settings},0);
function place(g,p,cell){p.step=Array.from({length:lastSafe(g)+1},(_,step)=>step).find(step=>cellAt(g,p,step)===cell);assert.notEqual(p.step,undefined);}

test('la ficha capturada permanece hasta el aterrizaje y vuelve en línea recta a su casa en todos los tableros',()=>{
  for(const board of [3,4,5,6])for(const counterclockwise of [true,false]){
    const g=create({board,counterclockwise,exitLastOnly:false}),p=g.pieces[0],victims=g.pieces.filter(p=>p.owner==='b').slice(0,2);for(const victim of victims)place(g,victim,cellAt(g,p,0));rollDice(g,{value:5,seed:1,now:0});movePiece(g,p.id,1100);
    const a=g.animation,layout=boardLayout(g.settings),before=pieceLayout(a.beforePieces,g.settings,layout),after=pieceLayout(publicView(g).pieces,g.settings,layout),arrival=a.tracks[0].offset+a.tracks[0].duration;assert.equal(a.captureDuration,600);assert.equal(a.returnAt,arrival+600);assert.equal(g.notBefore,1100+a.returnAt+a.returnDuration);assert.equal(g.lastEvent.startedAt,1100+arrival);
    for(const victim of victims){const start=before.get(victim.id),end=after.get(victim.id);assert.deepEqual(sampleCapture(start,end,arrival-1,arrival,600),{x:start.x,y:start.y});for(const t of [.1,.25,.5,.9,1]){const pose=sampleCapture(start,end,arrival+t*600,arrival,600);assert.ok(Math.abs(pose.x-(start.x+(end.x-start.x)*t))<1e-8);assert.ok(Math.abs(pose.y-(start.y+(end.y-start.y)*t))<1e-8);}assert.equal(victim.step,-1);}
  }
});

test('las capturas de ambas salidas dobles se completan antes de continuar con la siguiente ficha',()=>{
  const g=create({doubleAlways:true}),p=g.pieces[0],victims=g.pieces.filter(p=>p.owner==='b').slice(0,2);for(const [i,victim] of victims.entries()){place(g,victim,cellAt(g,p,0));victim.arrived=i+1;}rollDice(g,{value:5,seed:1,now:0});movePiece(g,p.id,1100);const a=g.animation;assert.equal(a.tracks.length,2);assert.equal(a.tracks[0].captures.length,1);assert.equal(a.tracks[1].captures.length,1);assert.equal(a.tracks[1].offset,a.tracks[0].offset+a.tracks[0].duration+a.captureDuration+a.leadIn);assert.equal(a.returnAt,a.arrivalAt+a.captureDuration);
});

test('la cámara espera el regreso de las víctimas y después recupera el tablero completo',()=>{
  const g=create({exitLastOnly:false}),p=g.pieces[0],victims=g.pieces.filter(p=>p.owner==='b').slice(0,2);for(const victim of victims)place(g,victim,cellAt(g,p,0));rollDice(g,{value:5,seed:1,now:0});movePiece(g,p.id,1100);const a=g.animation,layout=boardLayout(g.settings),before=pieceLayout(a.beforePieces,g.settings,layout),after=pieceLayout(publicView(g).pieces,g.settings,layout),routes=a.tracks.map(track=>[before.get(track.pieceId),...track.path.map(cell=>layout.points.get(cell))]);routes[0][routes[0].length-1]=after.get(p.id);const t=a.arrivalAt+a.captureDuration/2,poses=a.tracks.map((track,i)=>sampleStep(track,routes[i],t,a.stepDuration)),captureRoutes=[victims.map(victim=>({start:before.get(victim.id),end:after.get(victim.id)}))],camera=movementCamera(a,routes,poses,t,captureRoutes),expected=captureRoutes[0].map(path=>sampleCapture(path.start,path.end,t,a.arrivalAt,a.captureDuration));assert.equal(camera.zoom,2.35);assert.equal(camera.x,expected.reduce((sum,p)=>sum+p.x,0)/expected.length);assert.equal(camera.y,expected.reduce((sum,p)=>sum+p.y,0)/expected.length);assert.equal(movementCamera(a,routes,poses,a.duration,captureRoutes),null);
});

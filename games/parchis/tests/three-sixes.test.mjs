import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../domain/settings.mjs';
import {createMatch,rollDice,movePiece,cellAt,lastSafe,goal,safeCell} from '../domain/engine.mjs';
import {createRules} from '../domain/game.mjs';

const players=(seat,board=4)=>[{id:'a',name:'Ana',seat,team:1},{id:'b',name:'Luis',seat:(seat+2)%board,team:2}];
const create=settings=>createMatch(players(0),{...defaults,...settings},0);
const roll=g=>rollDice(g,{value:6,seed:1,now:g.notBefore});
const move=(g,p)=>movePiece(g,p.id,g.notBefore);

test('tres seises respetan todos los seguros, colores, sentidos y tamaños cuando la protección está activa',()=>{
  for(const board of [3,4,5,6])for(const counterclockwise of [true,false])for(let seat=0;seat<board;seat++)for(const protectLastSafe of [true,false]){
    for(let step=0;step<=board*17+3;step++){
      const g=createMatch(players(seat,board),{...defaults,board,counterclockwise,protectLastSafe},0),p=g.pieces[0];p.step=step;g.pieces[1].step=1;g.sixes=2;g.lastDie=p.id;
      const protectedPiece=step>lastSafe(g)||protectLastSafe&&safeCell(cellAt(g,p),g);
      roll(g);assert.equal(p.step,protectedPiece?step:-1,JSON.stringify({board,counterclockwise,seat,protectLastSafe,step}));assert.equal(g.pieces[1].step,1);assert.equal(g.stats.a.penalties,protectedPiece?0:1);assert.equal(g.turn,1);
    }
  }
});

test('dos movimientos reales de seis terminan en un seguro normal y el tercer seis conserva la ficha',()=>{
  for(const counterclockwise of [true,false])for(const protectLastSafe of [true,false]){
    const g=create({counterclockwise,protectLastSafe}),p=g.pieces[0];
    // Both directions have a safe square twelve steps after leaving home.
    p.step=0;roll(g);move(g,p);roll(g);move(g,p);assert.equal(p.step,12);assert.ok(safeCell(cellAt(g,p),g));assert.notEqual(p.step,lastSafe(g));assert.equal(g.sixes,2);
    roll(g);assert.equal(p.step,protectLastSafe?12:-1);assert.equal(g.turn,1);
  }
});

test('los premios no cambian la ficha penalizable y la protección usa su posición actual',()=>{
  for(const moveSamePiece of [true,false]){
    const g=create(),p=g.pieces[0],other=g.pieces[1],victim=g.pieces.find(piece=>piece.owner==='b');p.step=moveSamePiece?9:1;other.step=4;
    const captureStep=p.step+12,target=cellAt(g,p,captureStep);victim.step=Array.from({length:lastSafe(g)+1},(_,step)=>step).find(step=>cellAt(g,victim,step)===target);assert.notEqual(victim.step,undefined);
    roll(g);move(g,p);roll(g);move(g,p);assert.deepEqual(g.bonuses,[20]);move(g,moveSamePiece?p:other);assert.equal(g.lastDie,p.id);
    const step=p.step;assert.equal(safeCell(cellAt(g,p),g),moveSamePiece);roll(g);assert.equal(p.step,moveSamePiece?step:-1);if(!moveSamePiece)assert.equal(other.step,24);
  }
});

test('el servidor conserva el seguro durante el giro y publica la penalización solo cuando corresponde',()=>{
  for(const protectLastSafe of [true,false]){
    let time=0;const g=create({protectLastSafe}),p=g.pieces[0],rules=createRules({now:()=>time,die:()=>6,seed:()=>1}),room={match:g,players:new Map()};p.step=12;g.sixes=2;g.lastDie=p.id;
    rules.action({room,player:g.players[0],role:'player',type:'roll',payload:{revision:g.revision}});assert.equal(g.publicData.phase,'rolling');assert.equal(g.publicData.pieces[0].step,12);assert.equal(p.step,protectLastSafe?12:-1);
    time=1099;assert.equal(rules.tick({room,observed:true,now:time}),null);time=1100;rules.tick({room,observed:true,now:time});assert.equal(g.publicData.pieces[0].step,protectLastSafe?12:-1);assert.equal(g.publicData.turnId,'b');
  }
});

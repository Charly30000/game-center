import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../domain/settings.mjs';
import {createMatch,rollDice,movePiece,legalMoves,chooseBotMove,goal} from '../domain/engine.mjs';
for(const board of [3,4,5,6])test(`partida completa de bots y conservación de fichas: ${board} colores`,()=>{
  let seed=board+123,time=0;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const players=Array.from({length:board},(_,i)=>({id:`bot-${i}`,name:`CPU ${i+1}`,avatar:i,team:i+1}));
  const g=createMatch(players,{...defaults,board},time);let actions=0;
  while(!g.result&&actions++<30000){time=Math.max(time+1,g.notBefore);if(g.phase==='roll')rollDice(g,{value:1+Math.floor(random()*6),seed:seed,now:time});else{const move=chooseBotMove(g,'advanced',random);assert.ok(move&&legalMoves(g).some(m=>m.pieceId===move.pieceId));movePiece(g,move.pieceId,time);}assert.equal(g.pieces.length,board*4);assert.ok(g.pieces.every(p=>Number.isInteger(p.step)&&p.step>=-1&&p.step<=goal(g)));}
  assert.ok(g.result,`La simulación no finalizó tras ${actions} acciones`);assert.equal(g.result.winners.length,1);
});

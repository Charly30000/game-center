import test from 'node:test';
import assert from 'node:assert/strict';
import {resultsContent} from '../public/results.js';
import {towardsBoard} from '../public/hand-gesture.js';
test('el empate se distingue de victoria y derrota y solo destaca a los empatados',()=>{
  const players=[{id:'a',name:'Uno'},{id:'b',name:'Dos'},{id:'c',name:'Tres'}];
  for(const [role,id]of [['tv',null],['player','a'],['player','c']]){
    const html=resultsContent({role,me:{id,playing:true},players,game:{seats:players,scores:{a:10,b:20,c:30},result:{winners:['a','b'],reason:'blocked',points:1,totals:[]}}},{escape:String,image:()=>'',button:()=>''});
    assert.match(html,role==='tv'||id==='a'?/¡Empate!/:/Perdiste/);assert.match(html,/Cada empatado suma 1 punto/);
    assert.equal((html.match(/winner-card/g)||[]).length,2);assert.match(html,/Empate en esta partida/);
  }
});
test('resultados incluyen puntuados y ganador actual incluso a cero, sin destacar ganadores anteriores',()=>{
  const players=[{id:'a',name:'Actual'},{id:'b',name:'Anterior'},{id:'c',name:'Sin puntos'}];
  const html=resultsContent({role:'tv',players,game:{seats:players,scores:{a:0,b:25,c:0},result:{winners:['a'],reason:'blocked',totals:[]}}},{escape:String,image:()=>'',button:()=>''});
  assert.ok(html.includes('Anterior')&&html.includes('Actual')&&!html.includes('Sin puntos'));
  assert.equal((html.match(/winner-card/g)||[]).length,1);assert.match(html,/Ganador de esta partida/);assert.match(html,/25 puntos/);
});
test('el arrastre empieza hacia el tablero en vertical y horizontal, conservando la ordenación',()=>{
  const rack={left:600,right:900,top:100,bottom:600,width:300,height:500},board={left:0,top:100,width:580,height:500};
  assert.equal(towardsBoard({x:750,y:300,mode:'pending'},{x:720,y:300},rack,board),true);
  assert.equal(towardsBoard({x:750,y:300,mode:'pending'},{x:750,y:270},rack,board),false);
  assert.equal(towardsBoard({x:750,y:300,mode:'reorder'},{x:620,y:300},rack,board),false);
  assert.equal(towardsBoard({x:750,y:300,mode:'reorder'},{x:580,y:300},rack,board),true);
  assert.equal(towardsBoard({x:200,y:750,mode:'pending'},{x:200,y:720},{left:0,right:400,top:600,bottom:900,width:400,height:300},{left:0,top:0,width:400,height:580}),true);
});

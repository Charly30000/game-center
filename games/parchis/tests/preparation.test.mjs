import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GameHub} from '../domain/hub.mjs';
import {createRules} from '../domain/game.mjs';
import {createMatch,cellAt,publicView} from '../domain/engine.mjs';
import {defaults} from '../domain/settings.mjs';
import {rollStartingOrder,settleStartingOrder} from '../domain/starting-order.mjs';
import {boardLayout} from '../public/board-layout.js';
import {pieceLayout} from '../public/piece-layout.js';
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
const players=[{id:'a',name:'Ana',avatar:0,seat:2,team:1},{id:'b',name:'Luis',avatar:1,seat:0,team:2},{id:'c',name:'Eva',avatar:2,seat:1,team:2}];
function setup(){const hub=new GameHub(config),roomId=[...hub.rooms.keys()][0];hub.connect('tv',{role:'tv',roomId});hub.connect('p',{role:'player',roomId});hub.action('p','profile',{name:'Ana',avatar:0});const tv=(type,p={})=>hub.action('tv',type,{roundId:hub.view('tv').roundId,...p});const own=(type,p)=>hub.action('p',type,{roundId:hub.view('p').roundId,...p});return {hub,roomId,tv,own};}
test('cada jugador elige su equipo y casa; TV solo configura los bots',()=>{
 const {hub,roomId,tv,own}=setup(),id=hub.view('p').me.id;tv('set-bot-count',{count:1});const bot=hub.view('tv').players.find(p=>p.bot);assert.equal(bot.level,'normal');
 tv('settings',{teams:true});own('choose-seat',{seat:3});own('choose-team',{team:2});assert.equal(hub.view('p').me.seat,3);assert.equal(hub.view('p').me.team,2);
 assert.throws(()=>tv('set-team',{playerId:id,team:1}),{code:'FORBIDDEN'});assert.throws(()=>tv('set-bot-seat',{playerId:id,seat:2}),{code:'FORBIDDEN'});
 tv('set-bot-seat',{playerId:bot.id,seat:1});assert.throws(()=>own('choose-seat',{seat:1}));tv('set-bot-level',{playerId:bot.id,level:'advanced'});assert.equal(hub.rooms.get(roomId).players.get(bot.id).level,'advanced');
 assert.throws(()=>tv('settings',{board:3}));own('choose-seat',{seat:0});tv('settings',{board:3});assert.equal(hub.view('tv').settings.board,3);
});
test('plazas elegidas son atómicas y una elección no mueve al otro jugador',()=>{
 const {hub,roomId,own}=setup();hub.connect('other',{role:'player',roomId});hub.action('other','profile',{name:'Otro',avatar:1});own('choose-seat',{seat:2});
 assert.throws(()=>hub.action('other','choose-seat',{seat:2,roundId:hub.view('other').roundId}));assert.equal(hub.view('other').me.seat,null);
});
test('el sorteo relanza solo el empate y conserva los colores al ordenar',()=>{
 const m=createMatch(players,defaults,0),values=[6,6,2,4,2];let calls=0;const die=()=>values[calls++],seed=()=>7;
 rollStartingOrder(m,{die,seed,now:0});assert.equal(calls,3);assert.equal(m.orderRound.unique,false);assert.equal(settleStartingOrder(m,{die,seed,now:1000}),false);
 settleStartingOrder(m,{die,seed,now:1650});assert.equal(calls,5);assert.equal(m.orderRound.attempt,2);assert.equal(m.phase,'ordering');assert.equal(m.orderRound.rolls.find(r=>r.playerId==='c').rolling,false);
 settleStartingOrder(m,{die,seed,now:3300});assert.deepEqual(m.players.map(p=>p.id),['a','b','c']);assert.deepEqual(m.players.map(p=>p.seat),[2,0,1]);assert.equal(m.turn,0);assert.equal(m.phase,'roll');
});
test('no se filtran destinos, penalización o nuevo turno durante el giro',()=>{
 let time=0;const rules=createRules({now:()=>time,die:()=>6,seed:()=>2}),m=createMatch(players.slice(0,2),defaults,0),piece=m.pieces[0];piece.step=4;m.sixes=2;m.lastDie=piece.id;
 rules.action({room:{match:m},player:players[0],role:'player',type:'roll',payload:{revision:0}});
 assert.equal(m.publicData.phase,'rolling');assert.equal(m.publicData.turnId,'a');assert.equal(m.publicData.pieces[0].step,4);assert.equal(m.pieces[0].step,-1);assert.deepEqual(rules.privateView(m,'a').legalMoves,[]);
 time=1099;assert.equal(rules.tick({room:{match:m,players:new Map()},observed:true,now:time}),null);time=1100;rules.tick({room:{match:m,players:new Map()},observed:true,now:time});assert.equal(m.publicData.pieces[0].step,-1);assert.equal(m.publicData.turnId,'b');
});
test('dos fichas comparten casilla sin solaparse, en cualquier brazo o tamaño',()=>{
 for(const board of [3,4,5,6])for(const counterclockwise of [true,false]){
  const m=createMatch(players.slice(0,2),{...defaults,board,counterclockwise},0),layout=boardLayout(m.settings);
  for(const cell of layout.cells){const pieces=[{...m.pieces[0],cell:cell.id},{...m.pieces[1],cell:cell.id}],positions=pieceLayout(pieces,m.settings,layout),a=positions.get(pieces[0].id),b=positions.get(pieces[1].id);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=a.radius+b.radius);}
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {WebSocket} from 'ws';
import {createGameServer} from '../transport/server.mjs';
import {createRules} from '../domain/game.mjs';
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
test('WebSocket: dado autoritativo, solicitud duplicada, revisión y privacidad de credenciales',async()=>{
  let order=0;const server=createGameServer(config);server.hub.rules=createRules({die:()=>5,orderDie:()=>6-order++%6,seed:()=>123});server.listen(0,'127.0.0.1');await once(server,'listening');const connections=[];
  async function client(){
    const socket=new WebSocket(`ws://127.0.0.1:${server.address().port}/socket`),pending=new Map(),messages=[];let serial=0,state;
    connections.push(socket);socket.on('message',data=>{const m=JSON.parse(data);messages.push(m);if(m.type==='state')state=m;else if(pending.has(m.requestId)){const done=pending.get(m.requestId);pending.delete(m.requestId);done(m);}});await once(socket,'open');
    return {get state(){return state;},messages,request(type,payload={},id=String(++serial)){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(new Error('ACK ausente'));},5000);pending.set(id,m=>{clearTimeout(timer);resolve(m);});socket.send(JSON.stringify({type,payload,requestId:id}));});}};
  }
  try{
    const tv=await client(),phone=await client(),roomId=[...server.hub.rooms.keys()][0];await tv.request('hello',{role:'tv',roomId});const identity=await phone.request('hello',{role:'player',roomId});await phone.request('profile',{name:'Persona WS',avatar:0});let roundId=tv.state.roundId;
    await tv.request('add-bot',{roundId,level:'normal'});const started=await tv.request('start',{roundId});assert.equal(started.type,'ack');
    for(let i=0;i<400&&phone.state?.game?.phase!=='roll';i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal(phone.state.phase,'playing');roundId=phone.state.roundId;
    const request={roundId,revision:phone.state.game.revision,value:6,impulse:{x:999,y:-999}};
    const first=await phone.request('roll',request,'same-roll'),duplicate=await phone.request('roll',request,'same-roll');assert.deepEqual(duplicate,first);assert.equal(phone.state.game.die.value,5);assert.equal(phone.state.game.die.seed,123);assert.deepEqual(phone.state.game.die.impulse,{x:1,y:-1});assert.equal(server.hub.rooms.get(roomId).match.stats[identity.result.playerId].rolls,1);assert.deepEqual(phone.state.me.privateData.legalMoves,[]);
    const stale=await phone.request('roll',{...request,revision:0});assert.equal(stale.code,'STALE_TURN');for(let i=0;i<200&&phone.state.game.phase==='rolling';i++)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(phone.state.me.privateData.legalMoves.length);assert.equal(tv.state.game.legalMoves,undefined);assert.ok(!JSON.stringify(tv.messages).includes(identity.result.token));
    const clock=await tv.request('clock');assert.ok(Number.isFinite(clock.result.serverNow));
  }finally{connections.forEach(socket=>socket.close());await new Promise(resolve=>server.close(resolve));}
});

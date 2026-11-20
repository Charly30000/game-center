import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {WebSocket} from 'ws';
import {createGameServer} from '../transport/server.mjs';
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
test('transporte real: salud, manos privadas, deduplicación y revisiones',async t=>{
  const server=createGameServer(config),clients=[];server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(async()=>{for(const socket of clients)socket.close();await new Promise(resolve=>server.close(resolve));});
  const port=server.address().port;assert.deepEqual(await (await fetch(`http://127.0.0.1:${port}/health`)).json(),{ok:true});
  async function client(payload){
    const socket=new WebSocket(`ws://127.0.0.1:${port}/socket`);clients.push(socket);let serial=0;const pending=new Map();
    const peer={socket,state:null,request(type,data={},id=String(++serial)){return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});socket.send(JSON.stringify({type,payload:data,requestId:id}));});}};
    socket.on('message',raw=>{const message=JSON.parse(raw);if(message.type==='state')peer.state=message;const item=pending.get(message.requestId);if(item){pending.delete(message.requestId);message.type==='error'?item.reject(Object.assign(new Error(message.message),{code:message.code})):item.resolve(message.result);}});
    await once(socket,'open');await peer.request('hello',payload);return peer;
  }
  const tv=await client({role:'guest'}),{roomId}=await tv.request('create-room',{name:'Sala transporte'});await tv.request('hello',{role:'tv',roomId});
  const ana=await client({role:'player',roomId});await ana.request('profile',{name:'Ana',avatar:0});
  const beto=await client({role:'player',roomId});await beto.request('profile',{name:'Beto',avatar:1});
  await tv.request('start',{roundId:tv.state.roundId});
  // Un ping del protocolo actúa como barrera para haber recibido todos los estados previos.
  await ana.request('hello',{role:'player',roomId});await beto.request('hello',{role:'player',roomId});
  assert.ok(!JSON.stringify(tv.state).includes('"hand"'));assert.equal(ana.state.me.privateData.hand.length,7);
  const current=server.hub.rooms.get(roomId).game,player=current.seats[current.turn].name==='Ana'?ana:beto;
  const payload={roundId:player.state.roundId,gameId:current.id,revision:current.revision,tileId:current.opening,side:'right'};
  await player.request('play',payload,'play-first');await player.request('play',payload,'play-first');assert.equal(current.chain.length,1);
  await tv.request('hello',{role:'tv',roomId});await beto.request('hello',{role:'player',roomId});
  assert.deepEqual(tv.state.game.lastAction,beto.state.game.lastAction);assert.equal(tv.state.game.lastAction.tileId,current.opening);assert.equal(tv.state.game.lastAction.revision,current.revision);
  await assert.rejects(player.request('play',payload,'stale'),{code:'STALE_TURN'});
  await assert.rejects(player.request('play',{...payload,side:'left'},'play-first'),/reutilizado/);
});

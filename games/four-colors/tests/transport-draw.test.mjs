import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {WebSocket} from 'ws';
import {createGameServer} from '../transport/server.mjs';
import {createDeck} from '../domain/cards.mjs';
import {publish} from '../domain/game.mjs';

const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
async function connect(url){
  const socket=new WebSocket(url),pending=new Map(),waiting=new Set();let serial=0;
  const client={socket,state:null,request(type,payload,requestId=String(++serial)){
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending.delete(requestId);reject(Error(`Sin respuesta: ${type}`));},3000);
      pending.set(requestId,{resolve,reject,timer});socket.send(JSON.stringify({type,payload,requestId}));
    });
  },waitFor(predicate){
    if(predicate(client.state))return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const item={predicate,resolve,timer:setTimeout(()=>{waiting.delete(item);reject(Error('Estado esperado no recibido'));},3000)};waiting.add(item);
    });
  }};
  socket.on('message',raw=>{
    const message=JSON.parse(raw);
    if(message.type==='state'){client.state=message;for(const item of waiting)if(item.predicate(message)){waiting.delete(item);clearTimeout(item.timer);item.resolve();}return;}
    const item=pending.get(message.requestId);if(!item)return;pending.delete(message.requestId);clearTimeout(item.timer);
    message.type==='error'?item.reject(Object.assign(Error(message.message),{code:message.code})):item.resolve(message.result);
  });
  await once(socket,'open');return client;
}
function arrange(room,id,found){
  const match=room.match,cards=createDeck(),get=face=>cards.splice(cards.findIndex(card=>card.face===face),1)[0];
  match.discard=[get('red-5')];match.color='red';const mine=get('blue-3'),legal=cards.filter(card=>card.color==='red'||card.color==='wild'||card.value==='5'),others=cards.filter(card=>!legal.includes(card));
  if(found){const card=legal.splice(legal.findIndex(card=>card.face==='red-1'),1)[0];others.splice(Math.min(match.settings.drawLimit-1,4),0,card);}
  match.deck=others.reverse();match.privateData[id]={hand:[mine]};
  const other=match.order.find(playerId=>playerId!==id);match.privateData[other]={hand:legal};
  match.handStats=Object.fromEntries(match.order.map(playerId=>[playerId,{cardsReceived:match.privateData[playerId].hand.length,maxHandSize:match.privateData[playerId].hand.length}]));
  publish(match);return match.deck.length;
}

test('192 partidas por WebSocket: configuración, robo privado, límites, duplicados, revisión y reconexión',async()=>{
  let cases=0;
  for(const stackMode of ['none','same','mixed'])for(const penaltySkip of [false,true])for(const colorChoice of ['manual','random'])for(const drawMode of ['limit','until'])for(const drawLimit of [1,2,4,108])for(const found of [false,true]){
    const server=createGameServer(config),clients=[];server.listen(0,'127.0.0.1');await once(server,'listening');
    try{
      const url=`ws://127.0.0.1:${server.address().port}/socket`,tv=await connect(url);clients.push(tv);
      const roomId=[...server.hub.rooms.keys()][0];await tv.request('hello',{role:'tv',roomId});
      const phone=await connect(url),other=await connect(url);clients.push(phone,other);
      const identity=await phone.request('hello',{role:'player',roomId});await phone.request('profile',{name:'Persona uno',avatar:0});
      await other.request('hello',{role:'player',roomId});await other.request('profile',{name:'Persona dos',avatar:1});
      const settings={stackMode,penaltySkip,colorChoice,drawMode,drawLimit};
      await tv.request('settings',{roundId:tv.state.roundId,...settings,effects:false});
      await phone.waitFor(state=>state&&Object.entries(settings).every(([key,value])=>state.settings[key]===value));
      for(const [key,value]of Object.entries(settings)){assert.equal(tv.state.settings[key],value);assert.equal(phone.state.settings[key],value);}
      await tv.request('start',{roundId:tv.state.roundId});
      await phone.waitFor(state=>state?.phase==='playing');
      const room=server.hub.rooms.get(roomId),id=phone.state.me.id;
      for(const [key,value]of Object.entries(settings))assert.equal(room.match.settings[key],value);
      const available=arrange(room,id,found);server.hub.syncHands(room);server.hub.emit();
      const payload={roundId:room.roundId,revision:room.match.revision};
      await phone.request('draw',payload,'original-draw');
      await tv.waitFor(state=>state?.game?.revision===room.match.revision);
      const expected=found?Math.min(drawLimit,5):Math.min(available,drawMode==='until'?108:drawLimit);
      assert.equal(phone.state.me.privateData.hand.length,1+expected,JSON.stringify({settings,found,side:'phone',game:phone.state.game}));assert.equal(tv.state.game.counts[id],1+expected,JSON.stringify({settings,found,side:'tv',game:tv.state.game}));
      assert.equal(phone.state.game.awaitingPass,!found);assert.equal(tv.state.game.awaitingPass,!found);
      assert.equal(phone.state.me.privateData.playable.length,found?1:0);assert.equal(tv.state.me,null);
      assert.match(tv.state.clientBuild,/^[a-f0-9]{64}$/);assert.equal(phone.state.clientBuild,tv.state.clientBuild);
      const revision=room.match.revision,hand=JSON.stringify(phone.state.me.privateData.hand);
      await phone.request('draw',payload,'original-draw');assert.equal(room.match.revision,revision,'ACK duplicado sin otro robo');
      await assert.rejects(phone.request('draw',payload),{code:'STALE_TURN'});
      await assert.rejects(phone.request('draw',{...payload,revision}),found?/Juega la carta/:/Confirma el pase/);
      assert.equal(room.match.revision,revision);assert.equal(JSON.stringify(phone.state.me.privateData.hand),hand);
      if(found){
        await assert.rejects(phone.request('pass',{...payload,revision}),/No puedes pasar/);
        await phone.request('play',{...payload,revision,cardId:phone.state.me.privateData.playable[0],announce:true});
      }else{
        const closed=once(phone.socket,'close');phone.socket.close();await closed;
        const recovered=await connect(url);clients.push(recovered);await recovered.request('hello',{role:'player',roomId,token:identity.token});
        assert.equal(recovered.state.game.awaitingPass,true);assert.equal(recovered.state.game.turnId,id);assert.equal(JSON.stringify(recovered.state.me.privateData.hand),hand);
        await recovered.request('pass',{...payload,revision});assert.equal(room.match.awaitingPass,false);
        await assert.rejects(recovered.request('pass',{...payload,revision:room.match.revision}),{code:'NOT_YOUR_TURN'});
      }
      assert.notEqual(room.match.publicData.turnId,id);cases++;
    }finally{
      await Promise.all(clients.filter(client=>client.socket.readyState!==WebSocket.CLOSED).map(async client=>{const closed=once(client.socket,'close');client.socket.close();await closed;}));
      await new Promise(resolve=>server.close(resolve));
    }
  }
  assert.equal(cases,192);
});

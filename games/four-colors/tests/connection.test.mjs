import test from 'node:test';
import assert from 'node:assert/strict';
import {createConnection} from '../public/connection.js';

async function environment(run){
  const saved=Object.fromEntries(['location','localStorage','WebSocket'].map(key=>[key,globalThis[key]])),sockets=[],states=[],statuses=[],updates=[],storage=new Map();
  class Socket{
    static OPEN=1;
    constructor(){this.readyState=1;this.sent=[];sockets.push(this);}
    send(raw){this.sent.push(JSON.parse(raw));}
    close(){this.readyState=3;this.onclose?.();}
    receive(message){this.onmessage?.({data:JSON.stringify(message)});}
  }
  globalThis.location={href:'http://localhost/games/four-colors/?room=one',protocol:'http:',host:'localhost'};
  globalThis.localStorage={getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)};
  globalThis.WebSocket=Socket;
  const connection=createConnection({onState:state=>states.push(state),onStatus:value=>statuses.push(value),onError:error=>{throw error;},onRevoked:()=>{},onUpdate:()=>updates.push('reload')});
  async function open(socket=sockets.at(-1)){
    const pending=socket.onopen();const hello=socket.sent.at(-1);
    socket.receive({type:'ack',requestId:hello.requestId,result:{token:'private-session'}});await pending;
  }
  try{await open();await run({connection,sockets,states,statuses,updates,storage,open});}
  finally{connection.stop();for(const [key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
}

test('misma compilación: estados repetidos no recargan ni fabrican acciones',()=>environment(async({sockets,states,updates})=>{
  const socket=sockets[0],state={type:'state',role:'player',room:{id:'one'},clientBuild:'version-a',game:{awaitingPass:true}};
  socket.receive(state);socket.receive(state);assert.equal(states.length,2);assert.deepEqual(updates,[]);
  assert.deepEqual(socket.sent.map(message=>message.type),['hello']);
}));

test('cambio de compilación recarga una sola vez, conserva identidad y no entrega el estado a código antiguo',()=>environment(async({sockets,states,updates,storage})=>{
  const socket=sockets[0];socket.receive({type:'state',role:'player',clientBuild:'old'});
  const pending={type:'state',role:'player',clientBuild:'new',game:{awaitingPass:true}};
  socket.receive(pending);socket.receive(pending);
  assert.equal(states.length,1);assert.deepEqual(updates,['reload']);assert.equal(socket.readyState,3);
  assert.equal(storage.get('four-colors.session.one'),'private-session');assert.deepEqual(socket.sent.map(message=>message.type),['hello']);
}));

test('servidor anterior sin identificador sigue siendo compatible y no causa bucles de recarga',()=>environment(async({sockets,states,updates})=>{
  const socket=sockets[0];socket.receive({type:'state',role:'player'});socket.receive({type:'state',role:'player',clientBuild:'a'});socket.receive({type:'state',role:'player'});
  assert.equal(states.length,3);assert.deepEqual(updates,[]);
}));

test('un ACK tardío no duplica el robo y el siguiente estado conserva la espera de pase',()=>environment(async({connection,sockets,states,updates})=>{
  const socket=sockets[0],request=connection.request('draw',{roundId:'round',revision:0}),message=socket.sent.at(-1);
  socket.receive({type:'state',role:'player',clientBuild:'a',game:{revision:1,awaitingPass:true}});
  assert.equal(states.at(-1).game.awaitingPass,true);
  socket.receive({type:'ack',requestId:message.requestId,result:{}});await request;
  assert.equal(socket.sent.filter(message=>message.type==='draw').length,1);assert.deepEqual(updates,[]);
}));

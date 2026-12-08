import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {readFile} from 'node:fs/promises';
import {WebSocket} from 'ws';
import {createGameServer} from '../transport/server.mjs';
import {GameHub} from '../domain/hub.mjs';
import {createRules} from '../domain/game.mjs';
import {seeded} from './simulation.mjs';

const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url)));
function enter(hub,roomId,client,name,avatar=0){
  const session=hub.connect(client,{role:'player',roomId});
  hub.action(client,'profile',{name,avatar});
  return session;
}

test('pausa sin humanos, relevo a los 45 segundos y vuelta al mando con la misma cartera',()=>{
  let time=100;
  const hub=new GameHub(config,{now:()=>time,rules:createRules({random:seeded(26)})});
  const room=[...hub.rooms.values()][0];
  hub.connect('tv',{role:'tv',roomId:room.id});
  enter(hub,room.id,'a','Vega');enter(hub,room.id,'b','Alba',1);
  hub.action('tv','start',{roundId:room.roundId});
  const first=hub.view('a').game.turnId;
  const active=hub.view('a').me.id===first?'a':'b',other=active==='a'?'b':'a';
  const credentials=room.players.get(first).token;
  hub.detach(active);time+=44999;hub.tick();
  assert.equal(room.match.publicData.revision,0);
  hub.detach(other);time+=50000;hub.tick();assert.equal(room.match.publicData.revision,0);
  const rival=[...room.players.values()].find(p=>p.id!==first);
  hub.connect('rival',{role:'player',roomId:room.id,token:rival.token});
  hub.tick();assert.equal(room.match.publicData.revision,1);
  const before=structuredClone(room.match.publicData.players.find(p=>p.id===first));
  hub.connect('nuevo',{role:'player',roomId:room.id,token:credentials});
  assert.equal(hub.view('nuevo').me.id,first);
  assert.deepEqual(hub.view('nuevo').game.players.find(p=>p.id===first),before);
  time+=5000;hub.tick();assert.equal(room.match.publicData.revision,1);
});

test('ocho plazas, nombres reservados con bots entre salas y clasificación de los automáticos',()=>{
  const hub=new GameHub(config,{rules:createRules({random:seeded(7)})});
  const room=[...hub.rooms.values()][0];
  hub.connect('tv',{role:'tv',roomId:room.id});
  enter(hub,room.id,'a','Vega');
  hub.action('tv','settings',{roundId:room.roundId,botCount:7});
  hub.action('tv','start',{roundId:room.roundId});
  const roster=hub.view('tv').players;
  assert.equal(roster.length,8);assert.equal(new Set(roster.map(p=>p.name)).size,8);
  const bot=roster.find(p=>p.bot);
  const other=hub.makeNumberedRoom();
  hub.connect('b',{role:'player',roomId:other.id});
  assert.throws(()=>hub.action('b','profile',{name:' '+bot.name.toUpperCase()+' ',avatar:1}),{code:'NAME_TAKEN'});
  assert.throws(()=>hub.connect('impostor',{role:'player',roomId:room.id,claimPlayerId:bot.id}),{code:'SESSION_EXPIRED'});
  hub.complete(room.id,{winners:[bot.id],scores:{[bot.id]:1}},room.roundId);
  assert.equal(hub.view('tv').players.find(p=>p.id===bot.id).wins,1);
  hub.action('tv','restart',{roundId:room.roundId});
  assert.equal(hub.view('tv').game.players.length,8);
  assert.equal(hub.view('tv').players.find(p=>p.id===bot.id).wins,1);
});

async function device(url,sockets){
  const socket=new WebSocket(url),pending=new Map();
  sockets.push(socket);
  let serial=0,state;
  socket.on('message',data=>{
    const message=JSON.parse(data);
    if(message.type==='state'){state=message;return;}
    pending.get(message.requestId)?.(message);pending.delete(message.requestId);
  });
  await once(socket,'open');
  return {
    get state(){return state;},
    request(type,payload={},requestId=String(++serial)){
      return new Promise(resolve=>{
        pending.set(requestId,resolve);
        socket.send(JSON.stringify({type,payload,requestId}));
      });
    },
  };
}
test('WebSocket real: términos en dos TV, respuestas de los participantes y deduplicación',{timeout:25000},async t=>{
  const server=createGameServer(config),sockets=[];
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(async()=>{
    for(const socket of sockets)socket.terminate();
    await new Promise(resolve=>server.close(resolve));
  });
  const {port}=server.address(),url='ws://127.0.0.1:'+port+'/socket';
  assert.equal((await fetch('http://127.0.0.1:'+port+'/health')).status,200);
  const [tv,tv2,...mobiles]=await Promise.all(Array.from({length:5},()=>device(url,sockets)));
  const roomId=[...server.hub.rooms.keys()][0];
  for(const d of [tv,tv2])await d.request('hello',{role:'tv',roomId});
  for(const [i,d] of mobiles.entries()){
    await d.request('hello',{role:'player',roomId});
    await d.request('profile',{name:['Alba','Berta','Ciro'][i],avatar:i});
  }
  await tv.request('start',{roundId:tv.state.roundId});
  const a=mobiles.find(d=>d.state.me.id===tv.state.game.turnId);
  const [b,c]=mobiles.filter(d=>d!==a);
  const payload=()=>({revision:tv.state.game.revision,roundId:tv.state.roundId});
  assert.equal((await a.request('offer',{to:b.state.me.id,give:{cash:1},...payload()})).type,'error');
  const engine=server.hub.rooms.get(roomId).match.engine;
  const throws=[0,1];
  engine.random=()=>throws.shift()??0;
  assert.equal((await a.request('roll',payload())).type,'ack');
  const schedule=a.state.game.motion;
  assert.deepEqual(tv.state.game.motion,schedule);
  assert.deepEqual(schedule.clips.map(c=>c.type),['roll','move']);
  assert.equal(schedule.clips[1].at,schedule.clips[0].at+schedule.clips[0].duration);
  assert.equal((await a.request('buy',{...payload(),revision:a.state.game.revision})).code,'MOTION_IN_PROGRESS');
  await delay(Math.max(0,schedule.until-Date.now()+30));
  if(a.state.game.phase==='purchase'){
    assert.equal((await a.request('buy',{...payload(),revision:a.state.game.revision})).type,'ack');
    await delay(Math.max(0,a.state.game.motion.until-Date.now()+30));
  }
  assert.equal(a.state.game.phase,'end');
  assert.equal((await b.request('offer',{to:a.state.me.id,give:{cash:1},...payload()})).type,'error');
  const before=new Map(a.state.game.players.map(p=>[p.id,p.cash]));
  const terms={to:b.state.me.id,give:{cash:75},want:{cash:15},...payload(),revision:a.state.game.revision};
  assert.equal((await a.request('offer',terms,'trato')).type,'ack');
  assert.equal((await a.request('offer',terms,'trato')).type,'ack');
  assert.equal((await a.request('offer',{...terms,give:{cash:10}},'trato')).type,'error');
  assert.equal(a.state.me.privateData.offers.length,1);
  const offer=b.state.me.privateData.offers[0];
  assert.equal(offer.give.cash,75);
  assert.deepEqual(c.state.me.privateData.offers,[]);
  for(const d of [tv,tv2])assert.equal(d.state.game.pendingTrades[0].give.cash,75);
  assert(!c.state.game.events.find(e=>e.type==='trade-open').give);
  for(const d of [tv,tv2,c]){
    assert(!JSON.stringify(d.state).includes(offer.id));
    assert(!JSON.stringify(d.state).includes('"decks"'));
    assert(!JSON.stringify(d.state).includes('"token":"'));
  }
  assert.equal((await tv2.request('accept',{offerId:offer.id,...payload()})).code,'FORBIDDEN');
  const commands={offerId:offer.id,...payload()};
  assert.equal((await b.request('accept',commands)).code,'MOTION_IN_PROGRESS');
  await delay(Math.max(0,tv.state.game.motion.until-Date.now()+30));
  const responses=await Promise.all([b.request('accept',commands),b.request('accept',commands)]);
  assert.equal(responses.filter(r=>r.type==='ack').length,1);
  assert.equal(responses.filter(r=>r.code==='MOTION_IN_PROGRESS').length,1);
  const balances=new Map(tv.state.game.players.map(p=>[p.id,p.cash]));
  assert.equal(balances.get(a.state.me.id),before.get(a.state.me.id)-60);assert.equal(balances.get(b.state.me.id),before.get(b.state.me.id)+60);
  assert.deepEqual(tv.state.game,tv2.state.game);
  assert.equal(tv.state.game.motion.clips.length,1);
  assert.equal(tv.state.game.motion.clips[0].announcements.length,3);
  assert.equal((await a.request('end-turn',payload())).code,'MOTION_IN_PROGRESS');
  await delay(Math.max(0,tv.state.game.motion.until-Date.now()+30));
  const repeat=payload();
  const toss=await Promise.all([a.request('end-turn',repeat),a.request('end-turn',repeat)]);
  assert.equal(toss.filter(r=>r.type==='ack').length,1);
  assert.equal(tv.state.game.events.filter(e=>e.type==='roll').length,1);
});

test('el servidor conserva el turno público mientras se anuncia su cambio con un trato caducado',()=>{
  let time=100;
  const hub=new GameHub(config,{now:()=>time,rules:createRules({random:seeded(26)})});
  const room=[...hub.rooms.values()][0];
  hub.connect('tv',{role:'tv',roomId:room.id});
  const seats=[['a',enter(hub,room.id,'a','Vega')],['b',enter(hub,room.id,'b','Alba',1)]];
  hub.action('tv','start',{roundId:room.roundId});
  const {engine}=room.match;
  const first=engine.turnId;
  const [active]=seats.find(([,seat])=>seat.playerId===first);
  const [next,rival]=seats.find(([,seat])=>seat.playerId!==first);
  const send=(client,type,input={})=>hub.action(client,type,{roundId:room.roundId,revision:engine.revision,...input});
  engine.phase='end';
  send(active,'offer',{to:rival.playerId,give:{cash:10}});
  time=room.match.motion.until;
  send(active,'end-turn');
  assert.equal(engine.turnId,rival.playerId);
  assert.equal(hub.view('tv').game.turnId,first);
  assert.equal(hub.view(next).game.turnId,first);
  assert.throws(()=>send(next,'roll'),{code:'MOTION_IN_PROGRESS'});
  time=room.match.motion.until;
  hub.tick();
  assert.equal(hub.view('tv').game.turnId,rival.playerId);
  send(next,'roll');
});

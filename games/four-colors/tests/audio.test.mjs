import test from 'node:test';
import assert from 'node:assert/strict';
import {fourColorsCues} from '../public/audio-cues.js';
import {createFourColorsAudio} from '../public/game-audio.js';

function state(role='tv'){
  return {room:{id:'one'},roundId:'round-1',role,phase:'playing',me:role==='player'?{id:'a',playing:true}:null,
    game:{revision:1,turnId:'a',counts:{a:3,b:4},awaitingPass:false,recycleCount:0,lastEvent:{kind:'start'}}};
}
const kinds=(previous,next)=>fourColorsCues(previous,next).map(cue=>cue.kind);
function event(previous,lastEvent,patch={}){const next=structuredClone(previous);Object.assign(next.game,{revision:previous.game.revision+1,lastEvent},patch);return next;}

test('audio: estados iniciales, repetidos, atrasados y cambios de identidad no repiten sonidos',()=>{
  const current=state();assert.deepEqual(kinds(null,current),[]);assert.deepEqual(kinds(current,structuredClone(current)),[]);
  const old=event(current,{kind:'draw',playerId:'a',count:2},{revision:0});assert.deepEqual(kinds(current,old),[]);
  for(const patch of [{role:'guest'},{room:{id:'two'}},{roundId:'other'}, {role:'player',me:{id:'x',playing:true}}])assert.deepEqual(kinds(current,{...event(current,{kind:'play',playerId:'a',card:{value:'3'}}),...patch}),[]);
});
test('audio: inicio desde preparación y revancha; recuperar partida o resultados no reproduce el pasado',()=>{
  const next=state(),lobby={...next,phase:'lobby',game:null,roundId:'lobby'};
  assert.deepEqual(kinds(lobby,next),['start']);assert.deepEqual(kinds({...lobby,phase:'results'},next),['start']);
  assert.deepEqual(kinds(null,{...next,phase:'results',result:{winners:['a']}}),[]);
  const player=state('player');assert.deepEqual(kinds({...player,phase:'lobby',roundId:'before',game:null},player),['start','turn']);
});
test('audio: cartas especiales, color, acumulación y última carta tienen señales propias',()=>{
  const previous=state();
  for(const value of ['reverse','skip','3'])assert.deepEqual(kinds(previous,event(previous,{kind:'play',playerId:'a',card:{color:'red',value}})),[value==='3'?'play':value]);
  const next=event(previous,{kind:'play',playerId:'a',card:{color:'wild',value:'draw4'},pendingDraw:8},{counts:{a:1,b:4},recycleCount:1});
  assert.deepEqual(kinds(previous,next),['play','color','penalty','last','shuffle']);
  assert.deepEqual(kinds(next,structuredClone(next)),[]);
});
test('audio: cada móvil oye sus acciones, su turno y el pase pendiente; no las manos ajenas',()=>{
  const previous=state('player');
  assert.deepEqual(kinds(previous,event(previous,{kind:'draw',playerId:'b',count:2})),[]);
  assert.deepEqual(kinds(previous,event(previous,{kind:'draw',playerId:'a',count:0})),[]);
  assert.deepEqual(kinds(previous,event(previous,{kind:'draw',playerId:'a',count:2},{awaitingPass:true})),['draw','passRequired']);
  assert.deepEqual(kinds(previous,event(previous,{kind:'caught',playerId:'a',count:2})),['draw']);
  assert.deepEqual(kinds({...previous,game:{...previous.game,turnId:'b'}},event(previous,{kind:'pass',playerId:'b'})),['turn']);
  assert.deepEqual(kinds(previous,event(previous,{kind:'pass',playerId:'a'},{turnId:'b'})),['pass']);
  assert.deepEqual(kinds(previous,{...event(previous,{kind:'draw',playerId:'a',count:2}),me:{id:'a',playing:false}}),[]);
});
test('audio: resultado una vez por transición, con final suave para los demás jugadores',()=>{
  for(const role of ['tv','player']){
    const previous=state(role),next={...previous,phase:'results',result:{winners:['a']}};
    assert.deepEqual(kinds(previous,next),['victory']);assert.deepEqual(kinds(next,structuredClone(next)),[]);
    assert.deepEqual(kinds(previous,{...next,result:{winners:['b']}}),[role==='tv'?'victory':'finished']);
    assert.deepEqual(kinds(previous,{...next,result:{winners:[]}}),['finished']);
  }
});

const settle=()=>new Promise(resolve=>setImmediate(resolve));
function environment({storage=new Map(),resumeError=false,unsupported=false,resumeBehaviors=[],manualTimers=false}={}){
  const document=new EventTarget(),calls=[],voices=[],contexts=[],downloads=[],timers=new Map();document.hidden=false;
  class Context{
    constructor(){this.state='suspended';this.currentTime=1;this.destination={};contexts.push(this);}
    setState(value){this.state=value;this.onstatechange?.();}
    resume(){
      this.resumeCalls=(this.resumeCalls||0)+1;const behavior=resumeBehaviors.shift();
      if(resumeError||behavior==='reject')return Promise.reject(Error('blocked'));
      if(behavior==='pending')return new Promise(resolve=>{this.release=()=>{this.setState('running');resolve();};});
      this.setState(behavior==='interrupted'?'interrupted':'running');return Promise.resolve();
    }
    createGain(){return {gain:{value:0},connect(){},disconnect(){}};}
    decodeAudioData(data){return Promise.resolve(data);}
    createBufferSource(){const voice={connect(){},disconnect(){voice.closed=true;},start(){calls.push(voice.buffer.kind);},stop(){voice.stopped=true;}};voices.push(voice);return voice;}
    close(){this.setState('closed');return Promise.resolve();}
  }
  const host=Object.assign(new EventTarget(),{document,AudioContext:unsupported?undefined:Context,localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},fetch:async url=>{downloads.push(url.pathname);return {ok:true,arrayBuffer:async()=>({kind:url.pathname.split('/').at(-1).replace('.wav','')})};}});
  if(manualTimers){let serial=0;host.setTimeout=callback=>{timers.set(++serial,callback);return serial;};host.clearTimeout=id=>timers.delete(id);}
  const audio=createFourColorsAudio({host});
  const sync=(next,options={})=>audio.sync(next,{active:true,online:true,...options});
  return {host,audio,sync,calls,voices,contexts,storage,downloads,resumeBehaviors,expire(){for(const callback of [...timers.values()])callback();}};
}
test('audio: desbloqueo por gesto, silencio persistente y sin cola al reactivar',async()=>{
  const env=environment(),{audio,sync,calls}=env;const previous=state();sync(previous);
  sync(event(previous,{kind:'draw',playerId:'a',count:2}));assert.deepEqual(calls,[]);
  await audio.unlock();assert.equal(env.contexts.length,1);assert.equal(audio.unlocked,true);assert.deepEqual(calls,[]);
  const next=event(previous,{kind:'play',playerId:'a',card:{color:'red',value:'2'}},{revision:3});sync(next);await settle();assert.deepEqual(calls,['play']);
  await audio.toggle();assert.equal(audio.muted,true);assert.ok(env.voices.every(voice=>voice.stopped&&voice.closed));
  sync(event(next,{kind:'draw',playerId:'a',count:2}));await audio.toggle();assert.deepEqual(calls,['play']);
  await audio.toggle();const fresh=environment({storage:env.storage});assert.equal(fresh.audio.muted,true);await fresh.audio.unlock();assert.equal(fresh.contexts.length,0);
  audio.dispose();fresh.audio.dispose();
});
test('audio: desconectar, ocultar, salir, cambiar de sala y revocar detienen las voces',async()=>{
  for(const situation of ['offline','hidden','inactive','room','revoked']){
    const {host,audio,sync,calls,voices}=environment();let current=state();sync(current);await audio.unlock();
    current=event(current,{kind:'draw',playerId:'a',count:2});sync(current);await settle();assert.equal(calls.length,1);
    if(situation==='hidden'){host.document.hidden=true;host.document.dispatchEvent(new Event('visibilitychange'));}
    else sync(situation==='room'?{...current,room:{id:'two'}}:situation==='revoked'?{...current,role:'guest',me:null}:current,{online:situation!=='offline',active:situation!=='inactive'});
    assert.ok(voices.every(voice=>voice.stopped&&voice.closed),situation);
    if(situation==='hidden')host.document.hidden=false;
    sync(current);assert.equal(calls.length,1,'Recuperar no reproduce eventos pendientes');audio.dispose();
  }
});
test('audio: archivos cargados una vez y una descarga pendiente no suena después de silenciar',async()=>{
  const env=environment();let release;
  env.host.fetch=url=>{env.downloads.push(url.pathname);return new Promise(resolve=>{if(url.pathname.endsWith('/play.wav'))release=()=>resolve({ok:true,arrayBuffer:async()=>({kind:'play'})});});};
  env.sync(state());await env.audio.unlock();const pending=env.audio.feedback('play');await env.audio.toggle();release();await pending;
  assert.deepEqual(env.calls,[]);assert.equal(env.downloads.filter(path=>path.endsWith('/play.wav')).length,1);env.audio.dispose();
});
test('audio: descarga fallida se puede reintentar y no bloquea los demás efectos',async()=>{
  const env=environment();const fetch=env.host.fetch;let fail=true;
  env.host.fetch=async url=>url.pathname.endsWith('/draw.wav')&&fail?{ok:false}:fetch(url);
  env.sync(state());await env.audio.unlock();await settle();await env.audio.feedback('draw');assert.deepEqual(env.calls,[]);
  fail=false;await env.audio.feedback('draw');await env.audio.feedback('play');assert.deepEqual(env.calls,['draw','play']);env.audio.dispose();
});
test('audio: ausencia de API, rechazo de autoplay y almacenamiento bloqueado no impiden jugar',async()=>{
  for(const options of [{unsupported:true},{resumeError:true}]){const {audio,sync,calls}=environment(options);await audio.unlock();sync(state());audio.feedback('error');assert.deepEqual(calls,[]);audio.dispose();}
  const env=environment();env.host.localStorage.setItem=()=>{throw Error('blocked');};await env.audio.unlock();await env.audio.toggle();assert.equal(env.audio.muted,true);env.audio.dispose();
});
test('audio móvil: suspensión e interrupción actualizan el estado y un toque reactiva sin silenciar',async()=>{
  for(const interruption of ['suspended','interrupted']){
    const env=environment();env.sync(state());await env.audio.unlock();await env.audio.feedback('play');
    const context=env.contexts[0];context.setState(interruption);
    assert.equal(env.audio.unlocked,false);assert.equal(env.audio.muted,false);assert.ok(env.voices.every(voice=>voice.stopped));
    await env.audio.toggle();assert.equal(env.audio.unlocked,true);assert.equal(env.audio.muted,false);assert.equal(env.storage.get('four-colors.audio.muted'),'false');
    await env.audio.feedback('draw');assert.deepEqual(env.calls,['play','draw']);assert.equal(env.contexts.length,1);env.audio.dispose();
  }
});
test('audio móvil: un resume pendiente no bloquea un nuevo gesto ni sus respuestas tardías',async()=>{
  const env=environment({resumeBehaviors:['pending','running'],manualTimers:true});env.sync(state());
  const blocked=env.audio.unlock(),previous=env.contexts[0];assert.equal(env.audio.unlocked,false);
  await env.audio.toggle();assert.equal(await blocked,false);assert.equal(env.audio.unlocked,true);assert.equal(previous.state,'closed');
  previous.release();await settle();assert.equal(env.audio.unlocked,true);assert.equal(env.contexts.length,2);
  await env.audio.feedback('play');assert.deepEqual(env.calls,['play']);env.audio.dispose();
});
test('audio móvil: resume sin respuesta caduca y el siguiente gesto reconstruye el contexto',async()=>{
  const env=environment({resumeBehaviors:['pending','running'],manualTimers:true});env.sync(state());
  const blocked=env.audio.unlock();env.expire();assert.equal(await blocked,false);
  await env.audio.unlock();assert.equal(env.audio.unlocked,true);assert.equal(env.contexts[0].state,'closed');env.audio.dispose();
});
test('audio móvil: contexto cerrado o resume rechazado se pueden recuperar',async()=>{
  for(const situation of ['closed','rejected']){
    const env=environment({resumeBehaviors:situation==='rejected'?['reject','running']:[]});env.sync(state());await env.audio.unlock();
    if(situation==='closed')env.contexts[0].setState('closed');
    assert.equal(env.audio.unlocked,false);await env.audio.toggle();assert.equal(env.audio.unlocked,true);assert.equal(env.audio.muted,false);
    await env.audio.feedback('draw');assert.deepEqual(env.calls,['draw']);env.audio.dispose();
  }
});
test('audio móvil: volver al primer plano intenta recuperar y conserva el silencio voluntario',async()=>{
  const env=environment();env.sync(state());await env.audio.unlock();
  env.host.document.hidden=true;env.host.document.dispatchEvent(new Event('visibilitychange'));env.contexts[0].setState('interrupted');
  env.host.document.hidden=false;env.host.document.dispatchEvent(new Event('visibilitychange'));await settle();assert.equal(env.audio.unlocked,true);assert.deepEqual(env.calls,[]);
  await env.audio.setEnabled(false);const resumes=env.contexts[0].resumeCalls;env.contexts[0].setState('suspended');
  env.host.dispatchEvent(new Event('focus'));await env.audio.unlock();assert.equal(env.audio.muted,true);assert.equal(env.contexts[0].resumeCalls,resumes);
  await env.audio.setEnabled(true);assert.equal(env.audio.unlocked,true);assert.equal(env.audio.muted,false);env.audio.dispose();
});
test('audio móvil: ocultar o salir cancela intentos pendientes sin revivir el contexto',async()=>{
  const env=environment({resumeBehaviors:['pending','running'],manualTimers:true});env.sync(state());
  const pending=env.audio.unlock(),old=env.contexts[0];env.host.document.hidden=true;env.host.document.dispatchEvent(new Event('visibilitychange'));assert.equal(await pending,false);
  env.audio.dispose();old.release();await settle();assert.equal(env.audio.unlocked,false);assert.deepEqual(env.calls,[]);
});
test('audio móvil: una descarga del contexto anterior no borra ni reproduce la nueva caché',async()=>{
  const env=environment(),fetch=env.host.fetch;let release,first=true;
  env.host.fetch=url=>{
    if(first&&url.pathname.endsWith('/play.wav')){
      first=false;env.downloads.push(url.pathname);return new Promise(resolve=>release=()=>resolve({ok:true,arrayBuffer:async()=>({kind:'play'})}));
    }
    return fetch(url);
  };
  env.sync(state());await env.audio.unlock();const pendingPlay=env.audio.feedback('play'),old=env.contexts[0];
  old.setState('interrupted');env.resumeBehaviors.push('pending','running');const blocked=env.audio.unlock();await env.audio.toggle();assert.equal(await blocked,false);
  await env.audio.feedback('play');old.decodeAudioData=()=>Promise.reject(Error('old context'));release();await pendingPlay;
  await env.audio.feedback('play');assert.deepEqual(env.calls,['play','play']);assert.equal(env.downloads.filter(path=>path.endsWith('/play.wav')).length,2);env.audio.dispose();
});

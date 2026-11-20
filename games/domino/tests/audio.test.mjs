import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {audioCues,SOUNDS} from '../public/audio-cues.js';
import {createDominoAudio} from '../public/domino-audio.js';
const state=(role='player',patch={})=>({role,me:{id:'p',playing:true},game:{id:'g',revision:0,turnId:'q',seats:[{id:'p',bot:false},{id:'q',bot:true}],...patch}});
test('cada dispositivo recibe sus eventos y su resultado personal, incluidos empates',()=>{
  const previous=state(),next=state('player',{revision:1,turnId:'p',lastAction:{type:'play',playerId:'q'}});
  assert.deepEqual(audioCues(previous,next),['turn']);
  assert.deepEqual(audioCues({...previous,role:'tv'},{...next,role:'tv'}),['play']);
  next.game.lastAction={type:'draw',playerId:'p'};assert.deepEqual(audioCues(previous,next),['draw','turn']);
  for(const role of ['player','tv']){
    assert.deepEqual(audioCues(null,state(role,{result:{winners:['p','q']}})),['victory']);
    assert.deepEqual(audioCues(null,state(role,{result:{winners:['q']}})),['defeat']);
  }
  const spectator=state('player',{result:{winners:['q']}});spectator.me.playing=false;assert.deepEqual(audioCues(null,spectator),[]);
  assert.notEqual(SOUNDS.player.victory[0],SOUNDS.tv.victory[0]);
});
function environment(){
  const document=new EventTarget();document.hidden=false;const starts=[],sources=[],requests=[];
  class AudioContext{
    state='running';destination={};async resume(){}async close(){}async decodeAudioData(){return {};}
    createGain(){return {gain:{},connect(){},disconnect(){}};}
    createBufferSource(){const source={playbackRate:{value:1},connect(){},disconnect(){},start(){starts.push(source);},stop(){source.stopped=true;}};sources.push(source);return source;}
  }
  const host={document,AudioContext,async fetch(url){requests.push(String(url));return {ok:true,async arrayBuffer(){return new ArrayBuffer(8);}};}};
  return {host,starts,sources,requests};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('victoria una vez, sin cortarla por estados repetidos; silencio y cambio de partida cancelan',async()=>{
  const env=environment(),audio=createDominoAudio({host:env.host}),result=state('tv',{result:{winners:['p']}});
  audio.sync(result,{active:true,online:true});assert.equal(env.starts.length,0);
  await audio.unlock();await flush();assert.equal(env.starts.length,1);
  audio.sync(structuredClone(result),{active:true,online:true});assert.equal(env.sources[0].stopped,undefined);
  await audio.unlock();await flush();assert.equal(env.starts.length,1);
  audio.toggle();assert.equal(env.sources[0].stopped,true);await flush();assert.equal(audio.muted,true);
  audio.toggle();await flush();assert.equal(env.starts.length,1);
  audio.sync(state('tv',{id:'new',result:{winners:['q']}}),{active:true,online:true});await flush();assert.equal(env.starts.length,2);
  audio.pause();assert.equal(env.sources.at(-1).stopped,true);
  await audio.unlock();await flush();assert.equal(env.starts.length,2,'Volver a la página no repite el resultado');
  env.host.document.hidden=true;env.host.document.dispatchEvent(new Event('visibilitychange'));assert.equal(env.sources.at(-1).stopped,true);
  audio.dispose();
});
test('carga tardía cancelada al salir y errores de descarga no bloquean',async()=>{
  const env=environment();let resolve;env.host.fetch=()=>new Promise(done=>resolve=done);
  const audio=createDominoAudio({host:env.host});await audio.unlock();audio.sync(state('tv'),{active:true,online:true});
  audio.sync(state('tv'),{active:false,online:true});resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});await flush();assert.equal(env.starts.length,0);
  env.host.fetch=async()=>{throw Error('offline');};audio.sync(state('tv',{id:'other',result:{winners:['q']}}),{active:true,online:true});await flush();assert.equal(env.starts.length,0);audio.dispose();
});
test('los WAV locales coinciden con su manifiesto y cubren todos los sonidos',async()=>{
  const root=new URL('../public/assets/audio/',import.meta.url),manifest=JSON.parse(await readFile(new URL('manifest.json',root)));
  for(const entry of manifest){const bytes=await readFile(new URL(entry.file,root));assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);}
  for(const role of Object.values(SOUNDS))for(const [file]of Object.values(role))assert.ok(manifest.some(entry=>entry.file===file+'.wav'));
});

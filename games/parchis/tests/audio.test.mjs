import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gameAudioEvents,createAudioTimeline} from '../public/audio-events.js';
import {createAudioPlayer,soundNames} from '../public/audio-player.js';
import {createGameAudio} from '../public/audio.js';
import {audioLevels,softenRecording} from '../art/audio/mastering.mjs';
const assets=new URL('../public/assets/audio/',import.meta.url),hash=bytes=>createHash('sha256').update(bytes).digest('hex');

test('el tratamiento limita picos y permite normalizar grabaciones débiles de forma explícita',()=>{
  const rate=22050,tone=frequency=>Float32Array.from({length:rate},(_,i)=>.1*Math.sin(2*Math.PI*frequency*i/rate)),options={cutoffHz:1600,peakCeiling:1,rmsCeiling:1,gain:1,attackMs:1,releaseMs:1};
  const bass=softenRecording(tone(400),rate,options),treble=softenRecording(tone(4000),rate,options);assert.ok(audioLevels(treble.slice(2205,-2205)).rms<audioLevels(bass.slice(2205,-2205)).rms*.03);assert.equal(Math.abs(bass[0]),0);assert.equal(Math.abs(bass.at(-1)),0);
  const limited=audioLevels(softenRecording(Float32Array.from(tone(400),x=>x*40),rate,{peakCeiling:.2,rmsCeiling:.04}));assert.ok(limited.peak<=.200001&&limited.rms<=.040001);
  const quiet=Float32Array.from(tone(400),x=>x*.01);assert.ok(audioLevels(softenRecording(quiet,rate)).rms<audioLevels(quiet).rms);
  const normalized=audioLevels(softenRecording(Float32Array.from(tone(400),x=>x*.1),rate,{normalize:true,targetRms:.08,peakCeiling:.5,rmsCeiling:.12,maxGain:20}));assert.ok(normalized.rms>.079&&normalized.rms<.081&&normalized.peak<=.5);
});
test('los WAV tienen volumen presente, límites de pico y fuentes distintas de Kenney',async()=>{
  const manifest=JSON.parse(await readFile(new URL('manifest.json',assets),'utf8'));
  for(const sound of Object.values(manifest.sounds)){const wav=await readFile(new URL(sound.file,assets)),samples=Float32Array.from({length:(wav.length-44)/2},(_,i)=>wav.readInt16LE(44+i*2)/32767),levels=audioLevels(samples);assert.ok(levels.peak<=sound.mastering.peakCeiling+.00004);assert.ok(levels.rms<=sound.mastering.rmsCeiling+.00004);assert.ok(sound.mastering.cutoffHz<=9500);assert.ok(levels.rms>=.045);assert.ok(levels.peak>=.55);}
  for(const name of soundNames)assert.ok(manifest.sounds[name].sources.every(source=>source.pack!=='casino'));
});
test('la TV puede reproducir el dado con 750 ms de retraso mientras siga girando, sin repetirlo después',()=>{
  const timeline=createAudioTimeline(),s=state();s.game.animation=null;timeline.update(s,900);s.game.phase='rolling';s.game.die={id:3,startedAt:1000,duration:1100};const events=timeline.update(s,1750);assert.equal(events.length,1);assert.equal(events[0].sound,'dice');assert.equal(events[0].expiresAt,2100);assert.equal(events[0].alignEndAt,2100);assert.deepEqual(timeline.update(s,1751),[]);
  const late=createAudioTimeline();s.game.phase='roll';late.update(s,900);s.game.phase='rolling';assert.deepEqual(late.update(s,2101),[]);
});

test('salas, roles, perfiles y preparación permanecen en silencio incluso al pulsar controles o producirse errores',()=>{
  const handlers=new Map(),played=[],root={hidden:false,addEventListener:(name,handler)=>handlers.set(name,handler),removeEventListener:name=>handlers.delete(name)};
  let stops=0;const player={unlock:async()=>true,setEnabled(){},play:name=>played.push(name),stop(){stops++;},dispose(){}},audio=createGameAudio({root,player});
  const click=()=>handlers.get('click')({isTrusted:true,type:'click',target:{closest:()=>({disabled:false})}});
  try{
    click();audio.error();
    for(const role of ['guest','tv','player']){const s=state(role);s.phase='lobby';s.serverNow=Date.now();audio.update(s);click();audio.error();}
    const guest=state('guest');guest.serverNow=Date.now();audio.update(guest);click();audio.error();assert.deepEqual(played,[]);
    const game=state();game.serverNow=Date.now();audio.update(game);click();audio.error();assert.deepEqual(played,['error']);
    const previous=stops;game.phase='lobby';audio.update(game);click();audio.error();assert.ok(stops>previous);assert.deepEqual(played,['error']);
  }finally{audio.dispose();}
});

test('los diez WAV tienen señal presente y conservan las fanfarrias completas y sus duraciones de referencia',async()=>{
  const manifest=JSON.parse(await readFile(new URL('manifest.json',assets),'utf8')),ends={};assert.deepEqual(Object.keys(manifest.sounds),soundNames);
  for(const [name,sound] of Object.entries(manifest.sounds)){
    const wav=await readFile(new URL(sound.file,assets));assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.toString('ascii',8,12),'WAVE');assert.equal(wav.readUInt16LE(20),1);assert.equal(wav.readUInt16LE(22),1);assert.equal(wav.readUInt32LE(24),22050);assert.equal(wav.readUInt16LE(34),16);assert.equal(hash(wav),sound.sha256);assert.ok(Math.abs((wav.length-44)/44100-sound.duration)<.0001);
    let peak=0,last=0;for(let i=44;i<wav.length;i+=2){const value=Math.abs(wav.readInt16LE(i));peak=Math.max(peak,value);if(value>100)last=(i-44)/44100;}assert.ok(peak>300&&peak<=29491,`${name}: ${peak}`);ends[name]=last;
  }
  assert.ok(Math.abs(manifest.sounds.victory.duration-4.77)<.002);assert.ok(Math.abs(manifest.sounds.defeat.duration-3.66654)<.002);assert.ok(ends.victory>4.5&&ends.defeat>3.4);
});
test('los audios conservan licencia CC0 y copias propias verificables de las grabaciones físicas',async()=>{
  const manifest=JSON.parse(await readFile(new URL('manifest.json',assets),'utf8'));assert.equal(manifest.license,'CC0-1.0');assert.ok(!manifest.author.includes('Kenney'));assert.equal(Object.keys(manifest.authors).length,4);
  for(const pack of Object.keys(manifest.packs)){const license=await readFile(new URL(`licenses/${pack}.txt`,assets),'utf8');assert.match(license,/CC0/);assert.ok(license.includes(manifest.authors[pack]));}
  for(const sound of Object.values(manifest.sounds)){for(const source of sound.sources){const bytes=await readFile(new URL(`../art/audio/source/${source.pack}/${source.file}`,import.meta.url));assert.equal(hash(bytes),source.sha256);assert.notEqual(source.pack,'casino');}}
});
function state(role='tv',me='a'){
  return {role,room:{id:'one'},roundId:'round',phase:'playing',settings:{board:4},me:{id:me,playing:true},game:{phase:'roll',turnId:'b',turnStartedAt:4000,notBefore:4000,players:[{id:'a'},{id:'b'}],pieces:[{id:'piece',owner:'a'}],animation:{id:7,startedAt:2000,stepDuration:260,tracks:[{pieceId:'piece',offset:280,duration:520,path:['t1','t2'],to:2,captures:[]}]}}};
}
test('el audio de Parchís proyecta los plazos del servidor al reloj monotónico',()=>{
  let now=100;
  const played=[],root={hidden:false,addEventListener(){},removeEventListener(){}};
  const player={setEnabled(){},stop(){},dispose(){},play:(name,timing)=>played.push({name,...timing})};
  const audio=createGameAudio({root,player,now:()=>now});
  try{
    const snapshot={...state(),serverNow:1000,serverClockOffset:900};
    snapshot.game.animation=null;
    audio.update(snapshot);
    now=350;snapshot.game.phase='rolling';snapshot.game.die={id:1,startedAt:1100,duration:1100};
    audio.update(snapshot);
    assert.deepEqual(played,[{name:'dice',volume:1,expiresAt:1300,alignEndAt:1300}]);
  }finally{audio.dispose();}
});
test('los pasos se oyen al posarse y no se repiten al recibir estados ni recuperarse',()=>{
  const timeline=createAudioTimeline(),s=state();assert.deepEqual(timeline.update(s,1000),[]);assert.deepEqual(timeline.update(s,2477),[]);assert.equal(timeline.update(s,2478)[0].sound,'step');assert.deepEqual(timeline.update(s,2479),[]);assert.equal(timeline.update(s,2738)[0].sound,'step');assert.deepEqual(timeline.update(s,2739),[]);
  const recovered=createAudioTimeline();assert.deepEqual(recovered.update(s,3000),[]);assert.deepEqual(recovered.update(s,3001),[]);assert.equal(recovered.update(s,4000)[0].sound,'turn');
});
test('todos los dispositivos oyen dados y movimientos; las capturas distinguen a la víctima',()=>{
  const s=state('player','b');assert.equal(gameAudioEvents(s).filter(e=>e.sound==='step').length,2);s.game.lastEvent={id:'eat',playerId:'a',victims:['b'],startedAt:2800};assert.equal(gameAudioEvents(s).find(e=>e.key.startsWith('capture')).sound,'captured');s.role='tv';assert.equal(gameAudioEvents(s).find(e=>e.key.startsWith('capture')).sound,'capture');
  s.game.lastEvent=null;s.game.animation.tracks[0].motion='direct';const direct=gameAudioEvents(s);assert.equal(direct.filter(e=>e.sound==='step').length,0);assert.equal(direct.find(e=>e.sound==='home').at,2280);
  delete s.game.animation.tracks[0].motion;s.game.animation.tracks[0].to=71;assert.equal(gameAudioEvents(s).find(e=>e.sound==='goal').at,2800);
  s.game.phase='rolling';s.game.die={id:2,startedAt:900,duration:1100};assert.equal(gameAudioEvents(s).find(e=>e.sound==='dice').at,900);
});
test('el resultado elige victoria o derrota por persona/equipo una sola vez y no se reproduce al entrar tarde',()=>{
  for(const role of ['tv','player'])for(const id of ['a','b']){
    const timeline=createAudioTimeline(),s=state(role,id);timeline.update(s,5000);s.phase='results';s.result={winners:['a'],scores:{a:1,b:0}};
    const result=timeline.update(s,6000);assert.equal(result.length,1);assert.equal(result[0].sound,role==='tv'||id==='a'?'victory':'defeat');assert.deepEqual(timeline.update(s,6001),[]);assert.deepEqual(createAudioTimeline().update(s,6001),[]);
  }
  const team=state('player','b'),timeline=createAudioTimeline();timeline.update(team,5000);team.phase='results';team.result={winners:['a','b']};assert.equal(timeline.update(team,6000)[0].sound,'victory');
});
test('sin audio antes de interactuar, sin repeticiones al volver y sin efectos atrasados',()=>{
  const timeline=createAudioTimeline(),s=state();timeline.update(s,1000);assert.deepEqual(timeline.update(s,3500),[]);assert.equal(timeline.update(s,4000,{baseline:true}).length,0);assert.deepEqual(timeline.update(s,4001),[]);s.phase='results';s.result={winners:['a']};assert.deepEqual(timeline.update(s,4500,{baseline:true}),[]);
});
test('el reproductor usa archivos, respeta silencio, limita solapamientos y cancela efectos al sonar el resultado',async()=>{
  const requests=[],started=[],stopped=[];let time=0;
  const context={state:'suspended',destination:{},resume:async()=>{context.state='running';},close:async()=>{},createGain:()=>({gain:{value:1},connect(){},disconnect(){}}),decodeAudioData:async bytes=>({bytes}),createBufferSource:()=>{const source={connect(){},disconnect(){},start(){started.push(source);},stop(){stopped.push(source);source.onended?.();}};return source;}};
  const player=createAudioPlayer({createContext:()=>context,fetchFile:async url=>{requests.push(String(url));return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};},now:()=>time});
  assert.equal(await player.play('dice'),false);assert.equal(requests.length,0);await player.unlock();await player.play('step');await player.play('step');assert.equal(started.length,2);assert.equal(requests.filter(url=>url.endsWith('/step.wav')).length,1);assert.ok(requests.every(url=>url.endsWith('.wav')));
  await player.play('victory');assert.equal(stopped.length,2);assert.equal(await player.play('step'),false);player.setEnabled(false);assert.equal(stopped.length,3);assert.equal(await player.play('error'),false);player.setEnabled(true);assert.equal(started.length,3);time=1000;assert.equal(await player.play('turn',{expiresAt:999}),false);player.dispose();
});

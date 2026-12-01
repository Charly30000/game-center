import {audioCues,soundEffects} from './audio-cues.js';
import {serverNow} from './server-clock.js';

const lookAhead=700;
const maxLate=.32;
const theme='puerto';
const preference=role=>`imperio-urbano.audio.${role}`;

export function createGameAudio(button){
  let state,scope,online=false,active=false,enabled=false;
  let context,master,music,timer,pending=[],lastSeq=0,generation=0;
  let stopped=false,unlocking=false,role;
  const buffers=new Map(),voices=new Set(),prefs=new Map();
  const listeners=new AbortController();
  const {signal}=listeners;

  function preferred(device){
    if(!prefs.has(device)){
      let saved;
      try{saved=localStorage.getItem(preference(device));}catch{/* Preferencia durante la sesión. */}
      prefs.set(device,saved==null?device==='tv':saved==='true');
    }
    return prefs.get(device);
  }
  function show(){
    const on=enabled&&context?.state==='running';
    button.hidden=!active;
    button.setAttribute('aria-pressed',String(Boolean(on)));
    const label=on?'Silenciar Imperio Urbano':'Activar sonido de Imperio Urbano';
    button.setAttribute('aria-label',label);
    button.title=label;
  }
  function load(name){
    if(!buffers.has(name)){
      const buffer=fetch(new URL(`./assets/audio/${name}.wav`,import.meta.url),{signal}).then(response=>{
        if(!response.ok)throw Error('Falta el recurso de audio.');
        return response.arrayBuffer();
      }).then(data=>context.decodeAudioData(data)).catch(()=>{buffers.delete(name);return null;});
      buffers.set(name,buffer);
    }
    return buffers.get(name);
  }
  function mayPlay(){
    return !stopped&&active&&online&&enabled&&!document.hidden&&context?.state==='running';
  }
  function retire(voice){
    voices.delete(voice);
    voice.source.disconnect();voice.gain.disconnect();
    if(music===voice)music=null;
  }
  function stopSound(){
    generation++;
    for(const voice of voices){
      voice.source.onended=null;
      voice.source.stop();retire(voice);
    }
  }
  function createVoice(buffer,volume,loop){
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=buffer;source.loop=loop;gain.gain.value=volume;
    source.connect(gain);gain.connect(master);
    const voice={source,gain};
    voices.add(voice);source.onended=()=>retire(voice);
    return voice;
  }
  async function play(cue){
    const expected=generation,buffer=await load(cue.sound);
    if(!buffer||expected!==generation||!mayPlay())return;
    const wait=(cue.at-serverNow())/1000,late=Math.max(0,-wait);
    if(late>maxLate||late>=buffer.duration)return;
    createVoice(buffer,cue.volume,false).source.start(context.currentTime+Math.max(0,wait),late);
  }
  async function startMusic(){
    if(!mayPlay()||role!=='tv'||state?.phase!=='playing'||music)return;
    const expected=generation,buffer=await load(theme);
    if(!buffer||expected!==generation||music||!mayPlay()||state?.phase!=='playing')return;
    music=createVoice(buffer,0,true);
    music.gain.gain.linearRampToValueAtTime(.17,context.currentTime+.45);
    music.source.start();
  }
  function tick(){
    clearTimeout(timer);
    const now=serverNow(),ready=mayPlay();
    // Web Audio programa los avisos antes de que pueda bloquear el siguiente fotograma 3D.
    const horizon=ready?lookAhead:0;
    while(pending.length&&pending[0].at<=now+horizon){
      const cue=pending.shift();
      if(ready&&now-cue.at<=1000*maxLate)void play(cue);
    }
    if(pending.length)timer=setTimeout(tick,Math.max(1,pending[0].at-serverNow()-horizon));
  }
  async function unlock(device=role){
    if(stopped||unlocking||!preferred(device)||context?.state==='running')return;
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    unlocking=true;
    try{
      if(!context){
        context=new Audio();master=context.createGain();master.gain.value=.78;
        master.connect(context.destination);
      }
      await context.resume();
      if(context.state==='running'&&!stopped){
        for(const name of soundEffects)void load(name);
        if(device==='tv')void load(theme);
        void startMusic();tick();
      }
    }catch{/* La partida sigue si el navegador bloquea el audio. */}
    finally{unlocking=false;show();}
  }
  function update(next,isActive,isOnline){
    const previous=state;
    const previousActive=active;
    const nextScope=isActive?`${next.room?.id}/${next.roundId}/${next.role}/${next.me?.id??''}`:null;
    const changed=nextScope!==scope;
    const sameDevice=previousActive&&previous?.room?.id===next?.room?.id&&previous?.role===next?.role;
    const opening=changed&&sameDevice&&online&&isOnline&&next?.phase==='playing'&&['lobby','results'].includes(previous?.phase);
    const newResult=!changed&&online&&isOnline&&previous?.phase==='playing'&&next?.phase==='results';
    if(changed||!isOnline||newResult){pending=[];stopSound();}
    state=next;scope=nextScope;online=isOnline;active=isActive;role=isActive?next.role:null;
    enabled=active&&preferred(role);show();
    const now=serverNow(),seq=next?.game?.events.at(-1)?.seq??0;
    if(active&&online){
      if(opening||!changed&&previousActive)pending.push(...audioCues(next,opening?0:lastSeq,now));
      if(newResult&&next.result?.winners.length&&(role==='tv'||next.me?.playing)){
        const sound=role==='tv'||next.result.winners.includes(next.me.id)?'victoria':'derrota';
        pending.push({sound,at:now,volume:1});
      }
      pending.sort((a,b)=>a.at-b.at);
      if(mayPlay())for(const {sound} of pending)void load(sound);
      void startMusic();
    }
    lastSeq=seq;tick();
  }

  button.addEventListener('click',()=>{
    if(!role)return;
    const current=preferred(role);
    if(current&&context?.state!=='running'){void unlock();return;}
    enabled=!current;prefs.set(role,enabled);
    try{localStorage.setItem(preference(role),String(enabled));}catch{/* Preferencia durante la sesión. */}
    if(enabled)void unlock().then(()=>{void startMusic();tick();});
    else stopSound();
    show();
  },{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){pending=[];stopSound();}
    else{void startMusic();tick();}
  },{signal});
  function primeFromGesture(event){
    if(active&&!button.contains(event.target))void unlock();
  }
  document.addEventListener('pointerdown',primeFromGesture,{capture:true,signal});
  document.addEventListener('keydown',event=>{
    if(event.key==='Enter'||event.key===' ')primeFromGesture(event);
  },{capture:true,signal});

  return {update,prime:unlock,dispose(){
    stopped=true;clearTimeout(timer);listeners.abort();stopSound();buffers.clear();
    if(context)void context.close().catch(()=>{});
  }};
}

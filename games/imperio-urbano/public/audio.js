import {audioCues,soundEffects} from './audio-cues.js';
import {serverNow} from './server-clock.js';

const lookAhead=700;
const maxLate=.32;
const theme='puerto';
const preference=(role,channel)=>`imperio-urbano.audio.${role}.${channel}`;

export function createGameAudio({effectsButton,musicButton}){
  let state,scope,online=false,active=false;
  let context,master,timer,pending=[],lastSeq=0,effectsGeneration=0;
  let music,musicGeneration=0,musicStarted=0,musicOffset=0;
  let stopped=false,unlocking=false,role;
  const buffers=new Map(),voices=new Set(),prefs=new Map();
  const listeners=new AbortController();
  const {signal}=listeners;

  function preferred(device,channel){
    const key=preference(device,channel);
    if(!prefs.has(key)){
      let saved;
      try{saved=localStorage.getItem(key)??localStorage.getItem(`imperio-urbano.audio.${device}`);}catch{/* Preferencia durante la sesión. */}
      prefs.set(key,saved==null?device==='tv':saved==='true');
    }
    return prefs.get(key);
  }
  function showButton(button,visible,channel,labelText){
    button.hidden=!visible;
    const on=visible&&preferred(role,channel);
    button.setAttribute('aria-pressed',String(on));
    const label=`${on?'Desactivar':'Activar'} ${labelText}`;
    button.setAttribute('aria-label',label);
    button.title=label;
  }
  function show(){
    showButton(effectsButton,active,'effects','efectos de sonido');
    showButton(musicButton,active&&role==='tv','music','música de fondo');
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
    return !stopped&&active&&online&&!document.hidden&&context?.state==='running';
  }
  const mayPlayEffects=()=>mayPlay()&&preferred(role,'effects');
  const mayPlayMusic=()=>mayPlay()&&role==='tv'&&state?.phase==='playing'&&preferred(role,'music');
  function retire(voice){
    voices.delete(voice);
    voice.source.disconnect();voice.gain.disconnect();
    if(music===voice)music=null;
  }
  function stopVoice(voice){
    voice.source.onended=null;
    voice.source.stop();retire(voice);
  }
  function stopEffects(){
    effectsGeneration++;pending=[];clearTimeout(timer);
    for(const voice of voices)stopVoice(voice);
  }
  function stopMusic(){
    musicGeneration++;
    if(!music)return;
    musicOffset+=Math.max(0,context.currentTime-musicStarted);
    stopVoice(music);
  }
  function createVoice(buffer,volume,loop){
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=buffer;source.loop=loop;gain.gain.value=volume;
    source.connect(gain);gain.connect(master);
    const voice={source,gain};
    if(!loop)voices.add(voice);
    source.onended=()=>retire(voice);
    return voice;
  }
  async function play(cue){
    const expected=effectsGeneration,buffer=await load(cue.sound);
    if(!buffer||expected!==effectsGeneration||!mayPlayEffects())return;
    const wait=(cue.at-serverNow())/1000,late=Math.max(0,-wait);
    if(late>maxLate||late>=buffer.duration)return;
    createVoice(buffer,cue.volume,false).source.start(context.currentTime+Math.max(0,wait),late);
  }
  async function startMusic(){
    if(!mayPlayMusic()||music)return;
    const expected=musicGeneration,buffer=await load(theme);
    if(!buffer||expected!==musicGeneration||music||!mayPlayMusic())return;
    musicOffset%=buffer.duration;
    musicStarted=context.currentTime;
    music=createVoice(buffer,0,true);
    music.gain.gain.linearRampToValueAtTime(.17,musicStarted+.45);
    music.source.start(musicStarted,musicOffset);
  }
  function tick(){
    clearTimeout(timer);
    const now=serverNow(),ready=mayPlayEffects();
    // Web Audio programa los avisos antes de que pueda bloquear el siguiente fotograma 3D.
    const horizon=ready?lookAhead:0;
    while(pending.length&&pending[0].at<=now+horizon){
      const cue=pending.shift();
      if(ready&&now-cue.at<=1000*maxLate)void play(cue);
    }
    if(pending.length)timer=setTimeout(tick,Math.max(1,pending[0].at-serverNow()-horizon));
  }
  async function unlock(device=role){
    if(stopped||unlocking||!device||context?.state==='running')return;
    if(!preferred(device,'effects')&&!(device==='tv'&&preferred(device,'music')))return;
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
        if(preferred(device,'effects'))for(const name of soundEffects)void load(name);
        if(device==='tv'&&preferred(device,'music'))void load(theme);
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
    if(changed||!isOnline||newResult){stopEffects();stopMusic();}
    if(next?.host&&previous?.role==='tv'&&next.role==='player')buffers.delete(theme);
    if(changed||newResult)musicOffset=0;
    state=next;scope=nextScope;online=isOnline;active=isActive;role=isActive?next.role:null;
    show();
    const now=serverNow(),seq=next?.game?.events.at(-1)?.seq??0;
    if(active&&online&&preferred(role,'effects')){
      if(opening||!changed&&previousActive)pending.push(...audioCues(next,opening?0:lastSeq,now));
      if(newResult&&next.result?.winners.length&&(role==='tv'||next.me?.playing)){
        const sound=role==='tv'||next.result.winners.includes(next.me.id)?'victoria':'derrota';
        pending.push({sound,at:now,volume:1});
      }
      pending.sort((a,b)=>a.at-b.at);
      if(mayPlayEffects())for(const {sound} of pending)void load(sound);
    }
    lastSeq=seq;void startMusic();tick();
  }

  function toggle(channel){
    const key=preference(role,channel),enabled=!preferred(role,channel);
    prefs.set(key,enabled);
    try{localStorage.setItem(key,String(enabled));}catch{/* Preferencia durante la sesión. */}
    show();
    return enabled;
  }
  effectsButton.addEventListener('click',async ()=>{
    if(!active)return;
    if(!toggle('effects')){stopEffects();return;}
    await unlock();
    if(!mayPlayEffects())return;
    for(const name of soundEffects)void load(name);
    tick();
  },{signal});
  musicButton.addEventListener('click',async ()=>{
    if(role!=='tv')return;
    if(!toggle('music')){stopMusic();return;}
    await unlock();
    void startMusic();
  },{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){stopEffects();stopMusic();}
    else{void startMusic();tick();}
  },{signal});
  function primeFromGesture(event){
    if(active&&!effectsButton.contains(event.target)&&!musicButton.contains(event.target))void unlock();
  }
  document.addEventListener('pointerdown',primeFromGesture,{capture:true,signal});
  document.addEventListener('keydown',event=>{
    if(event.key==='Enter'||event.key===' ')primeFromGesture(event);
  },{capture:true,signal});

  return {update,prime:unlock,dispose(){
    stopped=true;listeners.abort();stopEffects();stopMusic();buffers.clear();
    if(context)void context.close().catch(()=>{});
  }};
}

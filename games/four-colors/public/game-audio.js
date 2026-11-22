import {fourColorsCues} from './audio-cues.js';
import {FOUR_COLORS_AUDIO} from './audio-assets.js';

const preferenceKey='four-colors.audio.muted';
export function createFourColorsAudio({host=globalThis,onChange=()=>{}}={}){
  let context,master,state,active=false,online=false,muted=false,disposed=false,attempt,rebuild=false,epoch=0;
  const voices=new Set(),buffers=new Map();
  const schedule=(host.setTimeout||setTimeout).bind(host),cancel=(host.clearTimeout||clearTimeout).bind(host);
  try{muted=host.localStorage?.getItem(preferenceKey)==='true';}catch{/* Preferencia local opcional. */}
  const supported=Boolean(host.AudioContext||host.webkitAudioContext);
  const running=()=>!disposed&&context?.state==='running';
  const allowed=()=>active&&online&&running()&&!muted&&!host.document.hidden;
  function pause(){
    epoch++;for(const voice of voices){voice.onended=null;try{voice.stop();}catch{}voice.disconnect();}voices.clear();
  }
  function load(kind){
    const file=FOUR_COLORS_AUDIO[kind],owner=context;if(!file||!owner)return Promise.resolve(null);
    if(!buffers.has(kind)){
      const pending=host.fetch(new URL(`./assets/audio/${file}`,import.meta.url)).then(response=>{
        if(!response.ok)throw Error('Audio no disponible');return response.arrayBuffer();
      }).then(data=>owner.decodeAudioData(data)).catch(error=>{if(buffers.get(kind)===pending)buffers.delete(kind);throw error;});
      buffers.set(kind,pending);
    }
    return buffers.get(kind);
  }
  async function play(kind,delay=0){
    if(!allowed()||voices.size>=32)return;
    const ticket=epoch,at=context.currentTime+delay;
    try{
      const buffer=await load(kind);
      if(!buffer||ticket!==epoch||!allowed()||voices.size>=32||context.currentTime>at+.75)return;
      const voice=context.createBufferSource();voice.buffer=buffer;voice.connect(master);voices.add(voice);
      voice.onended=()=>{voices.delete(voice);voice.disconnect();};voice.start(Math.max(context.currentTime+.002,at));
    }
    catch{/* Un fallo de audio no interrumpe la mesa. */}
  }
  function finishAttempt(current,success){
    if(attempt!==current)return;
    cancel(current.timer);attempt=null;current.resolve(success);
  }
  function cancelAttempt(){if(attempt)finishAttempt(attempt,false);}
  function warm(){if(running()&&!muted)for(const kind of Object.keys(FOUR_COLORS_AUDIO))load(kind).catch(()=>{});}
  function releaseContext(){
    cancelAttempt();pause();buffers.clear();const previous=context;context=null;
    master?.disconnect();master=null;
    if(previous){previous.onstatechange=null;try{Promise.resolve(previous.close()).catch(()=>{});}catch{}}
  }
  function unlock({force=false}={}){
    if(disposed||muted||!supported||host.document.hidden)return Promise.resolve(false);
    try{
      if(running()){onChange();return Promise.resolve(true);}
      if(context&&(context.state==='closed'||rebuild||(force&&attempt)))releaseContext();
      cancelAttempt();
      if(!context){
        const AudioContext=host.AudioContext||host.webkitAudioContext,owner=new AudioContext();context=owner;rebuild=false;
        master=owner.createGain();master.gain.value=.65;master.connect(owner.destination);
        owner.onstatechange=()=>{
          if(disposed||context!==owner)return;
          if(owner.state==='running'){
            rebuild=false;if(attempt?.owner===owner)finishAttempt(attempt,true);warm();
          }else pause();
          onChange();
        };
      }
      const owner=context;let resolve;
      const promise=new Promise(done=>resolve=done),current={owner,resolve};attempt=current;
      current.timer=schedule(()=>{if(attempt===current){rebuild=true;finishAttempt(current,false);onChange();}},1500);
      // Se invoca directamente durante el gesto; nunca se espera a una promesa anterior.
      Promise.resolve(owner.resume()).then(()=>{
        if(disposed||context!==owner||attempt!==current)return;
        const success=running();rebuild=!success;finishAttempt(current,success);if(success)warm();onChange();
      }).catch(()=>{
        if(disposed||context!==owner||attempt!==current)return;
        rebuild=true;finishAttempt(current,false);onChange();
      });
      return promise;
    }catch{cancelAttempt();rebuild=true;onChange();return Promise.resolve(false);}
  }
  function sync(next,options={}){
    const wasEligible=active&&online&&!host.document.hidden,previous=state;
    state=next;active=Boolean(options.active);online=Boolean(options.online);
    const changedSession=previous?.room?.id!==next?.room?.id||previous?.role!==next?.role||previous?.me?.id!==next?.me?.id||previous?.roundId!==next?.roundId;
    if(changedSession||!active||!online)pause();
    if(wasEligible&&active&&online)for(const {kind,delay}of fourColorsCues(previous,next))play(kind,delay);
    onChange();
  }
  const restore=()=>{if(context&&!muted&&active&&online&&!host.document.hidden)unlock();};
  const visibility=()=>{if(host.document.hidden){cancelAttempt();pause();}else restore();};
  host.document.addEventListener('visibilitychange',visibility);host.addEventListener?.('focus',restore);
  async function setEnabled(enabled){
    if(disposed||!supported)return;
    muted=!enabled;
    if(muted){cancelAttempt();pause();}
    try{host.localStorage?.setItem(preferenceKey,String(muted));}catch{}
    onChange();if(enabled)return unlock({force:true});
  }
  return {sync,unlock,pause,feedback:play,setEnabled,toggle:()=>setEnabled(muted||!running()),get muted(){return muted;},get unlocked(){return running();},get supported(){return supported;},dispose(){
    disposed=true;releaseContext();host.document.removeEventListener('visibilitychange',visibility);host.removeEventListener?.('focus',restore);
  }};
}

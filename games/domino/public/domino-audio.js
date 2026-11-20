import {audioCues,SOUNDS} from './audio-cues.js';

export function createDominoAudio({host=globalThis,onChange=()=>{}}={}){
  let context,state,previous,active=false,online=false,unlocked=false,muted=false,epoch=0,disposed=false;
  const buffers=new Map(),sources=new Set(),results=new Set();
  const allowed=()=>!disposed&&active&&online&&unlocked&&!muted&&!host.document.hidden;
  function stop(){epoch++;for(const source of sources){try{source.stop();}catch{}source.disconnect();}sources.clear();}
  async function play(kind){
    const sound=SOUNDS[state?.role]?.[kind];if(!sound||!allowed())return;
    const token=epoch,[file,volume]=sound;
    try{
      if(!buffers.has(file))buffers.set(file,host.fetch(new URL(`./assets/audio/${file}.wav`,import.meta.url)).then(response=>{if(!response.ok)throw Error('audio');return response.arrayBuffer();}).then(data=>context.decodeAudioData(data)).catch(error=>{buffers.delete(file);throw error;}));
      const buffer=await buffers.get(file);if(token!==epoch||!allowed())return;
      const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=volume;
      if(state.role==='player'&&kind==='defeat')source.playbackRate.value=.85;
      source.connect(gain);gain.connect(context.destination);sources.add(source);
      source.onended=()=>{sources.delete(source);source.disconnect();gain.disconnect();};source.start();
    }catch{/* Un fallo de sonido no bloquea la partida. */}
  }
  function outcome(){
    if(!state?.game?.result||!allowed())return;
    const key=`${state.game.id}:${state.role}:${state.me?.id||''}`;
    if(results.has(key))return;
    const [cue]=audioCues(null,state);if(cue){results.add(key);play(cue);}
  }
  async function unlock(){
    if(disposed||muted)return;
    try{
      const AudioContext=host.AudioContext||host.webkitAudioContext;if(!AudioContext)return;
      context??=new AudioContext();await context.resume();unlocked=context.state==='running';onChange();outcome();
    }catch{}
  }
  function sync(next,options={}){
    const wasActive=active;
    if(state?.game?.id!==next?.game?.id||state?.role!==next?.role||state?.me?.id!==next?.me?.id)stop();
    if(state?.game?.id!==next?.game?.id)results.clear();
    previous=state;state=next;active=Boolean(options.active);online=Boolean(options.online);
    if(!active||!online){stop();onChange();return;}
    if(state?.game?.result){if(!previous?.game?.result)stop();outcome();}
    else if(wasActive&&previous?.role===state.role)for(const cue of audioCues(previous,state))play(cue);
    else if(state?.role==='tv'&&state.game)play('start');
    onChange();
  }
  const visibility=()=>{if(host.document.hidden)stop();};host.document.addEventListener('visibilitychange',visibility);
  return {sync,unlock,pause:stop,feedback:play,toggle(){muted=!muted;stop();onChange();if(!muted)unlock();},get muted(){return muted;},get unlocked(){return unlocked;},dispose(){disposed=true;stop();host.document.removeEventListener('visibilitychange',visibility);context?.close().catch(()=>{});}};
}

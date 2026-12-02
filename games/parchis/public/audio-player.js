export const soundNames=['error','dice','step','turn','goal','capture','captured','home','victory','defeat'];
const results=new Set(['victory','defeat']);
export function createAudioPlayer({createContext=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)(),fetchFile=url=>fetch(url),now=()=>performance.now()}={}){
  let context,master,enabled=true,unlocked=false,disposed=false,generation=0;
  const buffers=new Map(),voices=new Set();
  async function load(name){
    if(!buffers.has(name))buffers.set(name,(async()=>{const response=await fetchFile(new URL(`./assets/audio/${name}.wav`,import.meta.url));if(!response.ok)throw Error('Audio unavailable');return context.decodeAudioData(await response.arrayBuffer());})().catch(()=>{buffers.delete(name);return null;}));
    return buffers.get(name);
  }
  function stop(){generation++;for(const voice of [...voices]){try{voice.source.stop();}catch{}voice.source.disconnect();voice.gain.disconnect();voices.delete(voice);}}
  return {
    async unlock(){if(disposed||!enabled)return false;try{if(!context){context=createContext();master=context.createGain();master.gain.value=.75;if(context.createDynamicsCompressor){const limiter=context.createDynamicsCompressor();limiter.threshold.value=-4;limiter.knee.value=3;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.12;master.connect(limiter);limiter.connect(context.destination);}else master.connect(context.destination);}await context.resume();unlocked=context.state==='running';if(unlocked)for(const name of soundNames)void load(name);return unlocked;}catch{return false;}},
    setEnabled(value){enabled=Boolean(value);if(!enabled)stop();},
    async play(name,{volume=1,expiresAt=now()+500,alignEndAt}={}){
      if(!enabled||!unlocked||disposed||!soundNames.includes(name))return false;
      const version=generation,buffer=await load(name);if(!buffer||version!==generation||!enabled||disposed||context.state!=='running'||now()>expiresAt||alignEndAt!==undefined&&now()>=alignEndAt)return false;
      if(results.has(name))stop();else if([...voices].some(v=>results.has(v.name)))return false;
      if(voices.size>=6){const oldest=voices.values().next().value;try{oldest.source.stop();}catch{}voices.delete(oldest);}
      const source=context.createBufferSource(),gain=context.createGain(),voice={source,gain,name};source.buffer=buffer;gain.gain.value=Math.max(0,Math.min(1,volume));source.connect(gain);gain.connect(master);voices.add(voice);
      source.onended=()=>{source.disconnect();gain.disconnect();voices.delete(voice);};if(alignEndAt===undefined)source.start();else source.start(0,Math.max(0,buffer.duration-(alignEndAt-now())/1000));return true;
    },
    stop,
    dispose(){disposed=true;stop();buffers.clear();if(context)void context.close().catch(()=>{});},
  };
}

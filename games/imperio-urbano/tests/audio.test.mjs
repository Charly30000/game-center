import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {setImmediate as flush} from 'node:timers/promises';
import {createGameAudio} from '../public/audio.js';
import {audioCues,soundEffects} from '../public/audio-cues.js';
import {planMotion} from '../public/motion-timeline.js';

test('el audio sigue el horario de dados, pasos, cartas y liquidación del pago',()=>{
  const events=[
    {seq:1,type:'roll',actor:'a',dice:[1,2]},
    {seq:2,type:'move',actor:'a',from:39,to:2,steps:3},
    {seq:3,type:'transfer',payer:null,recipient:'a',amount:200,source:'start',moveSeq:2},
    {seq:4,type:'card',actor:'a',deck:'chest'},
    {seq:5,type:'transfer',payer:'a',recipient:'b',amount:20,source:'card'},
  ];
  const motion=planMotion(events,1000);
  const [roll,move,card]=motion.clips;
  const [crossing,transfer]=motion.transfers;
  const state={phase:'playing',role:'tv',game:{events,motion,turnId:'a'}};
  const tvSounds=audioCues(state,0,1000);
  const player=id=>({...state,role:'player',me:{id}});
  assert.deepEqual(tvSounds.map(({sound,at})=>[sound,at]),[
    ['dados',roll.at],['paso',crossing.settlesAt],['salida',crossing.settlesAt],
    ['paso',move.at+move.duration*2/3],['paso',move.at+move.duration],
    ['carta',card.at],['pago',transfer.settlesAt],
  ]);
  assert.deepEqual(audioCues(player('a'),0,1000),tvSounds);
  assert.deepEqual(audioCues(player('b'),0,1000),[...tvSounds.slice(0,-1),{sound:'cobro',at:transfer.settlesAt,volume:1}]);
  assert.deepEqual(audioCues(player('c'),0,1000),tvSounds);
  assert.deepEqual(audioCues({...state,role:'guest'},0,1000),[]);
  assert.deepEqual(audioCues(state,5,1000),[]);
  const next={...state,game:{...state.game,events:[...events,{seq:6,type:'turn',actor:'b'}]}};
  assert.deepEqual(audioCues(next,5,1000),[{sound:'turno',at:motion.until,volume:1}]);
});

test('las acciones públicas de otros jugadores suenan en todos los móviles con efectos activos',()=>{
  const operations=['start','turn','buy','auction','build','sell','mortgage','redeem','jail','release','bankrupt','trade'];
  const events=operations.map((type,index)=>({seq:index+1,type,actor:'cpu'}));
  events.push({seq:events.length+1,type:'trade-open',actor:'cpu',fromPlayer:'cpu',toPlayer:'a'});
  const state={phase:'playing',role:'player',me:{id:'b'},game:{events}};
  const publicSounds=['turno','turno','compra','subasta','obra','derribo','hipoteca','rescate','guardia','rescate','bancarrota','trato'];
  assert.deepEqual(audioCues(state,0,1000).map(cue=>cue.sound),publicSounds);
  assert.deepEqual(audioCues({...state,me:{id:'a'}},0,1000).map(cue=>cue.sound),[...publicSounds,'turno']);
  assert.deepEqual(audioCues({...state,role:'tv'},0,1000).map(cue=>cue.sound),[...publicSounds,'turno']);
});

test('cada aviso y la pista de fondo tienen un WAV CC0 con origen y huella verificables',async()=>{
  const base=new URL('../public/assets/audio/',import.meta.url);
  const {license,sources,sounds}=JSON.parse(await readFile(new URL('manifest.json',base)));
  const hash=data=>createHash('sha256').update(data).digest('hex');
  assert.equal(license,'CC0-1.0');
  assert.deepEqual(Object.keys(sounds).sort(),[...soundEffects,'puerto'].sort());
  assert.equal(new Set(Object.values(sounds).map(sound=>sound.sourceHash)).size,Object.keys(sounds).length);
  assert.deepEqual((await readdir(base)).sort(),['manifest.json',...Object.keys(sounds).map(name=>name+'.wav')].sort());
  for(const [name,sound] of Object.entries(sounds)){
    assert.ok(sources[sound.source]?.url.startsWith('https://'),name);
    assert.equal(sound.output,name+'.wav');
    const data=await readFile(new URL(sound.output,base));
    assert.equal(hash(data),sound.sha256);
    assert.equal(data.toString('ascii',0,4),'RIFF');
    assert.equal(data.toString('ascii',8,12),'WAVE');
    assert.equal(data.toString('ascii',36,40),'data');
    assert.equal(data.readUInt32LE(40),data.length-44);
    assert.equal(data.readUInt16LE(20),1);
    assert.equal(data.readUInt16LE(22),1);
    assert.equal(data.readUInt32LE(24),24000);
    assert.equal(data.readUInt16LE(34),16);
    const frames=(data.length-44)/2;
    assert.ok(Math.abs(frames/24000-sound.duration)<.0001);
    let peak=0,tailEnergy=0,activeEnergy=0;
    const tail=Math.min(2400,Math.round(frames/3));
    for(let i=0;i<frames;i++){
      const sample=data.readInt16LE(44+2*i)/32767;
      peak=Math.max(peak,Math.abs(sample));
      activeEnergy+=sample*sample;
      if(i>=frames-tail)tailEnergy+=sample*sample;
    }
    assert.ok(peak>.06&&peak<=.531,name);
    assert.ok(activeEnergy/frames>.00035,name);
    assert.ok(tailEnergy/tail>.0000005,`Hay una cola silenciosa en ${name}`);
    if(sound.loopMs)assert.ok(Math.abs(data.readInt16LE(44)-data.readInt16LE(data.length-2))<2200);
    else {
      assert.equal(data.readInt16LE(44),0);
      assert.equal(data.readInt16LE(data.length-2),0);
    }
  }
});

test('música y efectos se controlan por separado y respetan el silencio guardado anteriormente',async t=>{
  const document=new EventTarget();
  const preferences=new Map([['imperio-urbano.audio.tv','false']]);
  const starts=[],stops=[];
  let time=5;
  const globals={
    document,
    localStorage:{getItem:key=>preferences.get(key),setItem:(key,value)=>preferences.set(key,value)},
    fetch:async url=>({ok:true,arrayBuffer:async ()=>({name:url.pathname.split('/').at(-1),duration:65})}),
    AudioContext:class {
      state='suspended';
      get currentTime(){return time;}
      async resume(){this.state='running';}
      async close(){this.state='closed';}
      async decodeAudioData(buffer){return buffer;}
      createGain(){return {connect(){},disconnect(){},gain:{linearRampToValueAtTime(){}}};}
      createBufferSource(){
        return {
          connect(){},disconnect(){},
          start(at,offset){starts.push({name:this.buffer.name,offset});},
          stop(){stops.push(this.buffer.name);},
        };
      }
    },
  };
  for(const [key,value] of Object.entries(globals)){
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
  }
  function button(){
    return Object.assign(new EventTarget(),{setAttribute(key,value){this[key]=value;}});
  }
  const effectsButton=button(),musicButton=button();
  const audio=createGameAudio({effectsButton,musicButton});
  t.after(()=>audio.dispose());
  const events=[];
  const update=()=>audio.update({room:{id:'sala'},roundId:1,role:'tv',phase:'playing',game:{events,turnId:'a'}},true,true);
  const click=async control=>{control.dispatchEvent(new Event('click'));await flush();};
  update();
  await audio.prime();
  assert.equal(effectsButton['aria-pressed'],'false');
  assert.equal(musicButton['aria-pressed'],'false');
  assert.deepEqual(starts,[]);

  await click(musicButton);
  assert.deepEqual(starts,[{name:'puerto.wav',offset:0}]);
  assert.equal(effectsButton['aria-pressed'],'false');
  time+=3;
  await click(musicButton);
  await click(effectsButton);
  events.push({seq:1,type:'roll',actor:'a'});
  update();
  await flush();
  assert.equal(starts.at(-1).name,'dados.wav');
  assert.deepEqual(stops,['puerto.wav']);

  await click(musicButton);
  assert.deepEqual(starts.at(-1),{name:'puerto.wav',offset:3});
  await click(effectsButton);
  assert.deepEqual(stops,['puerto.wav','dados.wav']);
  events.push({seq:2,type:'roll',actor:'a'});
  update();
  await flush();
  assert.equal(starts.filter(item=>item.name==='dados.wav').length,1);
  assert.equal(preferences.get('imperio-urbano.audio.tv.effects'),'false');
  assert.equal(preferences.get('imperio-urbano.audio.tv.music'),'true');
});

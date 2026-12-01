import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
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
  assert.deepEqual(audioCues(player('b'),0,1000),[{sound:'cobro',at:transfer.settlesAt,volume:1}]);
  assert.deepEqual(audioCues(player('c'),0,1000),[]);
  assert.deepEqual(audioCues(state,5,1000),[]);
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

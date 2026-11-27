// Offline conversion of licensed recordings to actual WAV assets. No synthesis.
// Run in the browser QA image; production only plays the prepared files.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {softenRecording,audioLevels} from './mastering.mjs';
const {chromium}=createRequire('/qa/package.json')('playwright'),root=new URL('./',import.meta.url),output=new URL('../../public/assets/audio/',root);
const selection=JSON.parse(await readFile(new URL('selection.json',root),'utf8')),rate=22050;
const hash=data=>createHash('sha256').update(data).digest('hex');
const browser=await chromium.launch({args:['--no-sandbox']}),page=await browser.newPage(),decoded=new Map(),manifest={license:selection.license,author:selection.author,authors:selection.authors,packs:selection.packs,sounds:{}};
try{
  await mkdir(output,{recursive:true});
  for(const [name,sound] of Object.entries(selection.sounds)){
    const sources=[];
    for(const clip of sound.clips){const key=`${clip.pack}/${clip.file}`;if(!decoded.has(key)){const bytes=await readFile(new URL(`source/${key}`,root)),pcm=await page.evaluate(async data=>{const context=new OfflineAudioContext(1,1,22050),buffer=await context.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer),channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));return {rate:buffer.sampleRate,duration:buffer.duration,samples:Array.from(channels[0],(_,i)=>channels.reduce((sum,c)=>sum+c[i],0)/channels.length)};},bytes.toString('base64'));decoded.set(key,{...pcm,sha256:hash(bytes)});}sources.push({...clip,...decoded.get(key)});}
    const available=(clip,settings)=>Math.min(settings.length??clip.duration,clip.duration-(settings.from||0));
    const duration=sound.duration??Math.max(...sources.map((clip,i)=>(sound.clips[i].at||0)+available(clip,sound.clips[i])/(sound.clips[i].rate||1)));let samples=new Float32Array(Math.ceil(duration*rate));
    for(let i=0;i<sources.length;i++){const clip=sources[i],settings=sound.clips[i],speed=settings.rate||1,start=Math.round((settings.at||0)*rate),first=Math.round((settings.from||0)*rate),length=Math.ceil(available(clip,settings)*rate/speed);if(length<=0)throw Error(`Empty source range: ${name}`);for(let n=0;n<length&&start+n<samples.length;n++){const position=first+n*speed,index=Math.floor(position),fraction=position-index,value=(clip.samples[index]||0)*(1-fraction)+(clip.samples[index+1]||0)*fraction,fade=Math.min(1,n/(rate*.003),(length-n)/(rate*.012));samples[start+n]+=value*(settings.gain??1)*fade;}}
    const mastering={...selection.mastering,...sound.mastering},before=audioLevels(samples);samples=softenRecording(samples,rate,mastering);const after=audioLevels(samples),wav=Buffer.alloc(44+samples.length*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(samples.length*2,40);for(let i=0;i<samples.length;i++)wav.writeInt16LE(Math.round(samples[i]*32767),44+i*2);
    await writeFile(new URL(`${name}.wav`,output),wav);manifest.sounds[name]={file:`${name}.wav`,duration:samples.length/rate,sha256:hash(wav),sources:sound.clips.map(clip=>({pack:clip.pack,file:clip.file,sha256:decoded.get(`${clip.pack}/${clip.file}`).sha256})),mastering,levels:{before,after},processing:'Recorded clips and complete musical fanfares; mono PCM 22050 Hz, source range trim, filtering, gentle crest control, RMS normalization with peak ceiling; selection.json records every edit'};
  }
  await writeFile(new URL('manifest.json',output),JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(Object.fromEntries(Object.entries(manifest.sounds).map(([name,s])=>[name,s.duration]))));
}finally{await browser.close();}

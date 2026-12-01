import {createHash} from 'node:crypto';
import {readFile,mkdir,readdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';

const {chromium}=createRequire('/qa/package.json')('playwright');
const directory=resolve(process.argv[2]??'artifacts/imperio-urbano/audio-cc0');
const inspect=process.argv.includes('--inspect');
const target=new URL('../public/assets/audio/',import.meta.url);
const sha256=data=>createHash('sha256').update(data).digest('hex');
const browser=await chromium.launch();
try{
  const page=await browser.newPage();
  const scoreFile=new URL('./audio-edits.json',import.meta.url);
  const score=inspect?null:JSON.parse(await readFile(scoreFile,'utf8'));
  const selection=inspect?Object.fromEntries((await readdir(directory)).filter(f=>/\.(wav|mp3|ogg|flac)$/i.test(f)).map(file=>[file,{file}])):score.sounds;
  const sounds={};
  if(!inspect)await mkdir(target,{recursive:true});
  for(const [name,edit] of Object.entries(selection)){
    const source=await readFile(join(directory,edit.file));
    const result=await page.evaluate(async ({data,inspect,edit})=>{
      const rate=24000;
      const decoder=new OfflineAudioContext(1,1,rate);
      const input=await decoder.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
      const length=input.length;
      const peak=samples=>samples.reduce((max,v)=>Math.max(max,Math.abs(v)),0);
      const rms=samples=>Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length);
      const mono=buffer=>{
        const samples=new Float32Array(buffer.length);
        for(let channel=0;channel<buffer.numberOfChannels;channel++){
          const track=buffer.getChannelData(channel);
          for(let i=0;i<track.length;i++)samples[i]+=track[i]/buffer.numberOfChannels;
        }
        return samples;
      };
      const windows=(samples,size)=>Array.from({length:Math.ceil(samples.length/size)},(_,index)=>rms(samples.subarray(index*size,(index+1)*size)));
      const db=value=>Math.round(20*Math.log10(Math.max(1e-5,value)));
      if(inspect){
        const samples=mono(input),step=length/rate>18?.5:.05;
        const levels=windows(samples,Math.floor(rate*step)).map(db);
        return {duration:+(length/rate).toFixed(3),peak:db(peak(samples)),step,levels:levels.length>48?[...levels.slice(0,30),'…',...levels.slice(-18)]:levels};
      }
      const from=Math.round((edit.from??0)*rate),to=Math.min(length,Math.round((edit.to??length/rate)*rate));
      const context=new OfflineAudioContext(1,to-from,rate);
      const segment=context.createBuffer(1,to-from,rate);
      segment.copyToChannel(mono(input).subarray(from,to),0);
      const player=context.createBufferSource(),high=context.createBiquadFilter(),low=context.createBiquadFilter();
      player.buffer=segment;high.type='highpass';high.frequency.value=50;high.Q.value=Math.SQRT1_2;
      low.type='lowpass';low.frequency.value=edit.lowPass??6500;low.Q.value=Math.SQRT1_2;
      player.connect(high);high.connect(low);low.connect(context.destination);player.start();
      let samples=(await context.startRendering()).getChannelData(0);
      if(edit.loopMs){
        const overlap=Math.round(rate*edit.loopMs/1000);
        const joined=samples.slice(overlap);
        for(let i=0;i<overlap;i++){
          const progress=(i+1)/overlap,tail=joined.length-overlap+i;
          joined[tail]=joined[tail]*(1-progress)+samples[i]*progress;
        }
        samples=joined;
      }else{
        const size=120,levels=windows(samples,size),threshold=Math.max(...levels)*.035;
        const first=levels.findIndex(level=>level>=threshold),last=levels.findLastIndex(level=>level>=threshold);
        if(first<0||threshold<.000015)throw Error('La toma no tiene señal suficiente.');
        samples=samples.subarray(Math.max(0,first-1)*size,(last+3)*size);
        const attack=Math.min(96,Math.floor(samples.length/4));
        const release=Math.min(Math.round(rate*(edit.fadeMs??24)/1000),Math.floor(samples.length/3));
        for(let i=0;i<attack;i++)samples[i]*=i/attack;
        for(let i=0;i<release;i++)samples[samples.length-1-i]*=i/release;
      }
      const gain=Math.min(.53/peak(samples),(edit.rms??.053)/rms(samples));
      const bytes=new ArrayBuffer(44+samples.length*2),view=new DataView(bytes);
      for(const [offset,label] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']]){
        for(const [i,char] of [...label].entries())view.setUint8(offset+i,char.charCodeAt(0));
      }
      view.setUint32(4,bytes.byteLength-8,true);view.setUint32(16,16,true);
      view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);
      view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
      view.setUint32(40,samples.length*2,true);
      for(let i=0;i<samples.length;i++)view.setInt16(44+2*i,Math.round(samples[i]*gain*32767),true);
      const octets=new Uint8Array(bytes),pieces=[];
      for(let i=0;i<octets.length;i+=16000)pieces.push(String.fromCharCode(...octets.subarray(i,i+16000)));
      return {base64:btoa(pieces.join('')),duration:+(samples.length/rate).toFixed(4),peakDb:db(peak(samples)*gain),rmsDb:db(rms(samples)*gain)};
    },{data:source.toString('base64'),inspect,edit});
    if(inspect){console.log(name,JSON.stringify(result));continue;}
    const {base64,...stats}=result;
    const wav=Buffer.from(base64,'base64'),file=name+'.wav';
    await writeFile(new URL(file,target),wav);
    sounds[name]={...edit,output:file,sourceHash:sha256(source),sha256:sha256(wav),...stats};
    console.log(name,stats);
  }
  if(!inspect)await writeFile(new URL('manifest.json',target),JSON.stringify({license:'CC0-1.0',sources:score.sources,sounds},null,2)+'\n');
}finally{
  await browser.close();
}

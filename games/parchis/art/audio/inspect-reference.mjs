// Development-only acoustic inspection. Never imports reference audio into game assets.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire('/qa/package.json')('playwright');
const browser=await chromium.launch({args:['--no-sandbox']}),page=await browser.newPage(),report=[];
try{
  const selection=JSON.parse(await readFile(new URL('selection.json',import.meta.url),'utf8'));
  for(const [group,folder] of [['reference','/reference'],...Object.keys(selection.packs).map(pack=>[pack,fileURLToPath(new URL(`source/${pack}/`,import.meta.url))])]){
    const names=(await readdir(folder)).filter(name=>/\.(ogg|wav|flac)$/i.test(name));
    for(const name of names){const bytes=await readFile(join(folder,name));const metrics=await page.evaluate(async base64=>{
      const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),context=new OfflineAudioContext(1,1,44100),buffer=await context.decodeAudioData(bytes.buffer),data=buffer.getChannelData(0);let peak=0,sum=0,start=data.length,end=0;
      for(let i=0;i<data.length;i++){const v=Math.abs(data[i]);peak=Math.max(peak,v);sum+=v*v;if(v>.003){start=Math.min(start,i);end=i;}}
      const envelope=[];for(let i=0;i<data.length;i+=Math.round(buffer.sampleRate*.05)){let s=0,n=0;for(let j=i;j<Math.min(data.length,i+buffer.sampleRate*.05);j++){s+=data[j]*data[j];n++;}envelope.push(Math.sqrt(s/n));}
      return {duration:buffer.duration,rate:buffer.sampleRate,channels:buffer.numberOfChannels,peak,rms:Math.sqrt(sum/data.length),activeDuration:(end-start)/buffer.sampleRate,envelope};
    },bytes.toString('base64'));report.push({group,name,...metrics});}
  }
  await writeFile('/artifacts/parchis/audio-reference-analysis.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report.map(({group,name,duration,activeDuration})=>({group,name,seconds:Number(duration.toFixed(3)),active:Number(activeDuration.toFixed(3))}))));
}finally{await browser.close();}

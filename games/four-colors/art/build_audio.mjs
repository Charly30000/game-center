import http from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {FOUR_COLORS_AUDIO} from '../public/audio-assets.js';

const require=createRequire('/qa/package.json'),{chromium}=require('playwright');
const cc0={play:'playcard.wav',draw:'draw.wav',reverse:'untap.wav',skip:'tap.wav',color:'stagechangeoldnotification.wav',shuffle:'shuffle.wav',pass:'Passturn.wav',error:'error.wav',victory:'victory-fanfare-short.wav',finished:'fanfaresad.ogg'};
const only=process.argv.find(argument=>argument.startsWith('--only='))?.slice(7);
if(only&&!Object.hasOwn(FOUR_COLORS_AUDIO,only))throw Error('Efecto desconocido: '+only);
const catalog=only?{[only]:FOUR_COLORS_AUDIO[only]}:FOUR_COLORS_AUDIO;
const root=new URL('./',import.meta.url),output=new URL('../public/assets/audio/',import.meta.url);
const source='https://opengameart.org/content/card-game-sounds';
const server=http.createServer(async(request,response)=>{
  try{
    if(request.url==='/'){response.setHeader('Content-Type','text/html');response.end('<title>Exportar audio de 4 Colors</title>');return;}
    const path=request.url==='/audio-synth.js'?'audio-synth.js':Object.values(cc0).includes(request.url.slice(1))?'source/audio/'+request.url.slice(1):null;
    if(!path){response.writeHead(404).end();return;}
    response.setHeader('Content-Type',path.endsWith('.js')?'application/javascript':path.endsWith('.ogg')?'audio/ogg':'audio/wav');response.end(await readFile(new URL(path,root)));
  }catch(error){response.writeHead(500).end(error.message);}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({args:['--no-sandbox']});
try{
  const page=await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const files=await page.evaluate(async({catalog,cc0})=>{
    const {renderFourColorsCue}=await import('./audio-synth.js'),result=[];
    for(const [kind,file]of Object.entries(catalog)){
      const rate=24000,decoder=new OfflineAudioContext(1,rate,rate);let decoded;
      if(cc0[kind]){
        const response=await fetch('/'+cc0[kind]);if(!response.ok)throw Error('No carga '+kind);
        decoded=await decoder.decodeAudioData(await response.arrayBuffer());
      }
      const context=new OfflineAudioContext(1,Math.ceil(rate*(decoded?decoded.duration+.05:2)),rate);
      if(decoded){
        const source=context.createBufferSource();source.buffer=decoded;source.connect(context.destination);source.start();
      }else renderFourColorsCue(context,context.destination,kind);
      const rendered=await context.startRendering();let samples=rendered.getChannelData(0);
      if(kind==='victory'&&samples.length>rate*4.8){
        // Conserva el arranque y la cadencia final, unidos con un fundido de potencia constante.
        const opening=Math.round(rate*2.8),ending=Math.round(rate*2.4),overlap=Math.round(rate*.4);
        const shortened=new Float32Array(opening+ending-overlap);shortened.set(samples.subarray(0,opening));
        for(let i=0;i<ending;i++){
          const target=opening-overlap+i,tail=samples[samples.length-ending+i];
          shortened[target]=i<overlap?shortened[target]*Math.cos(i/overlap*Math.PI/2)+tail*Math.sin(i/overlap*Math.PI/2):tail;
        }
        samples=shortened;
      }
      let first=0,last=samples.length-1,peak=0;
      while(first<last&&Math.abs(samples[first])<.00002)first++;while(last>first&&Math.abs(samples[last])<.00002)last--;
      first=Math.max(0,first-120);last=Math.min(samples.length-1,last+480);
      const count=last-first+1;for(let i=first;i<=last;i++)peak=Math.max(peak,Math.abs(samples[i]));if(peak<.001)throw Error('Audio vacío '+kind);
      // Mantiene la dinámica de la partitura propia; adapta las muestras externas a un pico suave.
      const volume=cc0[kind] ? (['victory','finished'].includes(kind) ? .55 : .24)/peak : 1;
      const data=new ArrayBuffer(44+count*2),view=new DataView(data),text=(at,value)=>[...value].forEach((letter,index)=>view.setUint8(at+index,letter.charCodeAt(0)));
      text(0,'RIFF');view.setUint32(4,data.byteLength-8,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,count*2,true);
      for(let i=0;i<count;i++){
        const fade=Math.min(1,i/120,(count-1-i)/240),sample=Math.max(-1,Math.min(1,samples[first+i]*volume*fade));view.setInt16(44+i*2,Math.round(sample*32767),true);
      }
      let binary='';const bytes=new Uint8Array(data);for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
      result.push({kind,file,duration:count/rate,sourceFile:cc0[kind]||null,...(kind==='victory'?{edit:{openingSeconds:2.8,endingSeconds:2.4,crossfadeSeconds:.4}}:{}),data:btoa(binary)});
    }
    return result;
  },{catalog,cc0});
  await mkdir(output,{recursive:true});const manifest=only?JSON.parse(await readFile(new URL('manifest.json',output),'utf8')).files:[];
  for(const {data,...entry}of files){
    const bytes=Buffer.from(data,'base64'),fanfare=['victory','finished'].includes(entry.kind);await writeFile(new URL(entry.file,output),bytes);
    const item={...entry,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),author:entry.kind==='victory'?'cynicmusic':fanfare?'Cal McEachern (Trex0n)':entry.sourceFile?'HaelDB':'4 Colors',license:entry.sourceFile?'CC0-1.0':'original-project-asset',source:entry.kind==='victory'?'https://opengameart.org/content/victory-fanfare-short':fanfare?'https://opengameart.org/content/happy-and-sad-tuba-fanfare':entry.sourceFile?source:'../../../art/audio-synth.js'};
    const index=manifest.findIndex(previous=>previous.kind===entry.kind);if(index<0)manifest.push(item);else manifest[index]=item;
  }
  await writeFile(new URL('manifest.json',output),JSON.stringify({format:'WAV PCM 16-bit mono 24000 Hz',files:manifest},null,2)+'\n');
  console.log(JSON.stringify({written:files.length,files:manifest.length,bytes:manifest.reduce((sum,item)=>sum+item.bytes,0),maxDuration:Math.max(...manifest.map(item=>item.duration))}));
}finally{await browser.close();server.close();}

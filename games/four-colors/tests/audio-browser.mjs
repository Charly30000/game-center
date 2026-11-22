import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

// Instrumenta nodos reales de Chromium, sin sustituir el motor ni el sonido.
export function recordGameAudio(){
  window.__gameAudio={contexts:[],starts:[]};const NativeContext=window.AudioContext;
  if(!NativeContext)return;
  window.AudioContext=class extends NativeContext{
    constructor(...args){
      super(...args);window.__gameAudio.contexts.push(this);
      for(const method of ['createOscillator','createBufferSource']){
        const create=this[method].bind(this);
        this[method]=(...args)=>{const source=create(...args),start=source.start.bind(source);source.start=(...args)=>{window.__gameAudio.starts.push({method,at:args[0]});return start(...args);};return source;};
      }
    }
  };
}

export async function verifyAudioRendering(browser,base){
  const page=await browser.newPage();
  try{
    await page.route('**/app.js',route=>route.fulfill({contentType:'application/javascript',body:''}));await page.goto(base);
    const result=await page.evaluate(async()=>{
      const {FOUR_COLORS_AUDIO}=await import('./audio-assets.js'),files=Object.entries(FOUR_COLORS_AUDIO);
      const sampleRate=24000,decoder=new OfflineAudioContext(1,sampleRate,sampleRate),clips=[];let cursor=0;
      for(const [kind,file]of files){
        const response=await fetch(new URL(`./assets/audio/${file}`,location.href));if(!response.ok)throw Error('No carga '+file);
        const buffer=await decoder.decodeAudioData(await response.arrayBuffer());if(buffer.numberOfChannels!==1||buffer.duration>(['victory','finished'].includes(kind)?12:1.2))throw Error('Formato incorrecto '+file);
        const slot=Math.max(1.3,buffer.duration+.15);clips.push({kind,file,buffer,start:cursor,end:cursor+slot});cursor+=slot;
      }
      const length=Math.ceil((cursor+.3)*sampleRate);
      const context=new OfflineAudioContext(1,length,sampleRate),master=context.createGain();master.gain.value=.65;master.connect(context.destination);
      for(const clip of clips){
        const voice=context.createBufferSource();voice.buffer=clip.buffer;voice.connect(master);voice.start(clip.start+.04);
      }
      const buffer=await context.startRendering(),samples=buffer.getChannelData(0),sounds=[];
      for(const {kind,file,start:from,end:until}of clips){
        let peak=0,energy=0,hash=2166136261,last=0;
        const start=Math.floor(from*sampleRate),end=Math.floor(until*sampleRate);
        for(let i=start;i<end;i++){const sample=samples[i];if(!Number.isFinite(sample))throw Error('Muestra inválida');peak=Math.max(peak,Math.abs(sample));energy+=sample*sample;if(Math.abs(sample)>.0002)last=i-start;hash=Math.imul(hash^Math.round(sample*32767),16777619)>>>0;}
        sounds.push({kind,file,peak,rms:Math.sqrt(energy/(end-start)),duration:last/sampleRate,hash});
      }
      const bytes=new ArrayBuffer(44+samples.length*2),view=new DataView(bytes),text=(at,value)=>[...value].forEach((letter,index)=>view.setUint8(at+index,letter.charCodeAt(0)));
      text(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,samples.length*2,true);
      for(let i=0;i<samples.length;i++)view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
      let binary='';const data=new Uint8Array(bytes);for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384));
      return {sounds,wav:btoa(binary)};
    });
    assert.equal(result.sounds.length,17);assert.equal(new Set(result.sounds.map(sound=>sound.hash)).size,17,'Cada sonido tiene una señal distinta');
    for(const sound of result.sounds){assert.ok(sound.peak>.005&&sound.peak<.8,JSON.stringify(sound));assert.ok(sound.rms>.0005&&sound.duration<(['victory','finished'].includes(sound.kind)?12:1.2),JSON.stringify(sound));}
    await writeFile('/artifacts/four-colors/sounds-preview.wav',Buffer.from(result.wav,'base64'));
    return {sounds:result.sounds,preview:'sounds-preview.wav'};
  }finally{await page.close();}
}

export async function verifyAudioLifecycle(browser,base){
  const page=await browser.newPage();
  try{
    await page.route('**/app.js',route=>route.fulfill({contentType:'application/javascript',body:''}));await page.goto(base);await page.evaluate(recordGameAudio);
    await page.evaluate(async()=>{
      const {createFourColorsAudio}=await import('./game-audio.js');
      window.__testAudio=createFourColorsAudio();
      window.__audioState={room:{id:'audio'},roundId:'one',role:'tv',phase:'playing',me:null,game:{revision:0,counts:{a:5},turnId:'a',recycleCount:0,lastEvent:{kind:'start'}}};
      window.__testAudio.sync(window.__audioState,{active:true,online:true});
      const button=document.createElement('button');button.id='audio-unlock-test';button.textContent='Activar sonido';button.onclick=()=>window.__testAudio.unlock();document.querySelector('#app').append(button);
    });
    assert.equal(await page.evaluate(()=>window.__gameAudio.contexts.length),0,'No abre audio sin interacción');
    await page.locator('#audio-unlock-test').click();await page.waitForFunction(()=>window.__testAudio.unlocked);
    await page.evaluate(()=>{const state=structuredClone(window.__audioState);state.game.revision++;state.game.lastEvent={kind:'play',playerId:'a',card:{color:'wild',value:'draw4'},pendingDraw:4};window.__audioState=state;window.__testAudio.sync(state,{active:true,online:true});});
    await page.waitForFunction(()=>window.__gameAudio.starts.length>=3);
    const played=await page.evaluate(()=>window.__gameAudio.starts.length);assert.equal(played,3,'Reproduce los tres archivos de carta, color y penalización');
    assert.equal(await page.evaluate(()=>window.__gameAudio.starts.some(voice=>voice.method==='createOscillator')),false,'La partida reproduce archivos sin síntesis');
    await page.evaluate(()=>window.__testAudio.sync(structuredClone(window.__audioState),{active:true,online:true}));assert.equal(await page.evaluate(()=>window.__gameAudio.starts.length),played);
    await page.evaluate(()=>window.__testAudio.toggle());assert.equal(await page.evaluate(()=>localStorage.getItem('four-colors.audio.muted')),'true');
    await page.evaluate(()=>{window.__audioState.game.revision++;window.__audioState.game.lastEvent={kind:'draw',playerId:'a',count:2};window.__testAudio.sync(structuredClone(window.__audioState),{active:true,online:true});});
    assert.equal(await page.evaluate(()=>window.__gameAudio.starts.length),played);
    await page.evaluate(()=>window.__testAudio.toggle());assert.equal(await page.evaluate(()=>window.__gameAudio.starts.length),played,'Reactivar no reproduce el pasado');
    await page.evaluate(()=>{window.__testAudio.feedback('turn');window.__testAudio.dispose();});
    await page.waitForFunction(()=>window.__gameAudio.contexts[0].state==='closed');
    return {realContext:true,gestureUnlock:true,duplicateSuppressed:true,persistedMute:true,closedOnDispose:true};
  }finally{await page.close();}
}

export async function verifyAudioHeader(browser,base,snap){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});await context.addInitScript(recordGameAudio);
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.goto(base);await page.locator('[data-room]').first().click();await page.locator('[data-role="player"]').click();
    await page.locator('#player-name').fill('Prueba sonidos');await page.locator('[data-avatar="7"]').click();
    await page.waitForFunction(()=>window.__gameAudio.starts.length>0);
    await page.locator('#profile>button').click();await page.locator('.waiting').waitFor();
    // Suspensión real de Chromium: el icono debe seguir al contexto y un toque lo recupera.
    await page.evaluate(()=>window.__gameAudio.contexts.at(-1).suspend());
    await page.waitForFunction(()=>document.querySelector('#four-colors-sound').getAttribute('aria-pressed')==='false');
    await page.locator('#four-colors-sound').tap();await page.waitForFunction(()=>document.querySelector('#four-colors-sound').getAttribute('aria-pressed')==='true');
    assert.equal(await page.evaluate(()=>localStorage.getItem('four-colors.audio.muted')),'false');
    // La intención al empezar el gesto se conserva aunque el sistema reanude antes del clic.
    await page.evaluate(()=>window.__gameAudio.contexts.at(-1).suspend());
    await page.waitForFunction(()=>document.querySelector('#four-colors-sound').getAttribute('aria-pressed')==='false');
    const soundBox=await page.locator('#four-colors-sound').boundingBox();await page.mouse.move(soundBox.x+soundBox.width/2,soundBox.y+soundBox.height/2);await page.mouse.down();
    await page.evaluate(()=>window.__gameAudio.contexts.at(-1).resume());await page.mouse.up();
    assert.equal(await page.locator('#four-colors-sound').getAttribute('aria-pressed'),'true');
    // Simula una promesa bloqueada por el navegador; los contextos y la recuperación son reales.
    await page.evaluate(async()=>{const context=window.__gameAudio.contexts.at(-1);await context.suspend();context.resume=()=>new Promise(resolve=>window.__releaseAudioResume=resolve);});
    await page.waitForFunction(()=>document.querySelector('#four-colors-sound').getAttribute('aria-pressed')==='false');
    await page.locator('#four-colors-sound').tap();assert.equal(await page.locator('#four-colors-sound').getAttribute('aria-pressed'),'false');
    await page.locator('#four-colors-sound').tap();await page.waitForFunction(()=>document.querySelector('#four-colors-sound').getAttribute('aria-pressed')==='true');
    assert.equal(await page.evaluate(()=>window.__gameAudio.contexts[0].state),'closed');
    await page.evaluate(()=>window.__releaseAudioResume());assert.equal(await page.locator('#four-colors-sound').getAttribute('aria-pressed'),'true');
    await page.evaluate(()=>window.__gameAudio.contexts.at(-1).close());await page.waitForFunction(()=>document.querySelector('#four-colors-sound').getAttribute('aria-pressed')==='false');
    await page.locator('#four-colors-sound').tap();await page.waitForFunction(()=>document.querySelector('#four-colors-sound').getAttribute('aria-pressed')==='true');
    // Un gesto sobre otro control también puede completar el desbloqueo en touchend/click.
    await page.locator('[data-action="edit"]').click();
    await page.evaluate(async()=>{const context=window.__gameAudio.contexts.at(-1),resume=context.resume.bind(context);await context.suspend();let tries=0;context.resume=()=>++tries===1?new Promise(()=>{}):resume();});
    await page.locator('[data-avatar="8"]').tap();await page.waitForFunction(()=>document.querySelector('#four-colors-sound').getAttribute('aria-pressed')==='true');
    const previousSounds=await page.evaluate(()=>window.__gameAudio.starts.length);await page.locator('[data-avatar="9"]').tap();
    await page.waitForFunction(count=>window.__gameAudio.starts.length>count,previousSounds);
    await page.locator('#profile>button').click();await page.locator('.waiting').waitFor();
    await page.locator('#four-colors-sound').click();assert.equal(await page.locator('#four-colors-sound').getAttribute('aria-pressed'),'false');
    await page.reload();await page.locator('.waiting').waitFor();assert.equal(await page.locator('#four-colors-sound').getAttribute('aria-pressed'),'false');
    assert.equal(await page.evaluate(()=>window.__gameAudio.contexts.length),0,'El silencio persiste sin abrir contexto tras recargar');
    await page.locator('#four-colors-sound').click();await page.waitForFunction(()=>document.querySelector('#four-colors-sound').getAttribute('aria-pressed')==='true');
    await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen();});
    for(const [width,height]of [[320,568],[390,844],[568,320],[667,375],[1280,720],[1920,1080]]){
      await page.setViewportSize({width,height});await snap(page,`sonido-cabecera-${width}x${height}`);
    }
    assert.deepEqual(errors,[]);return {profileFeedback:true,muteSurvivesReload:true,nativeSuspensionRecovery:true,pendingResumeRecovery:true,closedContextRecovery:true,gestureIntentPreserved:true,touchEndRecovery:true,headerViewports:6,errors};
  }finally{await context.close();}
}

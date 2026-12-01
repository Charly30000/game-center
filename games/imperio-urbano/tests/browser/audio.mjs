import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {personalView,publicView} from '../../domain/presentation.mjs';
import {openFixture} from './fixture.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const fixture=await openFixture(71);
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const mode3d=process.env.AUDIO_3D==='1';
const errors=[];

try{
  const {hub}=fixture;
  const [room]=hub.rooms.values();
  hub.connect('fixture-tv',{role:'tv',roomId:room.id});
  const players=['Alicia','Bruno'].map((name,index)=>{
    const id='fixture-player-'+index;
    const player=hub.connect(id,{role:'player',roomId:room.id});
    hub.action(id,'profile',{name,avatar:index});
    return player;
  });
  async function screen(viewport,player){
    const page=await browser.newPage({viewport});
    page.setDefaultTimeout(20000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(({token,roomId})=>{
      const sessionKey='imperio-urbano.session.'+roomId;
      if(token&&!localStorage.getItem(sessionKey))localStorage.setItem(sessionKey,token);
      const originalFetch=window.fetch;
      const fetched=new WeakMap(),decoded=new WeakMap();
      const samples=window.samples={starts:[],stops:[],mime:{}};
      window.fetch=async (...args)=>{
        const response=await originalFetch(...args);
        const sound=new URL(response.url||location.href).pathname.match(/\/audio\/([a-z]+)\.wav$/)?.[1];
        if(sound){
          samples.mime[sound]=response.headers.get('content-type');
          const bytes=response.arrayBuffer.bind(response);
          response.arrayBuffer=async ()=>{
            const data=await bytes();
            fetched.set(data,sound);
            return data;
          };
        }
        return response;
      };
      const decode=AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData=async function(data){
        const buffer=await decode.call(this,data);
        decoded.set(buffer,fetched.get(data));
        return buffer;
      };
      const start=AudioBufferSourceNode.prototype.start;
      const stop=AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start=function(at=0,offset=0){
        const result=start.call(this,at,offset);
        const now=performance.timeOrigin+performance.now();
        samples.starts.push({sound:decoded.get(this.buffer),loop:this.loop,at:now+1000*Math.max(0,at-this.context.currentTime)});
        return result;
      };
      AudioBufferSourceNode.prototype.stop=function(...args){
        const result=stop.apply(this,args);
        samples.stops.push(decoded.get(this.buffer));
        return result;
      };
    },{roomId:room.id,token:player?.token});
    await page.goto(fixture.url+'?room='+room.id);
    return page;
  }
  const toggle=page=>page.locator('#sound-toggle');
  const heard=(page,sound)=>page.waitForFunction(name=>window.samples.starts.find(s=>s.sound===name)??null,sound).then(handle=>handle.jsonValue());
  const tv=await screen({width:mode3d?960:1920,height:mode3d?600:1080});
  assert.equal(await toggle(tv).isVisible(),false);
  await tv.locator('[data-role="tv"]').click();
  await tv.waitForFunction(()=>document.querySelector('#sound-toggle')?.getAttribute('aria-pressed')==='true');
  hub.action('fixture-tv','start',{roundId:room.roundId});
  await tv.locator('[data-flat]').waitFor();
  if(mode3d)await tv.locator('.has-scene canvas').waitFor();
  else await tv.locator('[data-flat]').click();
  const game=room.match.engine;
  const turn=game.players.find(p=>p.id===game.turnId);
  turn.position=39;
  game.decks.chest=['chest-rebate',...game.decks.chest.filter(id=>id!=='chest-rebate')];
  room.match.publicData=publicView(game);
  room.match.tvData={...room.match.tvData,...room.match.publicData,events:game.events};
  room.match.privateData=Object.fromEntries(game.players.map(p=>[p.id,personalView(game,p)]));
  hub.emit(room.id);
  const mobile=await screen({width:320,height:568},players.find(player=>player.playerId===turn.id));
  await toggle(mobile).waitFor();
  assert.equal(await toggle(mobile).getAttribute('aria-pressed'),'false');
  await mobile.locator('[data-iu="throw-dice"]').waitFor();
  await mobile.getByRole('button',{name:'Cerrar dados'}).click();
  await toggle(mobile).click();
  await mobile.waitForFunction(()=>document.querySelector('#sound-toggle')?.getAttribute('aria-pressed')==='true');
  assert.ok(await mobile.locator('.site-header').evaluate(header=>header.scrollWidth<=header.clientWidth));
  const theme=await heard(tv,'puerto');
  assert.equal(theme.loop,true);
  const values=[0,1];
  game.random=()=>values.shift()??0;
  await mobile.locator('[data-iu="roll"]').click();
  await mobile.locator('[data-iu="throw-dice"]').click();
  const [tvDice,mobileDice]=await Promise.all([heard(tv,'dados'),heard(mobile,'dados')]);
  const motion=room.match.motion;
  const roll=motion.clips.find(clip=>clip.type==='roll');
  assert(Math.abs(tvDice.at-mobileDice.at)<180,`Los dados se programaron con ${Math.round(tvDice.at-mobileDice.at)} ms de diferencia`);
  assert(Math.abs(mobileDice.at-roll.at)<170);
  assert.equal(turn.position,2);
  for(const page of [tv,mobile]){
    const [exit,card,coins]=await Promise.all(['salida','carta','cobro'].map(sound=>heard(page,sound)));
    assert(exit.at<card.at&&card.at<coins.at);
    assert.equal(await page.evaluate(()=>window.samples.mime.dados),'audio/wav');
  }
  assert.equal(await mobile.evaluate(()=>window.samples.starts.some(s=>s.loop)),false);
  await tv.waitForFunction(until=>Date.now()>=until,motion.until);
  const winner=game.players.find(player=>player!==turn);
  hub.complete(room.id,{winners:[winner.id]},room.roundId);
  await Promise.all([heard(tv,'victoria'),heard(mobile,'derrota')]);
  assert(await tv.evaluate(()=>window.samples.stops.includes('puerto')));
  await toggle(mobile).click();
  assert.equal(await mobile.evaluate(()=>localStorage.getItem('imperio-urbano.audio.player')),'false');
  await mobile.reload();
  await toggle(mobile).waitFor();
  assert.equal(await toggle(mobile).getAttribute('aria-pressed'),'false');
  assert.deepEqual(errors,[]);
  console.log(`Audio verificado en TV ${mode3d?'3D':'2D'} y móvil de 320 × 568. Dados, salida, carta, cobro, resultados y silencio persistente.`);
}finally{
  await browser.close();
  await fixture.close();
}

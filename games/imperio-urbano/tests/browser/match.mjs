import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {decide} from '../../domain/bot.mjs';
import {assertBoardGeometry,openFixture} from './fixture.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const output=process.env.CAPTURE_DIR||'/captures';
await mkdir(output,{recursive:true});
const fixture=await openFixture(19);
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']});
const report={scenarios:[],errors:[],screenshots:[]};
async function screenshot(page,name){
  await page.screenshot({path:output+'/'+name+'.png',timeout:35000});
  report.screenshots.push(name);
}
async function until(predicate,message){
  for(let i=0;i<500;i++){if(predicate())return;await delay(30);}
  throw new Error(message);
}
async function device(viewport){
  const ctx=await browser.newContext({viewport});
  await ctx.addInitScript(()=>{
    window.qaDraws=0;
    for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      const original=WebGL2RenderingContext.prototype[method];
      WebGL2RenderingContext.prototype[method]=function(...args){window.qaDraws++;return original.apply(this,args);};
    }
    const Native=WebSocket;
    window.WebSocket=class extends Native {
      constructor(...args){
        super(...args);window.qaSocket=this;
        this.addEventListener('message',event=>{
          const message=JSON.parse(event.data);
          if(message.type==='state')window.qaState=message;
        });
      }
    };
  });
  const page=await ctx.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',err=>report.errors.push(err.message));
  page.on('response',res=>{if(res.status()>=400)report.errors.push(res.status()+' '+new URL(res.url()).pathname);});
  return page;
}
async function pageFor(roomId,role,name,index){
  const sizes=[{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:430,height:932}];
  const page=await device(role==='tv'?{width:1920,height:1080}:sizes[index%sizes.length]);
  await page.goto(fixture.url+'?room='+roomId);
  await page.locator('[data-role="'+role+'"]').click();
  if(role==='player'){
    await page.locator('#player-name').fill(name);
    await page.locator('#profile button[type=submit]').click();
    await page.locator('.waiting').waitFor();
  }
  return page;
}
async function measure(tv){
  await tv.waitForFunction(()=>window.qaDraws>50,{},{timeout:45000});
  return tv.evaluate(async()=>{
    const canvas=document.querySelector('#game-view canvas'),gl=canvas.getContext('webgl2');
    const info=gl.getExtension('WEBGL_debug_renderer_info'),durations=[];
    const before=window.qaDraws;
    let last=performance.now();
    for(let i=0;i<28;i++){
      const now=await new Promise(requestAnimationFrame);
      if(i)durations.push(now-last);last=now;
    }
    durations.sort((a,b)=>a-b);
    return {renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      width:canvas.width,height:canvas.height,frames:durations.length,
      averageFps:+(1000*durations.length/durations.reduce((sum,n)=>sum+n,0)).toFixed(1),
      medianMs:+durations[Math.floor(durations.length/2)].toFixed(2),
      p95Ms:+durations[Math.floor(durations.length*.95)].toFixed(2),drawCalls:window.qaDraws-before};
  });
}
async function request(page,type,payload,room){
  if(room.match.motion?.until>Date.now())await delay(room.match.motion.until-Date.now()+10);
  const {revision}=room.match.publicData;
  const result=await page.evaluate(({type,payload,roundId,revision})=>new Promise(resolve=>{
    const socket=window.qaSocket,requestId=crypto.randomUUID();
    const listener=e=>{
      const m=JSON.parse(e.data);if(m.requestId!==requestId)return;
      socket.removeEventListener('message',listener);resolve(m);
    };
    socket.addEventListener('message',listener);
    socket.send(JSON.stringify({type,requestId,payload:{...payload,roundId,revision}}));
  }),{type,payload,roundId:room.roundId,revision});
  assert.equal(result.type,'ack',JSON.stringify(result));
}
async function playThrough(room,pages,tv){
  const map=new Map(await Promise.all(pages.map(async p=>[await p.evaluate(()=>window.qaState.me.id),p])));
  let purchase=false,auction=false,dealt=false;
  for(let step=0;step<90&&(!purchase||!auction||!dealt);step++){
    const match=room.match,g=match.publicData,p=map.get(g.turnId),revision=g.revision;
    if(g.phase==='roll'){
      if(g.players.find(player=>player.id===g.turnId).jailed)await p.getByRole('button',{name:'Intentar sacar dobles'}).click();
      await p.locator('[data-iu=throw-dice]').click();
    }
    else if(g.phase==='end'&&!dealt){
      const [to,recipient]=[...map].find(([id])=>id!==g.turnId);
      await request(p,'offer',{to,give:{cash:13},want:{cash:5}},room);
      const offerDialog=tv.getByRole('dialog',{name:'Propuesta de trato'});
      await offerDialog.locator('.iu-tv-exchange').getByText('13 ¤',{exact:true}).waitFor();
      await offerDialog.locator('img').evaluate(img=>img.decode());
      await screenshot(tv,'propuesta-tv');
      await tv.locator('.iu-transfer-dialog.is-pending[open]').waitFor();
      assert(await offerDialog.locator('.iu-tv-exchange').getByText('13 ¤',{exact:true}).isVisible());
      const [offer]=room.match.privateData[to].offers;
      await request(recipient,'accept',{offerId:offer.id},room);
      await tv.getByRole('dialog',{name:'Trato cerrado'}).locator('.iu-transfer-row').first().waitFor();
      await screenshot(tv,'partida-trato-tv');dealt=true;
    }
    else if(g.phase==='end')await p.locator('[data-iu=end-turn]').click();
    else if(g.phase==='purchase'&&!purchase){
      try{await p.locator('[data-iu=buy]').click();}
      catch(error){
        const text=await p.locator('.iu-turn').textContent({timeout:1500}).catch(()=>null);
        throw new Error('No apareció Comprar. Instante y fase de la mesa '+JSON.stringify({text,now:Date.now(),motion:room.match.motion,phase:g.phase,browserErrors:report.errors}),{cause:error});
      }
      purchase=true;
    }else if(g.phase==='purchase')await p.locator('[data-iu=decline]').click();
    else if(g.phase==='auction'){
      await screenshot(p,'partida-subasta');
      const bidder=map.get(g.auction.turnId);
      await bidder.locator('[data-bid]').fill('41');await bidder.locator('form[data-iu-form=bid] button[type=submit]').click();
      await until(()=>room.match.publicData.auction?.bid===41,'No se registró la puja.');
      while(room.match.publicData.auction){
        const turn=room.match.publicData.auction.turnId;
        await map.get(turn).locator('[data-iu=pass]').click();
        await until(()=>room.match.publicData.auction?.turnId!==turn,'No avanzó el turno de puja.');
      }
      await until(()=>!room.match.publicData.auction,'La subasta no se resolvió.');
      for(const screen of [tv,...map.values()]){
        const sold=screen.getByRole('dialog',{name:'Subasta adjudicada'});
        await sold.waitFor();
      }
      auction=true;
    }else throw new Error('Fase inesperada durante la prueba de compra: '+g.phase);
    await until(()=>room.match.publicData.revision>revision,'La revisión no avanzó.');
  }
  assert(purchase&&auction&&dealt);
  // El tramo largo usa el mismo WebSocket del móvil. Todas las mutaciones pasan por el transporte real.
  let moves=0;
  while(room.phase==='playing'&&moves<5000){
    const match=room.match,g=match.publicData;
    if(g.phase==='finished'&&match.motionResult){
      await until(()=>room.phase==='results','La TV debe cerrar la partida al terminar el último pago.');
      break;
    }
    // El tramo automático verifica las reglas por socket. Las tiradas manuales anteriores usan tiempos reales.
    if(match.motion)match.motion.until=0;
    const ids=new Set([g.debt?.debtor,g.auction?.turnId,g.turnId]);
    let choice;
    for(const id of ids){
      if(!map.has(id))continue;
      const cmd=decide(g,match.privateData[id],id,{managed:false,proposed:true});
      if(cmd){choice={id,cmd};break;}
    }
    assert(choice,'La partida debe tener una decisión legal en '+g.phase+' (turno '+g.turn+')');
    const {id,cmd}=choice;
    const result=await map.get(id).evaluate(({cmd,roundId,revision,seq})=>new Promise(resolve=>{
      const socket=window.qaSocket,requestId='qa-'+seq;
      const listener=e=>{
        const m=JSON.parse(e.data);if(m.requestId!==requestId)return;
        socket.removeEventListener('message',listener);resolve(m);
      };
      socket.addEventListener('message',listener);
      socket.send(JSON.stringify({type:cmd.type,requestId,payload:{...cmd.input,roundId,revision}}));
    }),{cmd,roundId:room.roundId,revision:g.revision,seq:++moves});
    assert.equal(result.type,'ack',JSON.stringify(result));
    await delay(35);
  }
  assert.equal(room.phase,'results');assert.equal(room.result.winners.length,1);
  return moves;
}
try{
  for(const humans of [2,1,4,8]){
    const room=humans===2?[...fixture.hub.rooms.values()][0]:fixture.hub.makeNumberedRoom();
    const tv=await pageFor(room.id,'tv');
    // La prueba recorre el mismo selector de efectos disponible en la TV.
    if(humans!==2)await tv.locator('#effects').uncheck();
    const pages=[];
    for(let i=0;i<humans;i++)pages.push(await pageFor(room.id,'player','Mesa '+humans+' · '+(i+1),i));
    if(humans===1){
      assert.equal(await tv.locator('[data-action=start]').isDisabled(),true);
      assert.equal(await tv.locator('.bot-label').count(),0);
    }
    if(humans===1||humans===4)await tv.locator('[data-plus]').click();
    await tv.locator('[data-action=start]').click();
    await tv.locator('#modal-confirm').click();
    await Promise.all(pages.map(p=>p.locator('.iu-mobile').waitFor()));
    assert.equal(room.match.publicData.players.length,humans+(humans===1||humans===4?1:0));
    const scenario={humans,bots:room.botStats.size};report.scenarios.push(scenario);
    if(humans===2){
      const activeName=room.match.publicData.players.find(p=>p.id===room.match.publicData.turnId).name;
      const active=pages[Number(activeName.split(' · ').at(-1))-1];
      await active.getByRole('dialog',{name:'Dados'}).waitFor();
      await screenshot(active,'aviso-turno-movil');
    }
    const reload=pages[0],identity=await reload.evaluate(()=>window.qaState.me.id);
    await reload.reload();await reload.locator('.iu-mobile').waitFor();
    assert.equal(await reload.evaluate(()=>window.qaState.me.id),identity);
    for(const page of pages){
      const assets=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name));
      assert(!assets.some(url=>url.includes('/vendor/three')||/\.glb(?:\.gz)?$/.test(url)));
    }
    if(humans===2){
      await screenshot(pages[1],'partida-movil-320');
      scenario.graphics=await measure(tv);assert(scenario.graphics.drawCalls>0);
      await screenshot(tv,'partida-tv-1080');
      await tv.setViewportSize({width:3840,height:2160});await screenshot(tv,'partida-tv-4k');
      await tv.setViewportSize({width:1280,height:720});
      await tv.locator('[data-flat]').click();
      await assertBoardGeometry(tv.locator('.iu-tv-map .iu-map-surface'));
      for(const [width,height] of [[320,480],[390,844],[768,1024]]){
        await tv.setViewportSize({width,height});
        await tv.waitForFunction(width=>Math.abs(document.querySelector('.iu-tv-map').getBoundingClientRect().width-width)<1,width);
        const bounds=await tv.locator('.iu-tv-map').boundingBox();
        assert.ok(Math.abs(bounds.x)<1&&Math.abs(bounds.height-width)<1);
      }
      await tv.setViewportSize({width:1280,height:720});
      await tv.locator('[data-flat]').click();
      await tv.locator('.iu-tv-stage.has-scene canvas').waitFor();
      await tv.evaluate(()=>document.querySelector('#game-view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await tv.waitForFunction(()=>!document.querySelector('#game-view canvas')||!document.querySelector('#game-view canvas').checkVisibility(),{},{timeout:10000});
      await screenshot(tv,'partida-tv-ligera');
      scenario.actionsToFinish=await playThrough(room,pages,tv);
      await tv.locator('.results-heading').waitFor();await screenshot(tv,'partida-resultados');
      await tv.locator('[data-action=restart]').click();
      await until(()=>room.phase==='playing','No empezó la revancha');
    }else{
      const files=await tv.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name));
      assert(!files.some(url=>url.includes('/vendor/three')||/\.glb(?:\.gz)?$/.test(url)));
    }
    for(const page of [...pages,tv])await page.context().close();
    console.log('Verificada mesa',humans,scenario);
  }
  assert.deepEqual(report.errors,[]);
}finally{
  await writeFile(output+'/partidas.json',JSON.stringify(report,null,2)+'\n');
  await browser.close();await fixture.close();
}

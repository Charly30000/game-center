// Comparación de interfaz de juegos reales; nunca conecta a la instancia del usuario.
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import http from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {WebSocket,WebSocketServer} from 'ws';
import {serveFile} from '../../server/static.mjs';
const require=createRequire('/qa/package.json'),{chromium}=require('playwright');
const children=[],errors=[],report=[];
for(const[id,port]of [['bingo',39001],['domino',39002]])children.push(spawn(process.execPath,[`games/${id}/server.mjs`],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']}));
const server=http.createServer((request,response)=>{
  const path=new URL(request.url,'http://qa').pathname,game=path.match(/^\/games\/(bingo|domino)\/(.*)$/);
  if(game)return serveFile(response,`games/${game[1]}/public`,game[2]||'index.html');
  if(path.startsWith('/shared/'))return serveFile(response,'public/shared',path.slice(8));
  if(path.startsWith('/fonts/fredoka/'))return serveFile(response,'/node_modules/@fontsource/fredoka/files',path.slice(15));
  if(path.startsWith('/fonts/space-mono/'))return serveFile(response,'/node_modules/@fontsource/space-mono/files',path.slice(18));
  if(path.startsWith('/vendor/three/addons/'))return serveFile(response,'/node_modules/three/examples/jsm',path.slice(21));
  if(path.startsWith('/vendor/three/'))return serveFile(response,'/node_modules/three/build',path.slice(14));
  return serveFile(response,'public',path==='/'?'index.html':path.slice(1));
});
const proxy=new WebSocketServer({noServer:true});
server.on('upgrade',(request,socket,head)=>proxy.handleUpgrade(request,socket,head,client=>{
  const port=request.url==='/ws/bingo'?39001:39002,upstream=new WebSocket(`ws://127.0.0.1:${port}/socket`),queue=[];
  client.on('message',data=>upstream.readyState===WebSocket.OPEN?upstream.send(data,{binary:false}):queue.push(data));upstream.on('open',()=>queue.forEach(data=>upstream.send(data,{binary:false})));
  upstream.on('message',data=>{if(client.readyState===WebSocket.OPEN)client.send(data,{binary:false});});upstream.on('error',()=>client.close());upstream.on('close',()=>client.close());client.on('close',()=>upstream.close());client.on('error',()=>{});
}));
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function health(port){for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${port}/health`)).ok)return;}catch{}await delay(30);}throw new Error('No arrancó el servidor de prueba '+port);}
async function geometry(page,id,label){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const result=await page.evaluate(()=>{
    const rects=[...document.querySelectorAll('[data-avatar]')].map(node=>node.getBoundingClientRect());
    return {square:rects.length===20&&rects.every(r=>Math.abs(r.width-r.height)<1),gap:rects[1].left-rects[0].right,rowGap:rects[5].top-rects[0].bottom,
      inside:rects.every(r=>r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=(visualViewport?.height||innerHeight)+1),sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,w:innerWidth,h:innerHeight};
  });
  assert.ok(result.square&&result.inside&&result.gap>=0&&result.gap<=8.1&&result.rowGap>=0&&result.rowGap<=8.1&&result.sw<=result.w&&result.sh<=result.h,JSON.stringify({id,label,...result}));
  report.push({id,label,...result});await page.screenshot({path:`/artifacts/parity/${id}-${label}.png`});
  await brandVisible(page);
}
async function brandVisible(page){
  assert.ok(await page.locator('a.brand[href="/"]').evaluate(node=>{
    const r=node.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return r.width>90&&r.height>=24&&r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&node.contains(hit);
  }),'La marca completa permanece visible y se puede pulsar');
}
try{
  await mkdir('/artifacts/parity',{recursive:true});await Promise.all([health(39001),health(39002)]);
  const centerContext=await browser.newContext({serviceWorkers:'block'}),center=await centerContext.newPage();
  center.on('pageerror',error=>errors.push(`centro: ${error.message}`));
  await center.route('**/api/games',route=>route.fulfill({json:[{id:'bingo',number:1,title:'Bingo en familia',players:'1–40 jugadores',cover:'/games/bingo/assets/presenter-cover.webp'},{id:'domino',number:2,title:'Dominó',players:'1–8 jugadores',cover:'/games/domino/assets/illustrations/cover.webp'}]}));
  await center.goto(`http://127.0.0.1:${server.address().port}/`);await center.locator('.game-card').first().waitFor();
  for(const [width,height]of [[320,568],[390,844],[568,320],[1280,720]]){
    await center.setViewportSize({width,height});await center.evaluate(()=>scrollTo(0,document.body.scrollHeight));
    await brandVisible(center);await center.screenshot({path:`/artifacts/parity/center-brand-${width}x${height}.png`});
  }
  await centerContext.close();
  for(const id of ['bingo','domino']){
    const tvContext=await browser.newContext({viewport:{width:1280,height:720}}),tv=await tvContext.newPage();
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await context.addInitScript(()=>{
      let fullscreen=false;window.__orientation=[];
      Object.defineProperty(screen.orientation,'lock',{value:async value=>window.__orientation.push(value),configurable:true});
      Object.defineProperty(screen.orientation,'unlock',{value:()=>window.__orientation.push('unlock'),configurable:true});
      Object.defineProperty(document,'fullscreenElement',{get:()=>fullscreen?document.documentElement:null,configurable:true});
      window.__leaveFullscreen=()=>{fullscreen=false;document.dispatchEvent(new Event('fullscreenchange'));};
      Element.prototype.requestFullscreen=async()=>{fullscreen=true;window.__orientation.push('fullscreen');document.dispatchEvent(new Event('fullscreenchange'));};
      const viewport=new EventTarget();Object.defineProperty(viewport,'height',{get:()=>window.__keyboardHeight||innerHeight});Object.defineProperty(window,'visualViewport',{value:viewport});
    });
    const phone=await context.newPage();for(const page of [tv,phone]){page.on('pageerror',error=>errors.push(`${id}: ${error.message}`));page.on('dialog',async dialog=>{errors.push(`${id}: confirmación nativa`);await dialog.dismiss();});}
    let url=`http://127.0.0.1:${server.address().port}/games/${id}/`;await tv.goto(url);
    if(id==='domino'){await tv.locator('#room-form button').click();await tv.locator('[data-role="tv"]').waitFor();url=tv.url();}
    await tv.locator('[data-role="tv"]').click();await phone.goto(url);await phone.locator('[data-role="player"]').click();await phone.locator('#player-name').fill('Jugador paridad');
    await phone.locator('#player-name').evaluate(node=>window.__profileInput=node);
    for(const [w,h]of [[390,844],[320,568],[667,375],[568,320]]){await phone.setViewportSize({width:w,height:h});await geometry(phone,id,`${w}x${h}`);}
    await phone.setViewportSize({width:390,height:844});
    for(const height of [420,700,844]){await phone.evaluate(height=>{window.__keyboardHeight=height;visualViewport.dispatchEvent(new Event('resize'));},height);await geometry(phone,id,`keyboard-${height}`);}
    await phone.locator('[data-avatar="19"]').click();assert.equal(await phone.locator('#player-name').inputValue(),'Jugador paridad');
    assert.equal(await phone.evaluate(()=>document.activeElement===document.querySelector('#player-name')),false);
    await tv.locator('#effects').uncheck();await phone.waitForTimeout(60);assert.equal(await phone.locator('#player-name').evaluate(node=>node===window.__profileInput),true);
    await phone.locator('#profile button[type="submit"],#profile>button:not([type])').click();
    let recoverContext,disconnected;
    if(id==='bingo'){
      recoverContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      disconnected=await recoverContext.newPage();
      await disconnected.goto(url);
      await disconnected.locator('[data-role="player"]').click();
      await disconnected.locator('#player-name').fill('Jugador que vuelve');
      await disconnected.locator('#profile button[type="submit"]').click();
      await disconnected.locator('.ready-content').waitFor();
    }
    await tv.locator('#start,[data-action="start"]').waitFor({state:'visible'});await tv.waitForFunction(()=>!document.querySelector('#start,[data-action="start"]').disabled);
    await tv.locator('#start,[data-action="start"]').click();await tv.getByRole('dialog').waitFor();
    assert.equal(await tv.locator('#modal-title').textContent(),'¿Empezamos?');
    for(let i=0;i<3;i++){await tv.keyboard.press('Tab');assert.equal(await tv.evaluate(()=>Boolean(document.activeElement.closest('[role="dialog"]'))),true);}
    await tv.keyboard.press('Escape');await tv.getByRole('dialog').waitFor({state:'hidden'});
    await tv.locator('#start,[data-action="start"]').click();
    if(disconnected){
      await disconnected.close();
      await tv.getByText('Se repartirán cartones también a quienes están sin conexión.').waitFor();
    }
    await tv.locator('#modal-confirm').click();
    await phone.locator(id==='bingo'?'.traditional-ticket':'.rack canvas').waitFor();
    if(recoverContext){
      const returning=await recoverContext.newPage();
      await returning.goto(url);
      await returning.locator('.traditional-ticket').waitFor();
      assert.equal(await returning.locator('.player-identity strong').textContent(),'Jugador que vuelve');
      assert.equal(await returning.locator('[data-card]').count(),3);
      await recoverContext.close();
    }
    const matchOrientation=id==='domino'?'portrait':'landscape';
    await phone.waitForFunction(mode=>window.__orientation.at(-1)===mode,matchOrientation);
    await phone.reload();await phone.locator(id==='bingo'?'.traditional-ticket':'.rack canvas').waitFor();await phone.waitForFunction(mode=>window.__orientation.at(-1)===mode,matchOrientation);
    for(const page of [tv,phone]){
      if(page===phone)await page.evaluate(()=>window.__leaveFullscreen());
      for(const [width,height]of [[320,568],[568,320],[390,844],[1280,720]]){
        await page.setViewportSize({width,height});await brandVisible(page);
      }
      await page.locator('a.brand').click();await page.getByRole('dialog').waitFor();
      assert.equal(await page.locator('#modal-title').textContent(),'¿Salir al GameCenter?');
      await page.locator('#modal-cancel').click();assert.equal(page.url(),url);
    }
    await phone.setViewportSize({width:390,height:844});await tv.setViewportSize({width:1280,height:720});
    const visitor=await tvContext.newPage();await visitor.goto(url);await visitor.locator('[data-role="tv"]').click();
    await visitor.locator('#cancel,[data-game="cancel"]').waitFor();await visitor.locator('a.brand').click();
    await visitor.locator('#modal-confirm').click();await visitor.waitForURL(`http://127.0.0.1:${server.address().port}/`);await visitor.close();
    assert.equal(await tv.locator('#cancel,[data-game="cancel"]').isVisible(),true,'Salir no cancela la partida de los demás');
    assert.equal(await tv.locator('.presenter-stage canvas,.table-surface canvas').count(),0,'La TV sin efectos conserva la vista estática');
    await tv.locator('#cancel,[data-game="cancel"]').click();await tv.getByRole('dialog').waitFor();await tv.locator('#modal-confirm').click();
    await phone.locator('[data-role="player"]').waitFor();await tv.locator('#start,[data-action="start"]').waitFor();
    if(id==='domino'){assert.equal(await phone.locator('#app.mobile-game,#app.tv-game').count(),0);assert.equal(await tv.locator('#app.mobile-game,#app.tv-game').count(),0);}
    await phone.locator('a.brand').click();await phone.waitForURL(`http://127.0.0.1:${server.address().port}/`);
    await tvContext.close();await context.close();
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,profileChecks:report.length,errors}));
}finally{
  await writeFile('/artifacts/parity/report.json',JSON.stringify({profiles:report,errors},null,2));await browser.close();for(const socket of proxy.clients)socket.close();server.closeAllConnections();server.close();for(const child of children)child.kill('SIGTERM');
}

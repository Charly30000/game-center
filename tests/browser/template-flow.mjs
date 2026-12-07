// Genera dos juegos en /tmp y prueba el mismo flujo; no registra juegos reales.
import {createRequire} from 'node:module';
import {cp,mkdtemp,mkdir,writeFile,readFile,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import http from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {WebSocket,WebSocketServer} from 'ws';
import {generateGame} from '../../scripts/game-scaffold.mjs';
import {serveFile} from '../../server/static.mjs';
const require=createRequire('/qa/package.json'),{chromium}=require('playwright');
const root=await mkdtemp(join(tmpdir(),'gamecenter-flow-')),games=new Map(),errors=[],report=[];
await mkdir(join(root,'games'));await mkdir(join(root,'server'));await writeFile(join(root,'server/games.json'),'[]');await symlink('/node_modules',join(root,'node_modules'),'dir');
await cp('server/inactivity.mjs',join(root,'server/inactivity.mjs'));
await cp('server/host-device.mjs',join(root,'server/host-device.mjs'));
for(const rooms of [false,true]){
  const id=rooms?'with-rooms':'without-rooms',generated=await generateGame({root,id,name:rooms?'Juego con salas':'Juego compartido',rooms,avatars:'own',minPlayers:1,maxPlayers:40,orientation:'landscape'});
  // También se comprueba el perfil de veinte personajes, sin copiar arte de otro juego.
  if(rooms){generated.config.avatars=Array.from({length:20},(_,i)=>generated.config.avatars[i%8]);await writeFile(join(generated.directory,'public/game-config.js'),'export const config='+JSON.stringify(generated.config)+';');}
  const {createGameServer}=await import(pathToFileURL(join(generated.directory,'transport/server.mjs'))),backend=createGameServer(generated.config);
  backend.listen(0,'127.0.0.1');await once(backend,'listening');games.set(id,{...generated,backend});
}
const server=http.createServer((request,response)=>{
  const path=new URL(request.url,'http://qa').pathname,match=path.match(/^\/games\/([^/]+)\/(.*)$/),game=match&&games.get(match[1]);
  if(path==='/api/connection'){response.writeHead(200,{'Content-Type':'application/json'});return response.end(JSON.stringify({publicUrl:'http://192.168.1.50:3000'}));}
  if(game)return serveFile(response,join(game.directory,'public'),match[2]||'index.html');
  if(path.startsWith('/shared/'))return serveFile(response,'public/shared',path.slice(8));
  if(path.startsWith('/fonts/fredoka/'))return serveFile(response,'/node_modules/@fontsource/fredoka/files',path.slice(15));
  if(path.startsWith('/fonts/space-mono/'))return serveFile(response,'/node_modules/@fontsource/space-mono/files',path.slice(18));
  response.writeHead(404).end();
});
const proxy=new WebSocketServer({noServer:true});
server.on('upgrade',(request,socket,head)=>{
  const game=games.get(request.url.slice(4));if(!game)return socket.destroy();
  proxy.handleUpgrade(request,socket,head,client=>{
    const upstream=new WebSocket(`ws://127.0.0.1:${game.backend.address().port}/socket`),queue=[];
    client.on('message',data=>upstream.readyState===WebSocket.OPEN?upstream.send(data,{binary:false}):queue.push(data));
    upstream.on('open',()=>queue.forEach(data=>upstream.send(data,{binary:false})));
    upstream.on('message',data=>{if(client.readyState===WebSocket.OPEN)client.send(data,{binary:false});});
    upstream.on('error',()=>client.close());upstream.on('close',()=>client.close());client.on('close',()=>upstream.close());client.on('error',()=>{});
  });
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({args:['--no-sandbox']});
async function context(viewport={width:390,height:844},touch=false){
  const context=await browser.newContext({viewport,isMobile:touch,hasTouch:touch});
  await context.addInitScript(()=>{
    let fullscreen=false;window.__orientation=[];
    Object.defineProperty(screen.orientation,'lock',{value:async value=>window.__orientation.push(value),configurable:true});
    Object.defineProperty(screen.orientation,'unlock',{value:()=>window.__orientation.push('unlock'),configurable:true});
    Object.defineProperty(document,'fullscreenElement',{get:()=>fullscreen?document.documentElement:null,configurable:true});
    Element.prototype.requestFullscreen=async()=>{fullscreen=true;document.dispatchEvent(new Event('fullscreenchange'));};
    window.__exitFullscreen=()=>{fullscreen=false;document.dispatchEvent(new Event('fullscreenchange'));};
    const viewport=new EventTarget();Object.defineProperty(viewport,'height',{get:()=>window.__keyboardHeight||innerHeight});Object.defineProperty(window,'visualViewport',{value:viewport});
  });
  context.on('page',page=>{page.on('pageerror',error=>errors.push(error.message));page.on('dialog',async dialog=>{errors.push('Confirmación nativa');await dialog.dismiss();});});
  return context;
}
async function metrics(page,id,label){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const result=await page.evaluate(()=>{
    const visibleHeight=visualViewport.height,buttons=[...document.querySelectorAll('button,input,a.brand')].filter(node=>node.getClientRects().length).flatMap(node=>{
      let rect=node.getBoundingClientRect().toJSON();const scroll=node.closest('.scroll');
      if(scroll){const clip=scroll.getBoundingClientRect();if(rect.bottom<=clip.top||rect.top>=clip.bottom||rect.right<=clip.left||rect.left>=clip.right)return [];rect={...rect,left:Math.max(rect.left,clip.left),right:Math.min(rect.right,clip.right),top:Math.max(rect.top,clip.top),bottom:Math.min(rect.bottom,clip.bottom)};}
      return [{label:node.textContent,rect}];
    });
    const avatars=[...document.querySelectorAll('[data-avatar]')].map(node=>node.getBoundingClientRect());
    return {width:innerWidth,height:visibleHeight,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,avatars:avatars.every(r=>Math.abs(r.width-r.height)<1&&r.top>=0&&r.bottom<=visibleHeight),outside:buttons.filter(({rect:r})=>r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>visibleHeight+.5).map(x=>x.label)};
  });
  assert.ok(result.sw<=result.width&&result.sh<=innerHeightFor(result,page)&&!result.outside.length&&result.avatars,JSON.stringify({id,label,...result}));
  report.push({id,label,...result});await page.screenshot({path:`/artifacts/template-flow/${id}-${label}.png`});
}
const innerHeightFor=(result,page)=>page.viewportSize().height;
const sizes=[[1920,1080],[1280,720],[390,844],[320,568],[667,375],[568,320]];
async function captureSizes(page,id,label){for(const [width,height]of sizes){await page.setViewportSize({width,height});await metrics(page,id,`${label}-${width}x${height}`);}}
try{
  await mkdir('/artifacts/template-flow',{recursive:true});
  for(const [id,game]of games){
    const tvContext=await context({width:1280,height:720}),tv=await tvContext.newPage(),tv2=await tvContext.newPage(),phoneContext=await context(undefined,true),phone=await phoneContext.newPage();
    let url=`http://127.0.0.1:${server.address().port}/games/${id}/`;
    await tv.goto(url);
    if(game.config.rooms){
      await tv.locator('[data-room]').waitFor();assert.equal(await tv.locator('.room-entry strong').first().textContent(),'Sala 1');
      await captureSizes(tv,id,'rooms');await tv.locator('[data-action="create-room"]').click();await tv.locator('[data-role="tv"]').waitFor();url=tv.url();assert.equal(game.backend.hub.rooms.size,2);
    }else await tv.locator('[data-role="tv"]').waitFor();
    await captureSizes(tv,id,'roles');assert.equal(await tv.locator('#fullscreen').isVisible(),false);
    await tv.locator('[data-role="tv"]').click();await captureSizes(tv,id,'empty-lobby');assert.equal(await tv.locator('[data-action="start"]').isDisabled(),true);
    assert.equal(await tv.locator('#rounds,[data-action="finish"],[data-action="reset"]').count(),0);
    await tv2.goto(url);await tv2.locator('[data-role="tv"]').click();
    await phone.goto(url);await phone.locator('[data-role="player"]').click();await phone.locator('#player-name').fill('Persona principal');
    const roomId=game.config.rooms?new URL(url).searchParams.get('room'):'main',hub=game.backend.hub,room=hub.rooms.get(roomId),person=[...room.players.values()][0];
    assert.equal(await phone.locator('[data-avatar][aria-pressed="true"]').getAttribute('data-avatar'),String(person.avatar));
    await phone.locator('#player-name').evaluate(node=>window.__profileInput=node);await captureSizes(phone,id,'profile');
    await phone.setViewportSize({width:390,height:844});
    for(const height of [420,700,844]){await phone.evaluate(height=>{window.__keyboardHeight=height;visualViewport.dispatchEvent(new Event('resize'));},height);await metrics(phone,id,`keyboard-${height}`);}
    await phone.evaluate(()=>{delete window.__keyboardHeight;visualViewport.dispatchEvent(new Event('resize'));});
    await tv2.locator('#effects').uncheck();await tv.waitForFunction(()=>!document.querySelector('#effects').checked);assert.equal(await phone.locator('#player-name').evaluate(node=>node===window.__profileInput),true);
    await phone.locator('[data-avatar]').last().click();assert.equal(await phone.evaluate(()=>document.activeElement===document.querySelector('#player-name')),false);
    assert.equal(await phone.locator('#player-name').inputValue(),'Persona principal');await phone.locator('#profile button[type="submit"]').click();await phone.getByRole('heading',{name:'¡Todo listo!'}).waitFor();
    await captureSizes(phone,id,'waiting');
    hub.connect('fixture-player',{role:'player',roomId});const other=hub.clients.get('fixture-player').playerId;hub.action('fixture-player','profile',{name:'Persona secundaria',avatar:0});
    for(let i=2;i<40;i++){hub.connect('fixture-'+i,{role:'player',roomId});hub.action('fixture-'+i,'profile',{name:'Participante '+i,avatar:i%game.config.avatars.length});}
    await captureSizes(tv,id,'lobby');await tv.setViewportSize({width:1280,height:720});
    await tv.mouse.move(1,1);await tv.waitForFunction(()=>document.querySelector('[data-auto-scroll="lobby"]').scrollTop>1,{},{timeout:6000});
    await tv.locator('[data-auto-scroll="lobby"]').click({position:{x:15,y:15}});const paused=await tv.locator('[data-auto-scroll="lobby"]').evaluate(node=>node.scrollTop);await tv.waitForTimeout(160);assert.ok(Math.abs(await tv.locator('[data-auto-scroll="lobby"]').evaluate(node=>node.scrollTop)-paused)<2,'La lista se pausa al interactuar');
    await tv.locator('[data-action="start"]').click();await tv.getByRole('dialog').waitFor();assert.equal(await tv.locator('#modal-title').textContent(),'¿Empezamos?');await metrics(tv,id,'start-modal');
    await tv.keyboard.press('Escape');await tv.getByRole('dialog').waitFor({state:'hidden'});assert.equal(room.phase,'lobby');
    await tv.locator('[data-action="start"]').click();await tv.locator('#modal-confirm').click();await phone.locator('#game-view').waitFor();await tv2.locator('#game-view').waitFor();
    await phone.waitForFunction(()=>window.__orientation.at(-1)==='landscape');await captureSizes(phone,id,'player-game');await captureSizes(tv,id,'tv-game');
    await phone.evaluate(()=>window.__exitFullscreen());await phone.locator('#fullscreen').waitFor();await metrics(phone,id,'fullscreen-restore');await phone.locator('#fullscreen').click();assert.equal(await phone.locator('#fullscreen').isVisible(),false);
    assert.deepEqual(await tv.evaluate(()=>window.__orientation),[],'TV no solicita orientación ni pantalla completa');
    assert.equal(await tv.locator('#fullscreen').isVisible(),false);await tv.locator('[data-action="recover-help"]').click();
    const recoveryURL=new URL(await tv.locator('.dialog-body a').getAttribute('href'));assert.equal(recoveryURL.origin,'http://192.168.1.50:3000');assert.equal(recoveryURL.pathname,`/games/${id}/`);if(game.config.rooms)assert.equal(recoveryURL.searchParams.get('room'),roomId);
    await tv.locator('#modal-confirm').click();assert.equal(room.phase,'playing');
    for(const page of [tv,phone]){await page.locator('a.brand').click();await page.getByRole('dialog').waitFor();assert.equal(await page.locator('#modal-title').textContent(),'¿Salir al GameCenter?');await page.locator('#modal-cancel').click();}
    await tv.locator('[data-action="cancel"]').click();await tv.locator('#modal-cancel').click();assert.equal(room.phase,'playing');
    const recoveredContext=await context(undefined,true),recovered=await recoveredContext.newPage();await recovered.goto(url);await recovered.locator('[data-role="player"]').click();await recovered.locator('[data-claim]').first().waitFor();await captureSizes(recovered,id,'recovery');await recovered.locator(`[data-claim="${person.id}"]`).click();await recovered.getByRole('dialog').waitFor();await recovered.locator('#modal-confirm').click();
    await recovered.locator('#game-view').waitFor();await phone.getByRole('heading',{name:'Tu jugador está en otro dispositivo'}).waitFor();
    await recovered.reload();await recovered.locator('#game-view').waitFor();await recovered.waitForFunction(()=>window.__orientation.at(-1)==='landscape');
    for(const client of proxy.clients)client.close(1012,'Reconexión de prueba');await recovered.locator('#network-block').waitFor();await recovered.locator('#network-block').waitFor({state:'hidden'});assert.equal(hub.rooms.get(roomId).players.size,40);
    hub.complete(roomId,{winners:[person.id],scores:{[person.id]:7}},room.roundId);await recovered.getByRole('heading',{name:'¡Ganaste!'}).waitFor();await captureSizes(recovered,id,'player-results');await captureSizes(tv,id,'tv-results');
    await tv.locator('[data-action="restart"]').evaluate(node=>window.__restart=node);hub.emit();hub.emit();assert.equal(await tv.locator('[data-action="restart"]').evaluate(node=>node===window.__restart),true);
    await tv.locator('[data-action="restart"]').click();await recovered.locator('#game-view').waitFor();assert.equal(room.players.get(person.id).score,7);assert.equal(room.players.get(person.id).wins,1);
    hub.complete(roomId,{winners:[person.id,other]},room.roundId);await recovered.getByRole('heading',{name:'¡Empate!'}).waitFor();await metrics(recovered,id,'tie-results');await metrics(tv,id,'tie-results-tv');
    await tv.locator('[data-action="restart"]').click();await recovered.locator('#game-view').waitFor();await tv.locator('[data-action="cancel"]').click();await tv.locator('#modal-confirm').click();
    await recovered.locator('[data-role="player"]').waitFor();await tv.locator('[data-action="start"]').waitFor();assert.equal(room.players.size,0);assert.equal(room.result,null);assert.equal(hub.view([...hub.clients.keys()].find(key=>hub.clients.get(key).role==='tv')).phase,'lobby');
    assert.equal(await recovered.evaluate(id=>Object.keys(localStorage).some(key=>key.startsWith(id+'.session.')&&localStorage.getItem(key)),id),false);
    await recovered.locator('[data-role="host"]').click();
    await recovered.locator('#player-name').fill('Persona anfitriona');
    await recovered.locator('#profile button[type="submit"]').click();
    await recovered.getByRole('heading',{name:'¡Todo listo!'}).waitFor();
    await recovered.getByRole('button',{name:'Ver TV',exact:true}).click();
    await recovered.locator('[data-action="start"]').click();
    await recovered.locator('#modal-confirm').click();
    await recovered.getByRole('button',{name:'Ver TV',exact:true}).waitFor();
    const [host]=room.players.values();
    hub.complete(roomId,{winners:[host.id]},room.roundId);
    await recovered.getByRole('button',{name:'Ver jugador',exact:true}).waitFor();
    await recovered.reload();
    await recovered.locator('[data-action="restart"]').waitFor();
    assert.equal(room.players.get(host.id).name,'Persona anfitriona');
    await recovered.getByRole('button',{name:'Ver jugador',exact:true}).click();
    await recovered.getByRole('heading',{name:'¡Ganaste!'}).waitFor();
    await metrics(recovered,id,'host-player-results');
    await tvContext.close();await phoneContext.close();await recoveredContext.close();
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,checks:report.length,errors}));
}finally{
  await writeFile('/artifacts/template-flow/report.json',JSON.stringify({report,errors},null,2));await browser.close();for(const socket of proxy.clients)socket.close();server.closeAllConnections();server.close();for(const {backend}of games.values()){backend.closeAllConnections();backend.close();}await rm(root,{recursive:true,force:true});
}

import {createRequire} from 'node:module';
import http from 'node:http';
import {once} from 'node:events';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {WebSocket,WebSocketServer} from 'ws';
import {createGameServer} from '../transport/server.mjs';
import {serveFile} from '../../../server/static.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
const backend=createGameServer(config),errors=[],frames=[],report=[],output='/artifacts/domino-bots';
backend.listen(0,'127.0.0.1');await once(backend,'listening');
const server=http.createServer((request,response)=>{
  const path=new URL(request.url,'http://qa').pathname;
  if(path.startsWith('/games/domino/'))return serveFile(response,'games/domino/public',path.slice(14)||'index.html');
  if(path.startsWith('/shared/'))return serveFile(response,'public/shared',path.slice(8));
  if(path.startsWith('/vendor/three/addons/'))return serveFile(response,'/node_modules/three/examples/jsm',path.slice(21));
  if(path.startsWith('/vendor/three/'))return serveFile(response,'/node_modules/three/build',path.slice(14));
  response.writeHead(404).end();
});
const proxy=new WebSocketServer({noServer:true});
server.on('upgrade',(request,socket,head)=>proxy.handleUpgrade(request,socket,head,client=>{
  const upstream=new WebSocket(`ws://127.0.0.1:${backend.address().port}/socket`),queue=[];
  client.on('message',data=>upstream.readyState===WebSocket.OPEN?upstream.send(data,{binary:false}):queue.push(data));
  upstream.on('open',()=>queue.forEach(data=>upstream.send(data,{binary:false})));
  upstream.on('message',data=>{if(client.readyState===WebSocket.OPEN)client.send(data,{binary:false});});
  upstream.on('error',()=>client.close());upstream.on('close',()=>client.close());client.on('close',()=>upstream.close());client.on('error',()=>{});
}));
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const room=[...backend.hub.rooms.values()][0],url=`http://127.0.0.1:${server.address().port}/games/domino/?room=${room.id}`;
const pages=[];
async function page(role){
  const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'}),page=await context.newPage();pages.push(page);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('websocket',socket=>socket.on('framesent',frame=>{try{frames.push({page:role,...JSON.parse(frame.payload)});}catch{}}));
  await page.goto(url);await page.locator(`[data-role="${role==='phone'?'player':'tv'}"]`).click();return page;
}
async function value(page,count){await page.waitForFunction(count=>document.querySelector('[data-bot-count]')?.value===String(count),count);await page.waitForFunction(()=>document.querySelector('.setting-stepper')?.getAttribute('aria-busy')==='false');}
try{
  await mkdir(output,{recursive:true});
  const tv=await page('tv'),tv2=await page('tv2'),phone=await page('phone');
  await phone.locator('#player-name').fill('Ana');await phone.locator('#profile button:not([type])').click();
  await phone.getByRole('heading',{name:'¡Todo listo!'}).waitFor();
  await value(tv,0);assert.equal(await tv.getByRole('button',{name:'Reducir bots'}).isDisabled(),true);
  const up=tv.getByRole('button',{name:'Aumentar bots'}),down=tv.getByRole('button',{name:'Reducir bots'});
  for(let count=1;count<=3;count++){await up.click();await value(tv,count);await value(tv2,count);}
  assert.equal(await tv.locator('.roster .player-card').count(),4);
  await down.click();await value(tv,2);await up.focus();await up.press('Enter');await value(tv,3);
  assert.equal(await tv.evaluate(()=>document.activeElement?.dataset.botStep),'1','Conserva el foco por teclado');
  const previous=frames.filter(frame=>frame.page==='tv'&&frame.type==='settings'&&'botCount'in frame.payload).length;
  await up.evaluate(button=>{button.click();button.click();button.click();});await value(tv,4);
  assert.equal(frames.filter(frame=>frame.page==='tv'&&frame.type==='settings'&&'botCount'in frame.payload).length,previous+1);
  for(let count=5;count<=7;count++){await up.click();await value(tv,count);}
  assert.equal(await up.isDisabled(),true);assert.equal(await tv.locator('.roster .player-card').count(),8);
  for(const [width,height]of [[320,568],[390,844],[568,320],[667,375],[1280,720],[1920,1080]]){
    await tv.setViewportSize({width,height});await up.scrollIntoViewIfNeeded();
    await tv.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const geometry=await up.evaluate(button=>{
      const r=button.getBoundingClientRect(),out=document.querySelector('[data-bot-count]').getBoundingClientRect(),down=document.querySelector('[data-bot-step="-1"]').getBoundingClientRect();
      return {width:innerWidth,height:innerHeight,pageWidth:document.documentElement.scrollWidth,pageHeight:document.documentElement.scrollHeight,button:{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom},ordered:r.bottom<=out.top&&out.bottom<=down.top};
    });
    assert.ok(geometry.button.width>=44&&geometry.button.height>=44&&geometry.ordered,JSON.stringify(geometry));
    assert.ok(geometry.button.x>=0&&geometry.button.right<=width+1&&geometry.button.y>=0&&geometry.button.bottom<=height+1,JSON.stringify(geometry));
    assert.ok(geometry.pageWidth<=width+1&&geometry.pageHeight<=height+1,JSON.stringify(geometry));
    const clipped=await tv.locator('.roster .player-card').evaluateAll(cards=>cards.flatMap(card=>{
      const r=card.getBoundingClientRect();
      return [...card.querySelectorAll('.player-name,.player-status')].filter(node=>{const t=node.getBoundingClientRect();return t.top<r.top||t.bottom>r.bottom||t.left<r.left||t.right>r.right;}).map(node=>node.textContent);
    }));
    assert.deepEqual(clipped,[],`${width}×${height}: nombres y estados dentro de las tarjetas`);
    await tv.screenshot({path:`${output}/preparacion-${width}x${height}.png`});report.push(geometry);
    const start=tv.locator('[data-action="start"]');await start.scrollIntoViewIfNeeded();
    assert.ok(await start.evaluate(button=>{const r=button.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),'El inicio sigue accesible en el panel');
  }
  await tv.setViewportSize({width:1280,height:720});await down.click();await value(tv,6);
  backend.hub.connect('pending',{role:'player',roomId:room.id});await tv.waitForFunction(()=>document.querySelector('[data-bot-capacity]').textContent.startsWith('2 personas'));
  assert.equal(await up.isDisabled(),true,'Los perfiles pendientes reservan plaza');
  backend.hub.action('pending','profile',{name:'Beto',avatar:1});
  await tv2.locator('#effects').uncheck();await tv.waitForFunction(()=>document.querySelector('#effects')?.checked===false);
  await tv.locator('[data-action="start"]').click();await tv.getByRole('dialog').waitFor();
  assert.ok((await tv.locator('.dialog-body').innerText()).includes('2 personas y 6 bots'));
  await tv2.getByRole('button',{name:'Reducir bots'}).click();await value(tv2,5);
  await tv.waitForFunction(()=>document.querySelector('.dialog-body')?.textContent.includes('2 personas y 5 bots'));
  await tv2.getByRole('button',{name:'Aumentar bots'}).click();await value(tv2,6);
  await tv.locator('#modal-confirm').click();await tv.locator('.tv-game').waitFor();
  assert.equal(room.game.seats.length,8);assert.equal(room.game.seats.filter(p=>p.bot).length,6);assert.equal(room.game.sets,2);
  assert.ok(room.game.seats.every(p=>p.hand.length===7));
  // Las identidades automáticas no aparecen en la recuperación de jugador.
  const recovery=await browser.newPage();await recovery.goto(url);await recovery.locator('[data-role="player"]').click();
  await recovery.getByRole('heading',{name:'Elige tu jugador'}).waitFor();assert.equal(await recovery.locator('[data-claim]').count(),2);await recovery.close();
  assert.deepEqual(errors,[]);await writeFile(`${output}/report.json`,JSON.stringify({screens:report.length,errors,report},null,2));
  console.log('Bots: preparación sincronizada entre dos TV, teclado, clics repetidos, capacidad, seis tamaños, confirmación e inicio con ocho participantes aprobados.');
}finally{
  await browser.close();for(const socket of proxy.clients)socket.close();
  server.closeAllConnections();server.close();backend.closeAllConnections();backend.close();
}

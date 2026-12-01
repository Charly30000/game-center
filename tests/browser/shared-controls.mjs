import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import http from 'node:http';
import {createRequire} from 'node:module';
import {setTimeout as delay} from 'node:timers/promises';
import {WebSocket,WebSocketServer} from 'ws';
import {serveFile} from '../../server/static.mjs';
import {games} from '../../server/catalog.mjs';

const {chromium,webkit,devices}=createRequire('/qa/package.json')('playwright');
const ports=new Map(games.map(game=>[game.id,39100+game.number]));
const children=[];
const server=http.createServer((request,response)=>{
  const path=new URL(request.url,'http://qa').pathname;
  const match=path.match(/^\/games\/([^/]+)\/(.*)$/);
  if(match&&ports.has(match[1]))return serveFile(response,`games/${match[1]}/public`,match[2]||'index.html');
  if(path==='/api/games'||path==='/api/connection'){
    response.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(path==='/api/games'?games:{}));
    return;
  }
  const font=path.match(/^\/fonts\/(fredoka|space-mono)\/(.*)$/);
  if(font)return serveFile(response,`/node_modules/@fontsource/${font[1]}/files`,font[2]);
  return serveFile(response,'public',path==='/'?'index.html':path.slice(1));
});
const sockets=new WebSocketServer({noServer:true});
server.on('upgrade',(request,socket,head)=>{
  const port=ports.get(request.url.split('/').at(-1));
  if(!port)return socket.destroy();
  sockets.handleUpgrade(request,socket,head,client=>{
    const upstream=new WebSocket(`ws://127.0.0.1:${port}/socket`),queue=[];
    client.on('message',message=>upstream.readyState===WebSocket.OPEN?upstream.send(message,{binary:false}):queue.push(message));
    upstream.on('open',()=>queue.forEach(message=>upstream.send(message,{binary:false})));
    upstream.on('message',message=>{if(client.readyState===WebSocket.OPEN)client.send(message,{binary:false});});
    client.on('close',()=>upstream.close());client.on('error',()=>{});
    upstream.on('close',()=>client.close());upstream.on('error',()=>client.close());
  });
});

async function waitForHealth(port){
  for(let attempt=0;attempt<200;attempt++){
    try{if((await fetch(`http://127.0.0.1:${port}/health`)).ok)return;}catch{}
    await delay(30);
  }
  throw new Error(`El servidor de prueba no arrancó en ${port}`);
}

async function assertIcon(locator,file){
  const icon=await locator.evaluate(async element=>{
    const style=getComputedStyle(element),bounds=element.getBoundingClientRect();
    const mask=style.maskImage||style.webkitMaskImage;
    const url=mask.match(/url\(["']?(.*?)["']?\)/)?.[1];
    if(!url)return {mask,markup:element.outerHTML,page:location.href,styles:[...document.styleSheets].map(sheet=>sheet.href)};
    const response=await fetch(url);
    return {path:new URL(url).pathname,mime:response.headers.get('content-type'),width:bounds.width,height:bounds.height};
  });
  assert.equal(icon.path,'/shared/icons/'+file+'.svg',JSON.stringify(icon));
  assert.equal(icon.mime,'image/svg+xml');
  assert(icon.width>=10&&icon.height>=10,JSON.stringify(icon));
}

async function assertHeaderFits(page){
  const layout=await page.locator('body>header').evaluate(header=>{
    const frame=header.getBoundingClientRect();
    const controls=[...header.querySelectorAll('a,button')].map(node=>({id:node.id||node.className,rect:node.getBoundingClientRect().toJSON()}));
    const outside=controls.filter(({rect})=>rect.width>0&&(rect.left<frame.left||rect.right>frame.right||rect.top<frame.top||rect.bottom>frame.bottom));
    return {path:location.pathname,frame:frame.toJSON(),outside};
  });
  assert.deepEqual(layout.outside,[],JSON.stringify(layout));
}

try{
  for(const [id,port] of ports)children.push(spawn(process.execPath,[`games/${id}/server.mjs`],{env:{...process.env,PORT:String(port)},stdio:['ignore','ignore','inherit']}));
  server.listen(0,'127.0.0.1');await once(server,'listening');
  await Promise.all([...ports.values()].map(waitForHealth));
  const base=`http://127.0.0.1:${server.address().port}`;
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch();
    const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
    const errors=[];
    const page=await context.newPage();
    page.on('pageerror',error=>errors.push(`${page.url()}: ${error.message}`));
    await page.addInitScript(()=>{
      let available=false,active=false;
      window.fullscreenCalls=0;
      Object.defineProperty(document,'fullscreenEnabled',{get:()=>available,configurable:true});
      Object.defineProperty(document,'fullscreenElement',{get:()=>active?document.documentElement:null,configurable:true});
      Object.defineProperty(Element.prototype,'requestFullscreen',{get:()=>available?async ()=>{
        window.fullscreenCalls++;
        if(window.denyFullscreen)throw new Error('Solicitud denegada');
        active=true;document.dispatchEvent(new Event('fullscreenchange'));
      }:undefined,configurable:true});
      window.changeFullscreen=(support,fullscreen)=>{
        available=support;active=fullscreen;document.dispatchEvent(new Event('fullscreenchange'));
      };
    });
    try{
      await page.goto(base+'/');
      await page.locator('.game-card').first().waitFor();
      await assertIcon(page.locator('.play-label .ui-icon').first(),'arrow-up-right');
      await assertIcon(page.locator('#install .ui-icon'),'arrow-up-right');
      await assertHeaderFits(page);
      for(const {id} of games){
        await page.goto(base+`/games/${id}/`);
        if(id!=='bingo')await page.locator('[data-room]').first().click();
        await page.locator('[data-role="player"]').waitFor();
        await assertIcon(page.locator('[data-icon="back"]').first(),'arrow-left');
        await assertIcon(page.locator('a.brand [data-icon="brand"]'),'brand');
        const tvUrl=page.url();
        await page.locator('[data-role="player"]').click();
        await page.locator('#player-name').waitFor();
        const fullscreen=page.locator('#fullscreen,#restore-fullscreen');
        await fullscreen.waitFor({state:'hidden'});
        assert.equal(await page.evaluate(()=>window.fullscreenCalls),0,id);
        const audio=page.locator('body>header button:has([data-icon="sound"])');
        await audio.waitFor();
        await assertIcon(audio.locator('.ui-icon'),await audio.getAttribute('aria-pressed')==='true'?'sound':'sound-off');
        await page.evaluate(()=>window.changeFullscreen(true,false));
        await fullscreen.waitFor();
        for(const [width,height] of [[320,568],[390,844],[568,320]]){
          await page.setViewportSize({width,height});
          await assertHeaderFits(page);
        }
        await fullscreen.click();
        await fullscreen.waitFor({state:'hidden'});
        assert.equal(await page.evaluate(()=>window.fullscreenCalls),1,id);
        await page.evaluate(()=>{window.denyFullscreen=true;window.changeFullscreen(true,false);});
        await fullscreen.click();
        await page.getByText('El navegador no permite activar la pantalla completa. Puedes seguir jugando.').waitFor();
        assert(await fullscreen.isVisible(),id);
        await page.evaluate(()=>localStorage.clear());
        await page.goto(tvUrl);
        await page.locator('[data-role="tv"]').click();
        const quantity=id==='imperio-urbano'?'plus':'step';
        await assertIcon(page.locator(`[data-icon="${quantity}"]`).first(),quantity);
        assert.equal(await fullscreen.isVisible(),false,id);
        if(['bingo','imperio-urbano'].includes(id)){
          const music=page.locator('body>header button:has([data-icon="music"])');
          await music.waitFor();
          await assertIcon(music.locator('.ui-icon'),'music');
          await music.click();
          await assertIcon(music.locator('.ui-icon'),'music-off');
        }
        await page.setViewportSize(devices['iPhone 13'].viewport);
      }
      assert.deepEqual(errors,[]);
      console.log(`${engine.name()}: catálogo y cinco juegos, SVG y pantalla completa a 320×568, 390×844 y 568×320.`);
    }finally{
      await browser.close();
    }
  }
}finally{
  for(const socket of sockets.clients)socket.terminate();
  server.closeAllConnections();server.close();
  for(const child of children)child.kill();
}

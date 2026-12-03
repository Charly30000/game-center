// Ejecutar en la imagen de navegador, con three/ws en /node_modules y el repo en /workspace.
import {createRequire} from 'node:module';
import http from 'node:http';
import {once} from 'node:events';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {WebSocket,WebSocketServer} from 'ws';
import {createGameServer} from '../transport/server.mjs';
import {makeDeck} from '../domain/match.mjs';
import {createBoard,placeOnBoard} from '../domain/board.mjs';
import {serveFile} from '../../../server/static.mjs';
const require=createRequire('/qa/package.json'),{chromium}=require('playwright');
const {PNG}=require('/qa/node_modules/playwright-core/lib/utilsBundle.js');
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
const backend=createGameServer(config);backend.listen(0,'127.0.0.1');await once(backend,'listening');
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
  upstream.on('open',()=>{for(const data of queue)upstream.send(data,{binary:false});});
  upstream.on('message',data=>{if(client.readyState===WebSocket.OPEN)client.send(data,{binary:false});});
  upstream.on('error',()=>client.close());upstream.on('close',()=>client.close());client.on('close',()=>upstream.close());client.on('error',()=>{});
}));
server.listen(0,'127.0.0.1');await once(server,'listening');
const base=`http://127.0.0.1:${server.address().port}/games/domino/`,errors=[],sockets=[];
const browser=await chromium.launch({args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function page(width,height,{reducedMotion='no-preference',webgl=true}={}){
  const context=await browser.newContext({viewport:{width,height},reducedMotion}),p=await context.newPage();p.__requests=[];p.__frames=[];
  p.on('request',request=>p.__requests.push(request.url()));p.on('websocket',socket=>socket.on('framesent',frame=>{try{p.__frames.push(JSON.parse(frame.payload));}catch{}}));
  p.on('pageerror',error=>errors.push(error.message));p.on('dialog',async dialog=>{errors.push('Diálogo nativo inesperado: '+dialog.message());await dialog.dismiss();});
  if(!webgl)await context.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:get.call(this,type,...args);};});
  return p;
}
const report={sizes:[],errors};
async function metrics(p,label){
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const values=await p.evaluate(()=>({w:innerWidth,h:innerHeight,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,scrollable:[...document.querySelectorAll('*')].filter(n=>n.getClientRects().length&&['auto','scroll'].includes(getComputedStyle(n).overflowY)&&n.scrollHeight>n.clientHeight+1).map(n=>n.className),overflow:[...document.querySelectorAll('button,input')].filter(n=>n.getClientRects().length).map(n=>{let r=n.getBoundingClientRect().toJSON();const rail=n.closest('.hand-view,.rules');if(rail){const clip=rail.getBoundingClientRect();r={...r,left:Math.max(r.left,clip.left),right:Math.min(r.right,clip.right),top:Math.max(r.top,clip.top),bottom:Math.min(r.bottom,clip.bottom)};}return {text:n.textContent,r};}).filter(({r})=>r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)}));
  report.sizes.push({label,...values});await p.screenshot({path:`/artifacts/${label}.png`});assert.ok(values.sw<=values.w&&values.sh<=values.h&&!values.overflow.length&&values.scrollable.every(name=>name.split(' ').includes('rules')),JSON.stringify({label,...values}));
  assert.ok(await p.locator('a.brand').evaluate(node=>{const r=node.getBoundingClientRect();return r.width>90&&r.height>=24&&r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;}),label+': marca GameCenter visible');
  const outside=await p.locator('.player-card').evaluateAll(cards=>cards.flatMap(card=>{const r=card.getBoundingClientRect();return [...card.querySelectorAll('.player-name,.player-status,.player-points,.win-counter')].filter(node=>{if(!node.getClientRects().length)return false;const t=node.getBoundingClientRect();return t.left<r.left||t.right>r.right||t.top<r.top||t.bottom>r.bottom;}).map(node=>node.textContent);}));
  assert.deepEqual(outside,[],label+': textos dentro de su tarjeta');
  const directions=await p.locator('.tv-game .play-direction:visible').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect(),heads=[...node.querySelectorAll('.direction-head')];const visible=heads.filter(path=>{const tip=path.getPointAtLength(path.getTotalLength()/2),point=new DOMPoint(tip.x,tip.y).matrixTransform(path.getScreenCTM());return ![...document.querySelectorAll('.table-seat')].some(seat=>{const box=seat.getBoundingClientRect();return point.x>=box.left&&point.x<=box.right&&point.y>=box.top&&point.y<=box.bottom;});}).length;return {ratio:r.width/r.height,heads:heads.length,visible};}));
  assert.ok(directions.every(direction=>direction.ratio<=1.81&&direction.ratio>=.99&&direction.heads===4&&direction.visible>=2),label+': círculo proporcionado y puntas visibles '+JSON.stringify(directions));
}
async function assertHandAlignment(p){
  const host=p.locator('.rack'),bounds=await host.boundingBox(),pixels=PNG.sync.read(await host.screenshot());
  const rects=await p.locator('[data-tile]:not([hidden])').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
  let checked=0;
  for(const rect of rects){
    const left=rect.x-bounds.x,top=rect.y-bounds.y;if(left<1||left+rect.width>bounds.width-1)continue;
    let minX=Infinity,maxX=-1,minY=Infinity,maxY=-1;
    for(let y=Math.ceil(top+6);y<Math.floor(top+rect.height-6);y++)for(let x=Math.ceil(left+4);x<Math.floor(left+rect.width-4);x++){
      const i=(y*pixels.width+x)*4,r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
      if(r>180&&g>180&&b>160&&Math.max(r,g,b)-Math.min(r,g,b)<65){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
    }
    assert.ok(maxX>minX&&maxY>minY,'La ficha 3D debe ser visible dentro de su zona táctil');
    assert.ok(Math.abs((minX+maxX)/2-left-rect.width/2)<3,'Centro horizontal desalineado');
    assert.ok(Math.abs((minY+maxY)/2-top-rect.height/2)<4,'Centro vertical desalineado '+JSON.stringify({viewport:p.viewportSize(),rect,bounds,minX,maxX,minY,maxY}));checked++;
  }
  assert.ok(checked>0,'Debe haber al menos una ficha completa para comparar con WebGL');
  const labels=await p.locator('[data-tile]>span').evaluateAll(nodes=>nodes.filter(n=>{const r=n.parentElement.getBoundingClientRect(),host=n.closest('.rack').getBoundingClientRect();return r.left>=host.left&&r.right<=host.right;}).map(n=>{const r=n.getBoundingClientRect(),tile=n.parentElement.getBoundingClientRect(),host=n.closest('.rack').getBoundingClientRect();return {visible:r.top>=tile.bottom&&r.bottom<=host.bottom,r:r.toJSON(),tile:tile.toJSON(),host:host.toJSON()};}));
  assert.ok(labels.length&&labels.every(label=>label.visible),'Los números tienen una banda visible bajo las fichas '+JSON.stringify({viewport:p.viewportSize(),labels}));
}
async function fakePlayer(roomId,index){
  const socket=new WebSocket(`ws://127.0.0.1:${backend.address().port}/socket`);sockets.push(socket);await once(socket,'open');let serial=0;
  const request=(type,payload)=>new Promise((resolve,reject)=>{const requestId=String(++serial),listener=raw=>{const msg=JSON.parse(raw);if(msg.requestId===requestId){socket.off('message',listener);msg.type==='error'?reject(new Error(msg.message)):resolve(msg.result);}};socket.on('message',listener);socket.send(JSON.stringify({type,requestId,payload}));});
  await request('hello',{role:'player',roomId});await request('profile',{name:index===1?'Nombre de jugador de cuarenta caracteres':'Jugador '+index,avatar:index%20});
}
function completeChain(){
  const deck=makeDeck(2),chain=[];
  function walk(value){
    let index;
    while((index=deck.findIndex(tile=>tile.a===value||tile.b===value))!==-1){
      const tile=deck.splice(index,1)[0],next=tile.a===value?tile.b:tile.a;walk(next);chain.push({...tile,left:value,right:next});
    }
  }
  walk(0);return chain.reverse();
}
function installChain(game,tiles){game.board=createBoard();game.chain=tiles.map(tile=>({...tile,placement:placeOnBoard(game.board,tile,'right')}));}
function installBalancedChain(game,tiles){
  game.board=createBoard();const middle=Math.floor(tiles.length/2);
  tiles[middle].placement=placeOnBoard(game.board,tiles[middle],'right');
  for(let distance=1;distance<=middle;distance++)for(const [index,side]of [[middle-distance,'left'],[middle+distance,'right']])if(tiles[index])tiles[index].placement=placeOnBoard(game.board,tiles[index],side);
  game.chain=tiles;
}
async function assertStaticFits(p){
  const outside=await p.locator('.static-board').evaluate(node=>{
    const host=node.parentElement.getBoundingClientRect(),board=node.getBoundingClientRect();
    return [...node.querySelectorAll('.static-tile')].map(tile=>tile.getBoundingClientRect()).some(r=>r.left<host.left-.5||r.right>host.right+.5||r.top<host.top-.5||r.bottom>host.bottom+.5);
  });
  assert.equal(outside,false,'La mesa completa y todas las fichas permanecen dentro del encuadre');
}
async function watchFlights(p){await p.evaluate(()=>{
  window.flights=new Set();window.flightSamples=[];
  const host=document.querySelector('.table-surface');new MutationObserver(()=>{if(host.dataset.placementAnimation){window.flights.add(host.dataset.placementAnimation);const tile=host.querySelector('.static-tile:last-child');if(tile)window.flightSamples.push([tile.style.left,tile.style.top].join(','));}}).observe(host,{attributes:true,attributeFilter:['data-placement-animation']});
});}
async function startTileDrag(p,id){
  const source=await p.locator(`[data-tile="${id}"]`).boundingBox();
  const board=await p.locator('.table-surface').boundingBox(),rack=await p.locator('.rack').boundingBox(),horizontal=Math.abs(board.x+board.width/2-rack.x-rack.width/2)>Math.abs(board.y+board.height/2-rack.y-rack.height/2);
  await p.mouse.move(source.x+source.width/2,source.y+source.height/2);await p.mouse.down();await p.mouse.move(horizontal?source.x-20:source.x+source.width/2,horizontal?source.y+source.height/2:source.y-20,{steps:3});
  await p.locator('.drag-ghost').waitFor({state:'visible'});
}
try{
  await mkdir('/artifacts',{recursive:true});
  const cover=await page(720,460);await cover.goto(base+'assets/cover.svg');await cover.evaluate(()=>document.fonts.ready);
  assert.ok((await cover.locator('text').allTextContents()).includes('DOMI'));await cover.screenshot({path:'/artifacts/domino-cover.png'});
  const tv=await page(1280,720);await tv.goto(base);await tv.locator('#room-form button').click();
  const room=[...backend.hub.rooms.values()][0],url=base+'?room='+room.id;
  await tv.locator('[data-role="tv"]').waitFor();await tv.locator('[data-action="back"]').click();
  await tv.locator(`[data-room="${room.id}"]`).click();
  await tv.locator('[data-role="tv"]').waitFor({timeout:4000});
  assert.equal(new URL(tv.url()).searchParams.get('room'),room.id);
  await tv.locator('.roles img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));await metrics(tv,'device-choice-art');
  await tv.locator('[data-role="tv"]').click();
  const phone=await page(390,844);await phone.goto(url);await phone.locator('.roles img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));await metrics(phone,'device-choice-mobile-art');
  await phone.locator('[data-role="player"]').click();await phone.locator('#player-name').fill('Ana');
  assert.equal(await phone.locator('[data-avatar][aria-pressed="true"]').getAttribute('data-avatar'),String([...room.players.values()][0].avatar),'El perfil muestra el avatar aleatorio del servidor');
  for(const [w,h]of [[390,844],[320,568],[667,375],[568,320]]){await phone.setViewportSize({width:w,height:h});await metrics(phone,`profile-${w}x${h}`);}
  await phone.locator('#profile button:not([type])').click();await phone.getByRole('heading',{name:'¡Todo listo!'}).waitFor();
  for(let i=1;i<8;i++)await fakePlayer(room.id,i);
  const tv2=await page(1280,720);await tv2.goto(base);await tv2.locator(`[data-room="${room.id}"]`).click();await tv2.locator('[data-role="tv"]').click();
  assert.equal(await tv.locator('#rounds').count(),0);assert.equal(await tv2.locator('#rounds').count(),0);
  assert.equal(await tv.locator('[data-action="reset"]').count(),0);assert.equal(await tv.locator('#effects').isChecked(),true);
  await tv2.locator('#effects').uncheck();await tv.waitForFunction(()=>document.querySelector('#effects')?.checked===false);
  await tv2.locator('#effects').check();await tv.waitForFunction(()=>document.querySelector('#effects')?.checked===true);
  for(const [w,h]of [[1920,1080],[1280,720],[568,320],[320,568]]){await tv.setViewportSize({width:w,height:h});await metrics(tv,`lobby-${w}x${h}`);}
  await tv.setViewportSize({width:1280,height:720});await tv.locator('[data-action="start"]').click();
  await tv.getByRole('dialog').waitFor();await metrics(tv,'start-modal');await tv.locator('#modal-cancel').click();assert.equal(room.phase,'lobby');
  await tv.locator('[data-action="start"]').click();await tv.locator('#modal-confirm').click();
  await phone.locator('.rack canvas').waitFor();await tv.locator('.table-surface canvas').waitFor();await phone.waitForTimeout(1200);
  const decoded=await tv.evaluate(async()=>{
    const context=new AudioContext(),manifest=await(await fetch('./assets/audio/manifest.json')).json(),result=[];
    for(const entry of manifest){const buffer=await context.decodeAudioData(await(await fetch('./assets/audio/'+entry.file)).arrayBuffer());const pcm=buffer.getChannelData(0);result.push({file:entry.file,duration:buffer.duration,audible:pcm.some(value=>Math.abs(value)>.01)});}
    await context.close();return result;
  });
  assert.equal(decoded.length,9);assert.ok(decoded.every(sound=>sound.duration>0&&sound.audible),'Los nueve efectos se decodifican y contienen audio');
  await writeFile('/artifacts/domino-audio-validation.json',JSON.stringify(decoded,null,2));
  await phone.locator('#domino-sound').click();assert.equal(await phone.locator('#domino-sound').getAttribute('aria-pressed'),'false');
  await phone.locator('#domino-sound').click();await phone.waitForFunction(()=>document.querySelector('#domino-sound').getAttribute('aria-pressed')==='true');
  assert.equal(await tv.locator('[data-game="mode"]').count(),0);
  const reducedTV=await page(1280,720,{reducedMotion:'reduce'});await reducedTV.goto(url);await reducedTV.locator('[data-role="tv"]').click();await reducedTV.locator('.table-picture').waitFor();
  assert.ok(!reducedTV.__requests.some(url=>/\/vendor\/three\/|\/models\/.*\.glb/.test(url)),'Movimiento reducido evita el 3D de TV');
  const fallbackTV=await page(1280,720,{webgl:false});await fallbackTV.goto(url);await fallbackTV.locator('[data-role="tv"]').click();
  await fallbackTV.locator('#notice').filter({hasText:'Se muestra la mesa 2D'}).waitFor();await fallbackTV.locator('.table-picture').waitFor();
  assert.equal(room.game.sets,2);assert.equal(await tv.locator('.table-seat').count(),8);
  const game=room.game,ana=game.seats.find(seat=>seat.name==='Ana');
  assert.equal(await tv.locator('.turn-arrow').count(),0);assert.equal(await tv.locator('svg.play-direction').count(),1);
  assert.equal(await tv.locator('svg.play-direction').getAttribute('aria-label'),'Sentido de juego: horario');
  for(const [w,h]of [[1920,1080],[1280,720],[667,375],[568,320],[390,844],[320,568]]){
    await phone.setViewportSize({width:w,height:h});await phone.waitForTimeout(70);await metrics(phone,`hand-${w}x${h}`);
    await tv.setViewportSize({width:w,height:h});await metrics(tv,`tv3d-${w}x${h}`);
  }
  assert.equal(await phone.locator('[data-game="previous"],[data-game="next"],[data-game="order-left"],[data-game="play-right"]').count(),0);
  // El aviso ocupa la pantalla una vez por turno y el estado permanece visible.
  game.turn=(game.seats.indexOf(ana)+1)%game.seats.length;game.revision++;backend.hub.emit();
  await phone.locator('.turn-banner[data-turn="waiting"]').waitFor();await phone.locator('.turn-announcement').waitFor({state:'hidden'});
  assert.equal(await phone.locator('.tile-hit.playable,.tile-hit.selected,.drop-target').count(),0,'Sin turno no se señalan opciones');
  for(const [w,h]of [[667,375],[568,320],[320,568]]){await phone.setViewportSize({width:w,height:h});await metrics(phone,`turn-waiting-${w}x${h}`);}
  await phone.evaluate(()=>{window.turnAnnouncements=0;new MutationObserver(records=>{for(const record of records)if(record.attributeName==='hidden'&&!record.target.hidden)window.turnAnnouncements++;}).observe(document.querySelector('.turn-announcement'),{attributes:true,attributeFilter:['hidden']});});
  game.opening=ana.hand[0].id;game.turn=game.seats.indexOf(ana);game.revision++;backend.hub.emit();await phone.locator('.turn-announcement').waitFor({state:'visible'});
  await metrics(phone,'turn-announcement-320x568');await phone.locator('.turn-announcement').waitFor({state:'hidden'});
  assert.equal(await phone.evaluate(()=>window.turnAnnouncements),1);
  for(const [w,h]of [[667,375],[568,320],[320,568]]){await phone.setViewportSize({width:w,height:h});await metrics(phone,`turn-mine-${w}x${h}`);}
  backend.hub.emit();backend.hub.emit();await phone.waitForTimeout(100);assert.equal(await phone.evaluate(()=>window.turnAnnouncements),1);
  assert.equal(await phone.locator('.turn-banner strong').textContent(),'¡Es tu turno!');
  const savedHand=ana.hand;ana.hand=makeDeck(2);game.revision++;backend.hub.emit();
  await phone.waitForFunction(()=>document.querySelectorAll('[data-tile]').length===56);
  await phone.waitForTimeout(700);
  for(const [w,h]of [[667,375],[320,568],[390,844]]){
    await phone.setViewportSize({width:w,height:h});await phone.locator('.rack').focus();await phone.keyboard.press('Home');
    await phone.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const allInside=await phone.locator('[data-tile]').evaluateAll(nodes=>nodes.length===56&&nodes.every(node=>{const r=node.getBoundingClientRect(),h=node.closest('.rack').getBoundingClientRect();return !node.hidden&&r.left>=h.left&&r.right<=h.right&&r.top>=h.top&&r.bottom<=h.bottom;}));
    assert.ok(allInside,'Las 56 fichas se ven a la vez, sin recorrer la mano');
    await assertHandAlignment(phone);await phone.locator('.rack').focus();await phone.keyboard.press('End');await assertHandAlignment(phone);
    await metrics(phone,`many-hand-${w}x${h}`);
  }
  ana.hand=savedHand;game.revision++;backend.hub.emit();
  await phone.waitForFunction(()=>document.querySelectorAll('[data-tile]').length===7);
  await phone.setViewportSize({width:390,height:844});
  await phone.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const rowFirst=phone.locator('[data-tile]').first(),rowLast=phone.locator('[data-tile]').last();
  const rowSource=await rowFirst.boundingBox(),rowTarget=await rowLast.boundingBox();
  assert.ok(rowTarget.y>rowSource.y,'La mano inicial se distribuye en dos filas');
  await phone.mouse.move(rowSource.x+rowSource.width/2,rowSource.y+rowSource.height/2);await phone.mouse.down();await phone.waitForTimeout(400);
  await phone.mouse.move(rowTarget.x+rowTarget.width/2,rowTarget.y+rowTarget.height/2,{steps:8});await phone.mouse.up();
  const reordered=await rowFirst.boundingBox();assert.ok(Math.abs(reordered.x-rowTarget.x)<1&&Math.abs(reordered.y-rowTarget.y)<1,'Se puede ordenar una ficha entre filas');
  await phone.locator('.rack').focus();await phone.keyboard.press('Home');
  const firstRowY=await phone.evaluate(()=>document.activeElement.getBoundingClientRect().y);await phone.keyboard.press('ArrowDown');
  assert.ok(await phone.evaluate(y=>document.activeElement.getBoundingClientRect().y>y,firstRowY),'El teclado navega a la siguiente fila');
  await tv.setViewportSize({width:1280,height:720});await reducedTV.locator('.table-picture').evaluate(img=>img.decode());await metrics(reducedTV,'tv2d-1280x720');
  // Fixture de robo: una acción real de protocolo sobre un estado determinista.
  game.turn=game.seats.indexOf(ana);installChain(game,[{id:'played',a:5,b:6,left:5,right:6}]);
  ana.hand=[{id:'a',a:0,b:1},{id:'b',a:1,b:2},{id:'c',a:2,b:3}];game.stock=[{id:'new',a:2,b:6}];game.revision++;backend.hub.emit();
  await phone.setViewportSize({width:390,height:844});await phone.locator('[data-stock-index="0"]').waitFor();
  const first=phone.locator('[data-tile="a"]');await first.click();assert.equal(await phone.locator('[data-game="place"]').count(),0);
  const source=await first.boundingBox(),destination=await phone.locator('[data-tile="c"]').boundingBox();
  await phone.mouse.move(source.x+source.width/2,source.y+source.height/2);await phone.mouse.down();await phone.waitForTimeout(400);await phone.mouse.move(destination.x+destination.width/2,destination.y+destination.height/2,{steps:8});await phone.mouse.up();
  assert.ok((await first.boundingBox()).x>(await phone.locator('[data-tile="c"]').boundingBox()).x,'Mantener pulsado permite ordenar');
  await metrics(phone,'stock-picker-one');await phone.locator('[data-stock-index="0"]').click();
  await phone.waitForFunction(()=>document.querySelectorAll('[data-tile]').length===4);assert.equal(ana.hand.length,4);
  assert.equal(await phone.locator('.turn-banner').getAttribute('data-turn'),'mine');assert.equal(await phone.locator('.turn-announcement').isVisible(),false,'Robar conserva el turno sin repetir el anuncio');
  const peerPhone=await page(390,844);await peerPhone.goto(url);await peerPhone.locator('[data-role="player"]').click();await peerPhone.locator('[data-claim]').filter({hasText:'Jugador 2'}).click();await peerPhone.locator('#modal-confirm').click();await peerPhone.locator('.table-surface canvas').waitFor();
  await Promise.all([watchFlights(tv),watchFlights(fallbackTV),watchFlights(peerPhone)]);
  await phone.locator('[data-tile="new"]').click();await phone.locator('[data-side="right"]').waitFor();
  await metrics(phone,'mobile-placement-targets');
  await startTileDrag(phone,'new');await phone.mouse.move(15,40,{steps:8});await phone.mouse.up();assert.equal(game.chain.length,1,'Soltar fuera del tablero no coloca');
  await startTileDrag(phone,'new');game.revision++;backend.hub.emit();await phone.locator('.drag-ghost').waitFor({state:'hidden'});await phone.mouse.up();assert.equal(game.chain.length,1,'Una revisión nueva cancela el gesto');
  const dropTarget=await phone.locator('[data-side="right"]').boundingBox();
  await startTileDrag(phone,'new');await phone.mouse.move(dropTarget.x+dropTarget.width/2+12,dropTarget.y+dropTarget.height/2+8,{steps:12});await phone.mouse.up();
  await phone.waitForFunction(()=>document.querySelectorAll('[data-tile]').length===3);assert.equal(game.chain.at(-1).right,2);
  await tv.waitForFunction(()=>window.flights.size===1);await fallbackTV.waitForFunction(()=>window.flights.size===1);await peerPhone.waitForFunction(()=>window.flights.size===1);
  await phone.waitForTimeout(650);assert.ok(await fallbackTV.evaluate(()=>new Set(window.flightSamples).size>2),'La TV 2D ve desplazarse la ficha confirmada');
  const flightKey=game.id+':'+game.revision;assert.deepEqual(await tv.evaluate(()=>[...window.flights]),[flightKey]);backend.hub.emit();await tv.waitForTimeout(70);assert.equal(await tv.evaluate(()=>window.flights.size),1);
  await phone.locator('.turn-banner[data-turn="waiting"]').waitFor();assert.equal(await phone.locator('.turn-announcement').isVisible(),false);
  assert.equal(await phone.locator('[data-game="board"],[data-game="hand"],.draw-pad').count(),0);await phone.locator('.table-surface canvas').waitFor({state:'visible'});await phone.locator('[data-game="fit"]').click();await metrics(phone,'mobile-board-always-visible');
  await phone.reload();await phone.locator('.rack canvas').waitFor();assert.equal(await phone.locator('[data-tile]').count(),3);
  // Todas las fichas del pozo, sin valores privados ni paginación, a distintos tamaños.
  game.turn=game.seats.indexOf(ana);installChain(game,[{id:'stock-base',a:6,b:6,left:6,right:6}]);ana.hand=[{id:'blocked',a:1,b:2}];game.stock=makeDeck(1).slice(0,21);game.revision++;backend.hub.emit();
  await phone.locator('[data-stock-index="20"]').waitFor();
  for(const [w,h]of [[390,844],[320,568],[568,320]]){await phone.setViewportSize({width:w,height:h});await metrics(phone,`stock-all-${w}x${h}`);}
  const chosen=game.stock[6].id;await phone.locator('[data-stock-index="6"]').click();await phone.locator('.stock-panel').waitFor({state:'hidden'});assert.equal(ana.hand.at(-1).id,chosen);assert.equal(game.stock.length,20);
  await phone.setViewportSize({width:390,height:844});
  // Extremos de 56 fichas y vista estática bajo máxima ocupación.
  installChain(game,[{id:'zoom-base',a:6,b:6,left:6,right:6}]);game.revision++;backend.hub.emit();await reducedTV.waitForFunction(()=>document.querySelectorAll('.static-tile').length===1);await reducedTV.setViewportSize({width:1280,height:720});await reducedTV.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const earlyTile=await reducedTV.locator('.static-tile').boundingBox();
  installChain(game,completeChain());for(let i=1;i<game.chain.length;i++)assert.equal(game.chain[i-1].right,game.chain[i].left);
  game.revision++;backend.hub.emit();await reducedTV.locator('.static-tile').nth(55).waitFor();
  const fullTile=await reducedTV.locator('.static-tile').first().boundingBox();assert.ok(Math.max(earlyTile.width,earlyTile.height)>Math.max(fullTile.width,fullTile.height)*1.2,'La TV empieza con fichas grandes y aleja la cadena al llenarse');
  for(const [w,h]of [[1920,1080],[1280,720],[960,540],[800,480],[568,320],[320,568]]){
    await reducedTV.setViewportSize({width:w,height:h});await metrics(reducedTV,`tv2d-full-${w}x${h}`);await assertStaticFits(reducedTV);
    await tv.setViewportSize({width:w,height:h});await metrics(tv,`tv3d-full-${w}x${h}`);
  }
  for(const [w,h]of [[390,844],[320,568],[414,896]]){await phone.setViewportSize({width:w,height:h});await metrics(phone,`mobile-full-board-${w}x${h}`);assert.equal(await phone.locator('.table-surface canvas').isVisible(),true);assert.equal(await phone.locator('.rack canvas').isVisible(),true);}
  // Gesto multitáctil real de Chromium: giro/pellizco y vuelta al encuadre automático.
  const mobileCanvas=phone.locator('.table-surface canvas'),initialPixels=PNG.sync.read(await mobileCanvas.screenshot()).data,touchBounds=await mobileCanvas.boundingBox();
  const touch=await phone.context().newCDPSession(phone),cx=touchBounds.x+touchBounds.width/2,cy=touchBounds.y+touchBounds.height/2;
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx-35,y:cy,id:1},{x:cx+35,y:cy,id:2}]});
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx,y:cy-45,id:1},{x:cx,y:cy+45,id:2}]});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await phone.waitForTimeout(80);
  assert.notDeepEqual(PNG.sync.read(await mobileCanvas.screenshot()).data,initialPixels,'Dos dedos giran y acercan el tablero');
  await phone.locator('[data-game="fit"]').click();await phone.waitForTimeout(80);assert.deepEqual(PNG.sync.read(await mobileCanvas.screenshot()).data,initialPixels,'Centrar recupera exactamente el encuadre automático');await touch.detach();
  installBalancedChain(game,completeChain());game.revision++;backend.hub.emit();await tv.setViewportSize({width:1280,height:720});await reducedTV.setViewportSize({width:1280,height:720});
  await metrics(tv,'tv3d-balanced-56');await metrics(reducedTV,'tv2d-balanced-56');await assertStaticFits(reducedTV);
  const canvas=tv.locator('.table-surface canvas'),before=PNG.sync.read(await canvas.screenshot()).data,surface=await canvas.boundingBox();
  await tv.mouse.move(surface.x+surface.width/2,surface.y+surface.height/2);await tv.mouse.down();await tv.mouse.move(surface.x+30,surface.y+30,{steps:8});await tv.mouse.up();
  const after=PNG.sync.read(await canvas.screenshot()).data;assert.deepEqual(after,before,'Arrastrar en TV no desplaza ni amplía el tablero');
  // Elegir cada extremo y conservar las posiciones existentes, también al cancelar.
  for(const side of ['left','right']){
    installChain(game,[{id:'base',a:2,b:6,left:2,right:6}]);const initial=structuredClone(game.chain[0].placement);
    game.turn=game.seats.indexOf(ana);ana.hand=[{id:'choice',a:2,b:6},{id:'keep',a:0,b:0}];game.stock=[];game.revision++;backend.hub.emit();
    await phone.locator('[data-tile="choice"]').click();if(side==='left')await metrics(phone,'mobile-two-targets');await phone.locator('[data-game="place"]').click();await phone.getByRole('dialog').waitFor();
    if(side==='left'){
      await phone.setViewportSize({width:320,height:568});await metrics(phone,'choose-side-320x568');
      game.revision++;backend.hub.emit();await phone.getByRole('dialog').waitFor({state:'hidden'});assert.equal(game.chain.length,1);
      await phone.locator('[data-game="place"]').click();await phone.getByRole('dialog').waitFor();
    }
    await phone.locator('#modal-cancel').click();assert.equal(game.chain.length,1);
    if(side==='left'){const target=await phone.locator('[data-side="left"]').boundingBox();await startTileDrag(phone,'choice');await phone.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:10});await phone.mouse.up();}
    else{await phone.locator('[data-game="place"]').click();await phone.locator(`[data-choice="${side}"]`).click();}
    await phone.waitForFunction(()=>document.querySelectorAll('[data-tile]').length===1);
    assert.equal(game.chain[side==='left'?0:1].id,'choice');assert.deepEqual(game.chain.find(tile=>tile.id==='base').placement,initial);
  }
  for(const [width,height]of [[1024,768],[1280,720],[667,375]]){
    await phone.setViewportSize({width,height});
    installChain(game,[{id:'wide-base',a:2,b:6,left:2,right:6}]);game.turn=game.seats.indexOf(ana);ana.hand=[{id:'wide-choice',a:2,b:6},{id:'wide-keep',a:0,b:0}];game.revision++;backend.hub.emit();
    await phone.locator('[data-tile="wide-choice"]').click();await metrics(phone,`landscape-drag-${width}x${height}`);
    const board=await phone.locator('.table-surface').boundingBox(),rack=await phone.locator('.rack').boundingBox();assert.ok(board.x+board.width<=rack.x,'Tablero y mano lado a lado');
    const target=await phone.locator('[data-side="right"]').boundingBox();await startTileDrag(phone,'wide-choice');await phone.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:12});await phone.mouse.up();
    await phone.waitForFunction(()=>document.querySelectorAll('[data-tile]').length===1);assert.equal(game.chain.at(-1).id,'wide-choice');
  }
  await phone.setViewportSize({width:390,height:844});
  game.scores[game.seats[1].id]=25;
  installChain(game,[{id:'final-base',a:6,b:6,left:6,right:6}]);game.turn=game.seats.indexOf(ana);ana.hand=[{id:'last',a:1,b:6}];game.stock=[];game.revision++;backend.hub.emit();
  await phone.locator('[data-tile="last"]').click();await phone.locator('[data-game="place"]').click();await phone.locator('[data-choice="right"]').click();
  await phone.getByRole('heading',{name:'¡Ganaste!'}).waitFor();const wonPoints=game.scores[ana.id];assert.equal(game.wins[ana.id],1);
  assert.equal(await phone.locator('.turn-banner').isVisible(),false);assert.equal(await phone.locator('.turn-announcement').isVisible(),false);
  assert.equal(await tv.locator('.winner-card').count(),1);
  const winCounter=tv.locator('.winner-card .win-counter');
  assert.equal((await winCounter.textContent()).trim(),'1');
  assert.equal(await winCounter.getAttribute('aria-label'),'1 victorias');
  assert.equal(await winCounter.locator('[data-icon="star"]').count(),1);
  assert.equal(await tv.locator('.result-players .player-card').count(),game.seats.length,'Aparecen todos los participantes, también los que no tienen puntos');
  const loser=await page(667,375);await loser.goto(url);await loser.locator('[data-role="player"]').click();await loser.locator('[data-claim]').filter({hasText:'Jugador 2'}).click();await loser.locator('#modal-confirm').click();
  await loser.getByRole('heading',{name:'Perdiste…'}).waitFor();await metrics(loser,'results-loser-667x375');
  for(const [w,h]of [[1280,720],[568,320],[320,568]]){
    await phone.setViewportSize({width:w,height:h});await metrics(phone,`results-${w}x${h}`);
    await tv.setViewportSize({width:w,height:h});await metrics(tv,`tv-results-${w}x${h}`);
  }
  assert.deepEqual(await tv.locator('.round-summary [data-game]').evaluateAll(nodes=>nodes.map(node=>node.dataset.game)),['restart','cancel']);
  assert.deepEqual(await tv.locator('[data-game]:visible').evaluateAll(nodes=>nodes.map(node=>node.dataset.game)),['restart','cancel']);
  const singleResult=game.result;game.result={...singleResult,reason:'blocked',points:1,winners:game.seats.map(seat=>seat.id)};backend.hub.emit();await tv.locator('.winner-card').nth(7).waitFor();
  for(const [w,h]of [[568,320],[320,568]]){await tv.setViewportSize({width:w,height:h});await metrics(tv,`tie-results-${w}x${h}`);}
  game.result=singleResult;backend.hub.emit();await tv.locator('.winner-card').nth(1).waitFor({state:'detached'});
  await tv.evaluate(()=>window.restartButton=document.querySelector('[data-game="restart"]'));
  const restart=await tv.locator('[data-game="restart"]').boundingBox();await tv.mouse.move(restart.x+restart.width/2,restart.y+restart.height/2);await tv.mouse.down();
  backend.hub.emit();backend.hub.emit();await tv.waitForTimeout(100);
  assert.equal(await tv.evaluate(()=>window.restartButton===document.querySelector('[data-game="restart"]')),true);
  await tv.mouse.up();await tv2.locator('.round-summary').waitFor({state:'hidden'});
  assert.notEqual(room.game.id,game.id);assert.equal(room.game.scores[ana.id],wonPoints);assert.equal(room.game.wins[ana.id],1);assert.equal(room.phase,'playing');
  await phone.waitForFunction(()=>document.querySelectorAll('[data-tile]').length===7);
  await tv2.locator('[data-game="cancel"]').click();await tv2.locator('#modal-confirm').click();await phone.locator('[data-role="player"]').waitFor();await tv.locator('[data-action="start"]').waitFor();
  assert.equal(room.game,null);assert.equal(room.players.size,0);
  // Reparto real con el doble seis en la mano humana, sin fichas previas ni extremos inventados.
  const openingTV=await page(1280,720);await openingTV.goto(base);await openingTV.locator('#room-form button').click();
  await openingTV.locator('[data-role="tv"]').waitFor();
  const openingRoom=backend.hub.rooms.get(new URL(openingTV.url()).searchParams.get('room')),openingURL=base+'?room='+openingRoom.id;
  await openingTV.locator('[data-role="tv"]').click();const openingPhone=await page(667,375);await openingPhone.goto(openingURL);await openingPhone.locator('[data-role="player"]').click();
  await openingPhone.locator('#player-name').fill('Jugador salida');await openingPhone.locator('#profile button:not([type])').click();await openingPhone.getByRole('heading',{name:'¡Todo listo!'}).waitFor();
  const random=backend.hub.random;backend.hub.random=n=>n===28?0:n-1;
  await openingTV.locator('[data-action="start"]').click();await openingTV.locator('#modal-confirm').click();backend.hub.random=random;
  const openingGame=openingRoom.game;assert.equal(openingGame.chain.length,0);assert.equal(openingGame.seats[openingGame.turn].bot,false);
  await openingPhone.locator('[data-tile="0:6:6"]').waitFor({state:'visible'});await openingPhone.locator('[data-tile="0:6:6"]').click();
  assert.equal(await openingPhone.locator('[data-game="place"]').isEnabled(),true);await openingPhone.locator('[data-game="place"]').click();
  await openingPhone.waitForFunction(()=>document.querySelectorAll('[data-tile]').length===6);
  assert.deepEqual([openingGame.chain[0].a,openingGame.chain[0].b],[6,6]);
  const outgoing=openingPhone.__frames.find(frame=>frame.type==='play');assert.equal(outgoing.payload.side,'right');
  await metrics(openingPhone,'double-opening-mobile');await metrics(openingTV,'double-opening-tv');
  const recovery=await page(667,375);await recovery.goto(openingURL);await recovery.locator('[data-role="player"]').click();
  await recovery.locator('[data-claim]').click();await recovery.getByRole('dialog').waitFor();await recovery.locator('#modal-confirm').click();
  await recovery.locator('.rack canvas').waitFor();await openingPhone.getByRole('heading',{name:'Tu jugador está en otro dispositivo'}).waitFor();
  await openingPhone.locator('[data-action="reload"]').click();await openingPhone.locator('[data-role="player"]').waitFor();
  await recovery.reload();await recovery.locator('.rack canvas').waitFor();assert.equal(await recovery.locator('[data-tile]').count(),6);
  // Sala independiente: la elección 2D se hace antes de comenzar y nunca carga modelos de TV.
  const staticTV=await page(1280,720);await staticTV.goto(base);await staticTV.locator('#room-form button').click();await staticTV.locator('[data-role="tv"]').click();
  const staticRoom=backend.hub.rooms.get(new URL(staticTV.url()).searchParams.get('room'));await fakePlayer(staticRoom.id,30);await staticTV.locator('#effects').uncheck();
  await staticTV.locator('[data-action="start"]').click();await staticTV.locator('#modal-confirm').click();await staticTV.locator('.table-picture').waitFor();await metrics(staticTV,'tv-static-settings');
  assert.equal(await staticTV.locator('[data-game="mode"]').count(),0);assert.ok(!staticTV.__requests.some(url=>/\/vendor\/three\/|\/scene\.js|\/models\/.*\.glb/.test(url)),'La TV estática no carga Three ni GLB');
  // Cierre real: el móvil confirma el pase y el otro jugador cierra con empate.
  const passTV=await page(1280,720);await passTV.goto(base);await passTV.locator('#room-form button').click();await passTV.locator('[data-role="tv"]').click();
  const passRoom=backend.hub.rooms.get(new URL(passTV.url()).searchParams.get('room')),passPhone=await page(390,844);
  await passPhone.goto(passTV.url());await passPhone.locator('[data-role="player"]').click();await passPhone.locator('#player-name').fill('Jugador empate');await passPhone.locator('#profile button:not([type])').click();await passPhone.getByRole('heading',{name:'¡Todo listo!'}).waitFor();
  await fakePlayer(passRoom.id,50);await passTV.locator('[data-action="start"]').click();await passTV.locator('#modal-confirm').click();await passPhone.locator('.rack canvas').waitFor();
  const passGame=passRoom.game,passMe=passGame.seats.find(seat=>seat.name==='Jugador empate'),passOther=passGame.seats.find(seat=>seat!==passMe);
  passMe.hand=[{id:'tie-a',a:1,b:2}];passOther.hand=[{id:'tie-b',a:0,b:3}];passGame.stock=[];passGame.turn=passGame.seats.indexOf(passMe);passGame.passes=0;
  passGame.scores[passMe.id]=10;passGame.scores[passOther.id]=20;installChain(passGame,[{id:'tie-base',a:6,b:6,left:6,right:6}]);passGame.revision++;backend.hub.emit();
  await passPhone.getByRole('dialog').waitFor();assert.equal(await passPhone.locator('#modal-confirm').textContent(),'Pasar turno');assert.equal(await passPhone.locator('#modal-cancel').count(),0);
  const passDialog=await passPhone.locator('[role="dialog"]').elementHandle();backend.hub.emit();backend.hub.emit();await passPhone.waitForTimeout(80);assert.equal(await passDialog.evaluate(node=>node===document.querySelector('[role="dialog"]')),true);assert.equal(passGame.passes,0);
  for(const [width,height]of [[390,844],[320,568],[667,375]]){await passPhone.setViewportSize({width,height});await metrics(passPhone,`pass-modal-${width}x${height}`);}
  await passPhone.keyboard.press('Escape');await passPhone.getByRole('dialog').waitFor({state:'hidden'});backend.hub.emit();await passPhone.waitForTimeout(80);assert.equal(await passPhone.getByRole('dialog').count(),0);
  await passPhone.locator('[data-game="pass"]').click();await passPhone.getByRole('dialog').waitFor();
  passGame.turn=passGame.seats.indexOf(passOther);passGame.revision++;backend.hub.emit();await passPhone.getByRole('dialog').waitFor({state:'hidden'});assert.equal(passGame.passes,0);
  passGame.turn=passGame.seats.indexOf(passMe);passGame.revision++;backend.hub.emit();await passPhone.getByRole('dialog').waitFor();await passPhone.locator('#modal-confirm').click();await passPhone.locator('.turn-banner[data-turn="waiting"]').waitFor();assert.equal(passGame.passes,1);
  backend.hub.action(passRoom.players.get(passOther.id).clientId,'pass',{roundId:passRoom.roundId,gameId:passGame.id,revision:passGame.revision});
  await passTV.getByRole('heading',{name:'¡Empate!',exact:true}).waitFor();await passPhone.getByRole('heading',{name:'¡Empate!',exact:true}).waitFor();
  assert.equal(passGame.result.points,1);assert.deepEqual(passGame.result.winners.slice().sort(),[passMe.id,passOther.id].sort());assert.equal(passGame.scores[passMe.id],11);assert.equal(passGame.scores[passOther.id],21);
  assert.equal(await passTV.locator('.winner-card').count(),2);assert.equal(await passPhone.locator('[data-outcome="tie"]').count(),1);
  await metrics(passPhone,'actual-tie-mobile');await metrics(passTV,'actual-tie-tv');
  assert.deepEqual(errors,[]);await writeFile('/artifacts/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({ok:true,sizes:report.sizes.length,errors}));
}finally{
  await writeFile('/artifacts/report.json',JSON.stringify(report,null,2));await browser.close();for(const socket of sockets)socket.close();for(const socket of proxy.clients)socket.close();
  server.closeAllConnections();server.close();backend.closeAllConnections();backend.close();
}

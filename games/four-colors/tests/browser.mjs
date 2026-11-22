import {createRequire} from 'node:module';
import http from 'node:http';
import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {WebSocket,WebSocketServer} from 'ws';
import {serveFile} from '../../../server/static.mjs';
import {createGameServer} from '../transport/server.mjs';
import {readFile} from 'node:fs/promises';
import {verifySeats,verifyTablePlay,verifyMobileSeats,verifyCounters,verifyDiscardModels,verifyRotatedPerspectives} from './table-browser.mjs';
import {verifyBoardLayouts} from './board-browser.mjs';
import {verifyActionCards} from './action-cards-browser.mjs';
import {verifyQuantitySettings} from './settings-browser.mjs';
import {verifyResultLayouts} from './results-browser.mjs';
import {recordGameAudio,verifyAudioRendering,verifyAudioLifecycle,verifyAudioHeader} from './audio-browser.mjs';
const require=createRequire('/qa/package.json'),{chromium}=require('playwright');
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
const gameServer=createGameServer(config),hub=gameServer.hub;
const server=http.createServer((request,response)=>{
  const path=new URL(request.url,'http://qa').pathname;
  if(path.startsWith('/games/four-colors/'))return serveFile(response,'games/four-colors/public',path.slice(19)||'index.html');
  if(path.startsWith('/shared/'))return serveFile(response,'public/shared',path.slice(8));
  if(path.startsWith('/fonts/fredoka/'))return serveFile(response,'/node_modules/@fontsource/fredoka/files',path.slice(15));
  if(path.startsWith('/fonts/space-mono/'))return serveFile(response,'/node_modules/@fontsource/space-mono/files',path.slice(18));
  if(path.startsWith('/vendor/three/addons/'))return serveFile(response,'/node_modules/three/examples/jsm',path.slice(21));
  if(path.startsWith('/vendor/three/'))return serveFile(response,'/node_modules/three/build',path.slice(14));
  response.writeHead(404).end();
});
gameServer.listen(0,'127.0.0.1');await once(gameServer,'listening');
const ownWss=new WebSocketServer({noServer:true});
let playerBuildOverride=null;
server.on('upgrade',(request,socket,head)=>ownWss.handleUpgrade(request,socket,head,ws=>{
  const upstream=new WebSocket(`ws://127.0.0.1:${gameServer.address().port}/socket`),queue=[];
  connections.set(ws,upstream);ws.on('error',()=>{});
  ws.on('message',data=>upstream.readyState===1?upstream.send(data,{binary:false}):queue.push(data));
  upstream.on('open',()=>queue.forEach(data=>upstream.send(data,{binary:false})));
  upstream.on('message',data=>{if(ws.readyState===1){const message=JSON.parse(data);if(message.type==='state'&&message.role==='player'&&playerBuildOverride)message.clientBuild=playerBuildOverride;ws.send(JSON.stringify(message));}});
  upstream.on('error',()=>ws.close());upstream.on('close',()=>ws.close());ws.on('close',()=>{connections.delete(ws);upstream.close();});
}));
const connections=new Map(),errors=[],report=[];
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const base=`http://127.0.0.1:${server.address().port}/games/four-colors/`;
async function snap(page,label){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const geometry=await page.evaluate(()=>{
    const brand=document.querySelector('a.brand').getBoundingClientRect(),game=document.querySelector('.game-view')?.getBoundingClientRect(),table=document.querySelector('.fc-table')?.getBoundingClientRect(),hand=document.querySelector('.fc-hand')?.getBoundingClientRect();
    const headerControls=[...document.querySelectorAll('header>a,header .header-right>*')].filter(node=>node.getBoundingClientRect().width>0).map(node=>{const r=node.getBoundingClientRect();return {name:node.id||node.className,x:r.x,y:r.y,right:r.right,bottom:r.bottom};});
    return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,headerControls,brand:{x:brand.x,y:brand.y,right:brand.right,bottom:brand.bottom},table:table?{width:table.width,height:table.height}:null,game:game?{x:game.x,y:game.y,right:game.right,bottom:game.bottom}:null,hand:hand?{bottom:hand.bottom,height:hand.height}:null};
  });
  assert.ok(geometry.scrollWidth<=geometry.width&&geometry.scrollHeight<=geometry.height,`${label}: desbordamiento ${JSON.stringify(geometry)}`);
  assert.ok(geometry.brand.x>=0&&geometry.brand.right<=geometry.width&&geometry.brand.y>=0&&geometry.brand.bottom<=geometry.height);
  for(const [index,control]of geometry.headerControls.entries()){
    assert.ok(control.x>=0&&control.right<=geometry.width,`${label}: control de cabecera fuera de pantalla ${JSON.stringify(control)}`);
    for(const other of geometry.headerControls.slice(index+1))assert.ok(control.right<=other.x||other.right<=control.x,`${label}: controles de cabecera superpuestos ${control.name}/${other.name}`);
  }
  if(geometry.game){assert.ok(geometry.table.height>=32,`${label}: mesa sin espacio ${JSON.stringify(geometry)}`);assert.ok(geometry.game.bottom<=geometry.height);}
  report.push({label,...geometry});await page.screenshot({path:`/artifacts/four-colors/${label}.png`});
}
function monitor(page){page.on('pageerror',error=>errors.push(error.message));page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});}
let tvContext,phoneContext;
function recordFlights(){
  window.__cardFlights=[];const original=Element.prototype.animate;
  Element.prototype.animate=function(frames,options){if(this.classList.contains('fc-card-flight'))window.__cardFlights.push({src:this.src,frames,options});return original.call(this,frames,options);};
}
try{
  await mkdir('/artifacts/four-colors',{recursive:true});
  if(process.argv.includes('--results-only')){
    const results=await verifyResultLayouts(browser,base,snap);await writeFile('/artifacts/four-colors/results-report.json',JSON.stringify({results,report},null,2));console.log(JSON.stringify({ok:true,results,screenshots:report.length}));
  }else if(process.argv.includes('--audio-only')){
    const rendering=await verifyAudioRendering(browser,base),lifecycle=await verifyAudioLifecycle(browser,base),header=await verifyAudioHeader(browser,base,snap);
    await writeFile('/artifacts/four-colors/audio-report.json',JSON.stringify({rendering,lifecycle,header,report},null,2));console.log(JSON.stringify({ok:true,sounds:rendering.sounds.length,lifecycle,header}));
  }else if(process.argv.includes('--settings-only')){
    const settings=await verifyQuantitySettings(browser,base,snap);await writeFile('/artifacts/four-colors/settings-report.json',JSON.stringify({settings,report},null,2));
    console.log(JSON.stringify({ok:true,settings}));
  }else if(process.argv.includes('--cards-only')){
    const actionCards=await verifyActionCards(browser,base);await writeFile('/artifacts/four-colors/action-cards-report.json',JSON.stringify(actionCards,null,2));
    console.log(JSON.stringify({ok:true,faces:actionCards.faces,renders:actionCards.renders,minimumDice:Math.min(...actionCards.comparisons.map(item=>item.dice))}));
  }else if(process.argv.includes('--layout-only')){
    const boardLayouts=await verifyBoardLayouts(browser,base,snap);
    await writeFile('/artifacts/four-colors/board-report.json',JSON.stringify({boardLayouts,report},null,2));
    console.log(JSON.stringify({ok:true,boardLayoutCases:boardLayouts.cases,screenshots:report.length}));
  }else{
  tvContext=await browser.newContext({viewport:{width:1280,height:720}});await tvContext.addInitScript(recordFlights);await tvContext.addInitScript(recordGameAudio);const tv=await tvContext.newPage();monitor(tv);
  const downloads=[];tv.on('request',request=>downloads.push(request.url()));
  await tv.goto(base);await tv.locator('[data-room]').first().click();await tv.waitForURL('**/?room=*');const roomUrl=tv.url();await tv.locator('[data-role="tv"]').click();
  phoneContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await phoneContext.addInitScript(recordFlights);
  await phoneContext.addInitScript(recordGameAudio);
  const phone=await phoneContext.newPage();monitor(phone);await phone.goto(roomUrl);await phone.locator('[data-role="player"]').click();
  await phone.locator('#player-name').fill('Jugador familia');
  for(const [width,height]of [[320,568],[390,844],[568,320],[667,375]]){await phone.setViewportSize({width,height});await snap(phone,`perfil-${width}x${height}`);assert.equal(await phone.locator('[data-avatar]').count(),20);}
  await phone.locator('[data-avatar="7"]').click();await phone.locator('#profile>button').click();await phone.locator('.waiting').waitFor();
  const otherTvContext=await browser.newContext(),otherTv=await otherTvContext.newPage();monitor(otherTv);await otherTv.goto(roomUrl);await otherTv.locator('[data-role="tv"]').click();
  for(const [key,step,expected]of [['drawLimit',1,3],['drawLimit',-1,2],['botCount',1,1],['botCount',-1,0]]){
    await tv.locator(`[data-quantity="${key}"][data-step="${step}"]`).click();
    for(const page of [tv,otherTv])await page.waitForFunction(({key,expected})=>document.querySelector(`[data-quantity-value="${key}"]`).value===String(expected),{key,expected});
  }
  await otherTvContext.close();
  for(let count=1;count<=9;count++){await tv.locator('[data-quantity="botCount"][data-step="1"]').click();await tv.waitForFunction(count=>document.querySelector('[data-quantity-value="botCount"]').value===String(count),count);}await tv.waitForFunction(()=>document.querySelectorAll('.player-card').length===10);
  await tv.locator('[data-setting="stackMode"]').selectOption('mixed');await tv.locator('#effects').uncheck();await snap(tv,'lobby-10');
  assert.ok(!downloads.some(url=>url.includes('/vendor/three/')||url.endsWith('.glb')),'No carga Three ni modelos durante preparación');
  await tv.locator('[data-action="start"]').click();await tv.locator('#modal-confirm').click();await phone.locator('.fc-card').first().waitFor();
  for(const page of [tv,phone]){await page.waitForFunction(()=>window.__gameAudio.contexts.some(context=>context.state==='running')&&window.__gameAudio.starts.length>0);assert.equal(await page.locator('#four-colors-sound').getAttribute('aria-pressed'),'true');}
  await tv.locator('#four-colors-sound').click();assert.equal(await tv.locator('#four-colors-sound').getAttribute('aria-pressed'),'false');
  assert.equal(await phone.locator('#four-colors-sound').getAttribute('aria-pressed'),'true','Silenciar TV no silencia el móvil');await tv.locator('#four-colors-sound').click();
  await verifySeats(tv);await snap(tv,'tv-1280x720-mesa');
  await phone.waitForTimeout(1900);
  for(const [width,height]of [[320,568],[390,844],[568,320],[667,375],[844,390]]){await phone.setViewportSize({width,height});await verifyMobileSeats(phone);await verifyCounters(phone);await snap(phone,`mano-${width}x${height}`);}
  await tv.setViewportSize({width:1920,height:1080});await verifySeats(tv);await verifyCounters(tv);await snap(tv,'tv-1920x1080-2d');
  assert.ok(!downloads.some(url=>url.includes('/vendor/three/')||url.endsWith('.glb')),'Modo 2D sin descargas 3D');
  const roomId=new URL(roomUrl).searchParams.get('room'),room=hub.rooms.get(roomId),player=[...room.players.values()].find(p=>!p.bot);
  const before=player.privateData.hand.length,playable=player.privateData.playable;
  if(playable.length){
    const button=phone.locator(`[data-card="${playable[0]}"]`);await button.click();
    if(await phone.locator('.fc-color-picker').isVisible())await phone.locator('button[data-color="blue"]').click();
    await phone.waitForFunction(count=>document.querySelectorAll('.fc-card').length===count,before-1);
  }else{await phone.locator('[data-game-action="draw"]').click();await phone.waitForTimeout(80);}
  await tv.waitForFunction(()=>window.__cardFlights.length>0);assert.ok(!downloads.some(url=>url.includes('/vendor/three/')||url.endsWith('.glb')),'Los vuelos PNG funcionan en modo 2D sin cargar Three');
  assert.ok(room.match.revision>0);assert.deepEqual(player.privateData,room.match.privateData[player.id]);
  const recoverContext=await browser.newContext(),recover=await recoverContext.newPage();monitor(recover);await recover.goto(roomUrl);await recover.locator('[data-role="player"]').click();
  assert.equal(await recover.locator('[data-claim]').count(),1,'Los bots no aparecen al recuperar');await recover.locator('[data-claim]').click();await recover.locator('#modal-confirm').click();await recover.locator('.fc-card').first().waitFor();await phone.getByText('Tu jugador está en otro dispositivo').waitFor();
  for(let turns=0;turns<5000&&room.phase==='playing';turns++){
    const result=hub.rules.automatic(room);hub.syncHands(room);if(result)hub.complete(room.id,result,room.roundId);else hub.emit();if(turns%10===0)await new Promise(resolve=>setTimeout(resolve,5));
  }
  assert.equal(room.phase,'results');await tv.locator('[data-action="restart"]').waitFor();await snap(tv,'resultados');
  assert.deepEqual(room.result.matchStats,{cardsPlayed:room.match.totalDiscarded-1,recycleCount:room.match.recycleCount});
  for(const page of [tv,recover])for(const [key,value]of Object.entries(room.result.matchStats)){await page.locator(`[data-result-stat="${key}"]`).waitFor();assert.equal(await page.locator(`[data-result-stat="${key}"]`).textContent(),String(value));}
  const resultStats=await tv.locator('.result-players .player-card').evaluateAll(nodes=>Object.fromEntries(nodes.map(node=>[node.title,node.querySelector('.fc-result-card-stats')?.textContent])));
  assert.equal(Object.keys(resultStats).length,10);for(const [id,stats]of Object.entries(room.result.handStats)){assert.ok(resultStats[room.players.get(id).name].includes(`Máximo en mano: ${stats.maxHandSize}`));assert.ok(resultStats[room.players.get(id).name].includes(`Cartas recibidas: ${stats.cardsReceived}`));}
  await recover.locator('.fc-result-card-stats').first().waitFor();await recover.setViewportSize({width:667,height:375});await snap(recover,'movil-resultados-cartas');
  const previousRound=room.roundId;await tv.locator('[data-action="restart"]').click();await tv.locator('.fc-table').waitFor();assert.notEqual(room.roundId,previousRound);assert.ok([...room.players.values()].some(player=>player.wins>0));
  await tv.locator('[data-action="cancel"]').click();await tv.locator('#modal-confirm').click();await tv.locator('[data-quantity-value="botCount"]').waitFor();
  await recoverContext.close();
  // Segundo inicio: ruta real de importación diferida y GLB de Blender.
  await phone.reload();await phone.locator('[data-role="player"]').click();await phone.locator('#player-name').fill('Familia 3D');await phone.locator('#profile>button').click();
  await tv.locator('[data-quantity="botCount"][data-step="1"]').click();await tv.waitForFunction(()=>document.querySelector('[data-quantity-value="botCount"]').value==='1');await tv.locator('#effects').check();await tv.locator('[data-action="start"]').click();await tv.locator('#modal-confirm').click();
  await tv.locator('.fc-scene[data-ready]').waitFor({timeout:20000});await snap(tv,'tv-1920x1080-3d');
  assert.ok(downloads.some(url=>url.endsWith('.glb')));assert.ok(downloads.some(url=>url.includes('/vendor/three/')));
  await phone.setViewportSize({width:667,height:375});await snap(phone,'mano-667x375-3d');
  await verifyTablePlay({tv,phone,hub,room,snap,simulateUpdate(build){playerBuildOverride=build;hub.emit();}});
  const discardModels=await verifyDiscardModels(tv);console.log(JSON.stringify({discardModels}));
  const actionCards=await verifyActionCards(browser,base);
  const mobilePerspectives=await verifyRotatedPerspectives(browser,base,snap);
  const boardLayouts=await verifyBoardLayouts(browser,base,snap);console.log(JSON.stringify({boardLayoutCases:boardLayouts.cases}));
  const reducedContext=await browser.newContext({reducedMotion:'reduce'}),reduced=await reducedContext.newPage(),reducedDownloads=[];
  reduced.on('request',request=>reducedDownloads.push(request.url()));monitor(reduced);await reduced.goto(roomUrl);await reduced.locator('[data-role="tv"]').click();await reduced.locator('.fc-pile img').first().waitFor();await reduced.waitForTimeout(150);
  const reducedResult=hub.rules.automatic(room);hub.syncHands(room);if(reducedResult)hub.complete(room.id,reducedResult,room.roundId);else hub.emit();
  await reduced.waitForFunction(revision=>document.querySelector('.fc-game')?.dataset.revision===String(revision),room.match.revision);assert.equal(await reduced.locator('.fc-card-flight').count(),0);
  assert.equal(reducedDownloads.filter(url=>url.includes('/vendor/three/')||url.endsWith('.glb')).length,0);await reducedContext.close();
  const failedContext=await browser.newContext(),failed=await failedContext.newPage();monitor(failed);await failed.route('**/*.glb',route=>route.abort());
  await failed.goto(roomUrl);await failed.locator('[data-role="tv"]').click();await failed.locator('.fc-scene canvas').waitFor({state:'attached'});await failed.waitForTimeout(100);
  assert.ok(await failed.locator('.fc-pile').isVisible());await snap(failed,'fallback-modelo');await failedContext.close();
  const checks=['10 participantes alrededor de la mesa sin solapamientos','perfiles','manos privadas','modos 2D y 3D','importación diferida','recuperación y toma de sesión','cancelación','jugada sincronizada','resultados y revancha','movimiento reducido sin Three','fallo GLB conserva imágenes','arrastre con ratón y táctil','soltar fuera y revisión atrasada no juegan','vuelo compartido de la carta','acumulación +2/+4 muestra +6','color elegido central','robo desde el mazo y seis reversos animados','sentido inverso y turno destacado','estados idénticos no repiten avisos','55 modelos sin intersecciones en 55 pilas','orden móvil y asiento propio inferior','pantalla completa con giro libre','no pasar con carta robada jugable','resaltado con halo sin tick','contador de reciclados debajo del mazo','contadores sin solaparse entre sí ni con asientos','total descartado bajo la pila y conservado al reciclar','máximo en mano y total recibido en resultados','pase confirmado sin avance automático y con una única acción','Escape conserva la confirmación y su foco','última carta ilustrada sin repetir el estado','última carta combinada con color y penalización'];
  checks.push('modal y pase inferior tras límites de robo 1, 2 y 4','modal recuperada con estado repetido y al recargar','botón inferior pasa directamente con modal oculta en vertical y horizontal');
  checks.push('48 escenarios de navegador con las 24 configuraciones y robo ordinario o penalización','actualización recarga una vez, recupera identidad y conserva el pase pendiente sin jugar');
  checks.push('176 distribuciones de mesa: jugador y TV, vertical y horizontal, 2D y 3D, turno propio y ajeno','12 casos con una carta y dos bots: aumento mínimo del 20 %','cartas legibles sin ocupar asientos; contadores ocultos cuando falta espacio','275 encuadres con modelos reales sin recortes');
  checks.push('flechas de límite y bots sincronizadas entre dos TV; inicio con nueve bots y segundo inicio con uno');
  checks.push('audio real desbloqueado por gesto en TV y móvil; silencio independiente por dispositivo');
  checks.push('resumen final de cartas jugadas y mazo rehecho idéntico en TV y móvil al resultado del servidor');
  assert.deepEqual(errors,[]);await writeFile('/artifacts/four-colors/report.json',JSON.stringify({report,errors,discardModels,mobilePerspectives,boardLayouts,actionCards,checks},null,2));
  console.log(JSON.stringify({ok:true,screenshots:report.length,errors}));
  }
}finally{
  await tvContext?.close();await phoneContext?.close();await browser.close();for(const [ws,upstream] of connections){ws.close();upstream.close();}ownWss.close();server.close();gameServer.close();
}

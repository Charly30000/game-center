import http from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {WebSocket,WebSocketServer} from 'ws';
import {serveFile} from '../../../server/static.mjs';
import {createGameServer} from '../transport/server.mjs';
import {createMatch,rollDice,movePiece,publicView,cellAt,lastSafe,goal} from '../domain/engine.mjs';
import {createRules} from '../domain/game.mjs';
import {colors,boardLayout} from '../public/board-layout.js';
const require=createRequire('/qa/package.json'),{chromium}=require('playwright');
const focusedStatistics=process.argv.includes('--statistics-only');
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8')),backend=createGameServer(config),errors=[],report=[];
let orderCalls=0,holdOrderAttempt=1;const orderValues=[5,5,3,3,2,1,6,6,6,1,6,2],liveRules=createRules({die:()=>5,orderDie:()=>orderValues[orderCalls++],seed:()=>123});
// Hold each opening draw until its screenshot/assertions finish; real timing is covered by domain tests.
const holdDraw=match=>{match.orderRound.duration=60000;match.notBefore=Date.now();match.publicData.notBefore=match.notBefore;};
backend.hub.rules={...liveRules,start(args){const match=liveRules.start(args);holdDraw(match);return match;},tick(args){const match=args.room.match,attempt=match.orderRound?.attempt;if(match.phase==='ordering'&&attempt>=holdOrderAttempt)return null;const result=liveRules.tick(args);if(match.phase==='ordering'&&match.orderRound.attempt!==attempt)holdDraw(match);return result;}};
backend.listen(0,'127.0.0.1');await once(backend,'listening');
const server=http.createServer((req,res)=>{
  const path=new URL(req.url,'http://qa').pathname;
  if(path.startsWith('/games/parchis/'))return serveFile(res,'games/parchis/public',path.slice(15)||'index.html');
  if(path==='/vendor/three/three.module.js'||path==='/vendor/three/three.core.js')return serveFile(res,'/node_modules/three/build',path.split('/').at(-1));
  if(path.startsWith('/vendor/three/addons/'))return serveFile(res,'/node_modules/three/examples/jsm',path.slice('/vendor/three/addons/'.length));
  if(path.startsWith('/shared/'))return serveFile(res,'public/shared',path.slice(8));
  if(path.startsWith('/fonts/fredoka/'))return serveFile(res,'/node_modules/@fontsource/fredoka/files',path.slice(15));
  if(path.startsWith('/fonts/space-mono/'))return serveFile(res,'/node_modules/@fontsource/space-mono/files',path.slice(18));
  if(path==='/api/connection'){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{}');}res.writeHead(404).end();
});
const proxy=new WebSocketServer({noServer:true});
server.on('upgrade',(req,socket,head)=>proxy.handleUpgrade(req,socket,head,client=>{
  const upstream=new WebSocket(`ws://127.0.0.1:${backend.address().port}/socket`),queue=[];
  client.on('message',data=>upstream.readyState===1?upstream.send(data,{binary:false}):queue.push(data));upstream.on('open',()=>queue.forEach(data=>upstream.send(data,{binary:false})));upstream.on('message',data=>{if(client.readyState===1)client.send(data,{binary:false});});upstream.on('error',()=>client.close());upstream.on('close',()=>client.close());client.on('close',()=>upstream.close());client.on('error',()=>{});
}));
server.listen(0,'127.0.0.1');await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}/games/parchis/`;
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),contexts=[];
async function page(viewport,touch=false,options={}){const c=await browser.newContext({viewport,isMobile:touch,hasTouch:touch,...options});contexts.push(c);const p=await c.newPage();p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});p.on('dialog',async d=>{errors.push('Diálogo nativo');await d.dismiss();});return p;}
async function capture(p,label){
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const metrics=await p.evaluate(()=>{const b=document.querySelector('.parchis-board')?.getBoundingClientRect(),g=document.querySelector('.game-view')?.getBoundingClientRect();return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,board:b?{width:b.width,height:b.height}:null,bottom:g?.bottom};});
  assert.ok(metrics.scrollWidth<=metrics.width&&metrics.scrollHeight<=metrics.height,JSON.stringify({label,...metrics}));if(metrics.board){assert.ok(metrics.board.width>100&&metrics.board.height>100);assert.ok(Math.abs(metrics.board.width-metrics.board.height)<2);assert.ok(metrics.bottom<=metrics.height);}
  report.push({label,...metrics});await p.screenshot({path:`/artifacts/parchis/${label}.png`});
}
async function observeLifts(page){
  await page.evaluate(()=>{window.observedLifts={};window.stepObserver=new MutationObserver(records=>{for(const {target:node} of records){if(!node.classList?.contains('counter-disc'))continue;const transforms=node.transform.baseVal,y=transforms.numberOfItems?transforms.getItem(0).matrix.f:0,id=node.parentElement?.dataset.piece;window.observedLifts[id]=Math.min(window.observedLifts[id]||0,y);}});window.stepObserver.observe(document.querySelector('.parchis-board'),{subtree:true,attributes:true,attributeFilter:['transform']});});
  // Require visible elevation without requiring the software renderer to sample the peak frame.
  // Exact peak height and timing are covered by the movement domain tests.
  return async id=>{await page.waitForFunction(id=>window.observedLifts[id]<-1,id);await page.evaluate(()=>{window.stepObserver.disconnect();delete window.stepObserver;delete window.observedLifts;});};
}
async function observeCaptureReturn(page,pieceId,start,end){
  await page.evaluate(({pieceId,start,end})=>{window.captureTrace={middle:0,deviation:0};window.captureObserver=new MutationObserver(records=>{for(const {target:node} of records){if(node.dataset?.piece!==pieceId)continue;const m=node.transform.baseVal.getItem(0).matrix,dx=end.x-start.x,dy=end.y-start.y,t=((m.e-start.x)*dx+(m.f-start.y)*dy)/(dx*dx+dy*dy);if(t>.02&&t<.98){window.captureTrace.middle++;window.captureTrace.deviation=Math.max(window.captureTrace.deviation,Math.abs((m.e-start.x)*dy-(m.f-start.y)*dx)/Math.hypot(dx,dy));}}});window.captureObserver.observe(document.querySelector('.parchis-board'),{subtree:true,attributes:true,attributeFilter:['transform']});},{pieceId,start,end});
  return {async middle(){await page.waitForFunction(()=>window.captureTrace.middle>0);},async finish(){const trace=await page.evaluate(()=>{window.captureObserver.disconnect();const trace=window.captureTrace;delete window.captureObserver;delete window.captureTrace;return trace;});assert.ok(trace.middle>0);assert.ok(trace.deviation<.01,JSON.stringify(trace));}};
}
async function assertResultsFit(page,tv){
  const metrics=await page.evaluate(()=>{const panel=document.querySelector('.result-players'),r=panel.getBoundingClientRect();return {height:panel.clientHeight,scrollHeight:panel.scrollHeight,cards:[...panel.querySelectorAll('[data-result-player]')].map(card=>{const c=card.getBoundingClientRect();return {contained:c.top>=r.top-1&&c.bottom<=r.bottom+1,fields:[...card.querySelectorAll('.player-name,.round-points,.total-points,.result-team')].map(node=>{const b=node.getBoundingClientRect();return {height:b.height,fits:b.top>=c.top-1&&b.bottom<=c.bottom+1&&b.left>=c.left-1&&b.right<=c.right+1};})};})};});
  assert.ok(metrics.cards.every(card=>card.fields.every(field=>field.height>=10&&field.fits)),JSON.stringify(metrics));if(tv){assert.ok(metrics.scrollHeight<=metrics.height+1,JSON.stringify(metrics));assert.ok(metrics.cards.every(card=>card.contained),JSON.stringify(metrics));}
}
try{
  await mkdir('/artifacts/parchis',{recursive:true});
  const tv=await page({width:1280,height:720});await tv.goto(base);await tv.locator('[data-room]').first().click();await tv.waitForURL('**/?room=*');const url=tv.url();await tv.locator('[data-role="tv"]').click();
  const tv2=await page({width:1280,height:720});await tv2.goto(url);await tv2.locator('[data-role="tv"]').click();
  for(let count=1;count<=2;count++){await tv.locator('[data-bot-step="1"]').click();await tv.waitForFunction(n=>document.querySelector('[data-bot-count]').value===String(n),count);}
  assert.equal(await tv.locator('[data-action=start]').isDisabled(),true);assert.equal(await tv2.locator('[data-action=start]').isDisabled(),true);await capture(tv,'bots-only-start-blocked');
  await tv.setViewportSize({width:320,height:568});await capture(tv,'bots-only-start-blocked-small');await tv.setViewportSize({width:1280,height:720});
  const phone=await page({width:390,height:844},true);await phone.goto(url);await phone.locator('[data-role="player"]').click();await phone.locator('#player-name').fill('Prueba Parchís');assert.equal(await tv.locator('[data-action=start]').isDisabled(),true);await phone.locator('#profile [type=submit]').click();
  await tv.waitForFunction(()=>!document.querySelector('[data-action=start]').disabled);
  for(let count=1;count>=0;count--){await tv.locator('[data-bot-step="-1"]').click();await tv.waitForFunction(n=>document.querySelector('[data-bot-count]').value===String(n),count);}
  assert.equal(await phone.locator('[data-choose-seat="center"]').getAttribute('aria-pressed'),'true');
  assert.equal(await tv.locator('#tv-preparation-board [data-center-player]').count(),1);
  assert.equal(await tv.locator('[data-preview-board]').count(),0);await capture(phone,'initial-center');
  await tv.locator('[data-setting=board]').selectOption('6');
  await phone.locator('[data-choose-seat="2"]').click();await phone.waitForFunction(()=>document.querySelector('[data-choose-seat="2"]')?.getAttribute('aria-pressed')==='true');
  await tv.locator('[data-setting=teams]').check();await phone.locator('[data-player-team]').selectOption('2');
  await tv.locator('[data-bot-step="1"]').click();await tv.locator('[data-bot-level]').waitFor();assert.equal(await tv.locator('[data-bot-level]').first().inputValue(),'normal');
  await tv.locator('[data-bot-level]').first().selectOption('advanced');await tv.locator('[data-bot-step="-1"]').click();await tv.waitForFunction(()=>document.querySelector('[data-bot-count]').value==='0');
  for(let count=1;count<=5;count++){await tv.locator('[data-bot-step="1"]').click();await tv.waitForFunction(n=>document.querySelector('[data-bot-count]').value===String(n),count);}
  assert.equal(await tv.locator('#tv-preparation-board [data-center-player]').count(),5);
  assert.equal(await tv.locator('[data-bot-seat]').first().inputValue(),'');
  await phone.locator('[data-choose-seat="center"]').click();await phone.waitForFunction(()=>document.querySelectorAll('[data-center-player]').length===6);
  await phone.locator('[data-choose-seat="2"]').click();
  await tv.locator('[data-bot-seat]').first().selectOption('0');await phone.waitForFunction(()=>document.querySelector('[data-choose-seat="0"]')?.getAttribute('aria-disabled')==='true');
  await tv.locator('[data-bot-seat]').first().selectOption('');await phone.waitForFunction(()=>document.querySelector('[data-choose-seat="0"]')?.getAttribute('aria-disabled')==='false');
  const roster=await tv.locator('.roster .player-card').evaluateAll(cards=>cards.map(card=>{const r=card.getBoundingClientRect(),last=card.lastElementChild.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,contentBottom:last.bottom,bottom:r.bottom};}));
  assert.ok(roster.every(c=>c.contentBottom<=c.bottom+1));for(let i=0;i<roster.length;i++)for(let j=i+1;j<roster.length;j++){const a=roster[i],b=roster[j];assert.ok(a.x+a.w<=b.x+1||b.x+b.w<=a.x+1||a.y+a.h<=b.y+1||b.y+b.h<=a.y+1,'Las tarjetas no deben solaparse');}
  assert.equal(await tv.locator('.team-box').count(),6);assert.equal(await tv.locator('[data-bot-team]').count(),5);await capture(tv,'lobby-teams');await capture(phone,'choose-seat');
  for(const [width,height] of [[1920,1080],[667,375],[390,844],[320,568],[1280,720]]){await tv.setViewportSize({width,height});await capture(tv,`preparation-tv-${width}x${height}`);assert.ok((await tv.locator('#tv-preparation-board').boundingBox()).height>100);}
  await tv.locator('[data-open-rules]').click();await tv2.locator('[data-open-rules]').click();
  assert.equal(await tv.locator('[data-rule=stepMovement]').count(),0);assert.equal(await tv.locator('.parchis-rule-fields [data-rule]').last().getAttribute('data-rule'),'tvFollowMovement');
  assert.equal(await tv.locator('[data-rule=tvFollowMovement]').isChecked(),true);assert.equal(await tv2.locator('[data-rule=tvFollowMovement]').isChecked(),true);await tv2.locator('[data-rule=tvFollowMovement]').uncheck();await tv.waitForFunction(()=>document.querySelector('[data-rule=tvFollowMovement]')?.checked===false);await tv.locator('[data-rule=tvFollowMovement]').check();await tv2.waitForFunction(()=>document.querySelector('[data-rule=tvFollowMovement]')?.checked===true);await capture(tv,'step-movement-rule');await tv2.locator('[data-rule=tvFollowMovement]').uncheck();await tv.waitForFunction(()=>document.querySelector('[data-rule=tvFollowMovement]')?.checked===false);
  assert.equal(await tv.locator('.finish-settings input[type=radio]').count(),2);assert.equal(await tv.locator('.finish-settings input:checked').count(),1);assert.equal(await tv.locator('[data-rule=finishFirst]').isChecked(),true);
  await tv.locator('[data-rule=finishLast]').check();await tv2.waitForFunction(()=>document.querySelector('[data-rule=finishLast]')?.checked===true);assert.equal(await tv2.locator('[data-rule=finishFirst]').isChecked(),false);assert.equal(await tv.locator('.finish-settings input:checked').count(),1);
  await capture(tv,'finish-radios-tv');await tv.setViewportSize({width:320,height:568});await capture(tv,'finish-radios-small');await tv.setViewportSize({width:1280,height:720});
  await tv2.locator('[data-rule=finishFirst]').check();await tv.waitForFunction(()=>document.querySelector('[data-rule=finishFirst]')?.checked===true);await tv.locator('[data-rule=finishFirst]').click();assert.equal(await tv.locator('.finish-settings input:checked').count(),1);assert.equal(await tv.locator('[data-rule=finishLast]').isChecked(),false);await tv2.locator('#modal-confirm').click();
  await tv.locator('#pieces-label').click();assert.equal(await tv.locator('[data-pieces-count]').textContent(),'4');await tv.locator('[data-pieces-count]').click();assert.equal(await tv.locator('[data-pieces-count]').textContent(),'4');
  await tv.locator('[data-pieces-step="1"]').click();await tv.waitForFunction(()=>document.querySelector('[data-pieces-count]')?.value==='5');await tv.locator('#modal-title').click();assert.equal(await tv.locator('[data-pieces-count]').textContent(),'5');assert.equal(await tv.locator('[data-rule=threeSixes] option').count(),3);await capture(tv,'rules-modal');await tv.locator('#modal-confirm').click();
  for(const theme of ['classic','garden','night','halloween','christmas']){
    await tv.locator('[data-setting=theme]').selectOption(theme);
    await tv.waitForFunction(theme=>document.querySelector('#tv-preparation-board image')?.getAttribute('href')?.includes(theme),theme);
    assert.ok(await tv.evaluate(theme=>getComputedStyle(document.body).backgroundImage.includes('/backgrounds/'+theme+'.webp'),theme));
    await capture(tv,'preview-'+theme);
  }  await tv2.waitForFunction(()=>document.querySelector('[data-setting=theme]')?.value==='christmas');
  const room=[...backend.hub.rooms.values()][0],initialOrder=[...room.players.values()].filter(p=>p.ready).map(p=>p.id);
  await tv.locator('[data-action=start]').click();await tv.locator('#modal-confirm').click();await phone.locator('.parchis-board').waitFor();await capture(tv,'starting-order-tie');
  holdOrderAttempt=2;
  await tv.locator('.opening-draw[data-attempt="2"] [data-drawing="true"]').first().waitFor();assert.equal(await tv.locator('.opening-draw [data-drawing="true"]').count(),4);assert.equal(await tv.locator('.opening-draw [data-place="5"]').count(),1);assert.equal(await tv.locator('.opening-draw [data-place="6"]').count(),1);
  await Promise.all([capture(tv,'starting-order-groups-tv'),capture(phone,'starting-order-groups-mobile')]);
  holdOrderAttempt=3;
  await tv.locator('.opening-draw[data-attempt="3"] [data-drawing="true"]').first().waitFor();assert.equal(await tv.locator('.opening-draw [data-drawing="true"]').count(),2);assert.equal(await tv.locator('.opening-draw [data-place="3"]').count(),1);assert.equal(orderCalls,12);
  await phone.setViewportSize({width:320,height:568});await capture(phone,'starting-order-subgroup-small');await phone.setViewportSize({width:390,height:844});holdOrderAttempt=Infinity;await phone.locator('.die-control:not(:disabled)').waitFor();assert.deepEqual(room.match.players.map(p=>p.id),initialOrder);
  await Promise.all([tv,tv2,phone].map(p=>p.locator('.game-announcement[data-kind="turn"]:not([hidden])').waitFor()));
  const turnRevision=room.match.revision;await Promise.all([capture(tv,'large-turn-announcement'),phone.locator('.announcement-dismiss:not([hidden])').click({force:true}),tv2.locator('.announcement-dismiss:not([hidden])').click({force:true})]);
  assert.equal(await phone.locator('.game-announcement').isHidden(),true);assert.equal(await tv2.locator('.game-announcement').isHidden(),true);assert.equal(room.match.revision,turnRevision);assert.equal(room.match.die,null);
  assert.equal([...room.players.values()].find(p=>!p.bot).seat,2);assert.equal(new Set([...room.players.values()].map(p=>p.seat)).size,6);
  assert.equal(await phone.locator('[data-player-camera-follow]').isChecked(),true);await phone.locator('[data-player-camera-follow]').uncheck();
  await phone.locator('.die-control').click();
  await tv.locator('.die-control[data-value="5"]').waitFor();await tv2.locator('.die-control[data-value="5"]').waitFor();assert.equal(await phone.locator('.die-control').getAttribute('data-roll-id'),await tv.locator('.die-control').getAttribute('data-roll-id'));
  assert.equal(await tv.locator('.game-announcement').isHidden(),true);assert.equal(await tv2.locator('.game-announcement').isHidden(),true);
  assert.equal(await phone.locator('.move-preview').count(),0);assert.equal(await phone.locator('.board-piece.movable').count(),0);
  await phone.locator('.board-piece.movable').first().waitFor();assert.equal(await phone.locator('.move-preview').count(),0);const before=room.match.revision;
  await phone.locator('.move-choices [data-move]').first().tap();assert.equal(room.match.revision,before);assert.equal(await phone.locator('.move-preview').count(),1);
  const second=phone.locator('.board-piece.movable').nth(1);await second.click();assert.equal(room.match.revision,before);assert.equal(await phone.locator('.move-preview').count(),1);assert.equal(await phone.locator('.board-piece text').count(),0);await capture(phone,'selected-destination');
  const selectedPiece=await second.getAttribute('data-piece');await phone.locator(`.move-choices [data-move="${selectedPiece}"]`).tap();await phone.waitForFunction(()=>document.querySelectorAll('.board-piece.movable').length===0);assert.ok(room.match.pieces.some(p=>p.owner===[...room.players.values()].find(p=>!p.bot).id&&p.step===0));
  const entries=[...room.players.values()].filter(p=>p.ready).map(p=>({id:p.id,name:p.name,avatar:p.avatar,team:p.team,bot:Boolean(p.bot),level:p.level}));
  let fixtureRevision=100;
  const originalPieces=room.settings.pieces;room.settings={...room.settings,pieces:8};room.match=createMatch(entries,room.settings,Date.now());rollDice(room.match,{value:5,seed:42,now:Date.now()-1200});room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();
  await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);await phone.locator('.move-choices [data-move]').first().waitFor();await phone.locator('.announcement-dismiss').evaluate(button=>{if(button.getClientRects().length)button.click();});
  for(const [width,height] of [[320,568],[390,844],[768,1024]]){
    await phone.setViewportSize({width,height});await capture(phone,`portrait-move-choices-${width}`);
    const tray=await phone.locator('.move-choices').evaluate(node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,scrollWidth:node.scrollWidth,buttons:[...node.querySelectorAll('button')].map(button=>{const b=button.getBoundingClientRect();return {y:b.y,width:b.width,height:b.height,disabled:button.disabled};})};});
    assert.equal(tray.buttons.length,8);assert.ok(tray.x>=0&&tray.right<=width&&tray.bottom<=height,JSON.stringify({width,height,tray}));assert.ok(tray.buttons.every(b=>!b.disabled&&b.width>=44&&b.height>=44&&Math.abs(b.y-tray.y)<1));if(width===320)assert.ok(tray.scrollWidth>tray.width);
  }
  await phone.setViewportSize({width:320,height:568});const lastChoice=phone.locator('.move-choices [data-move]').last(),lastChoiceId=await lastChoice.getAttribute('data-move'),choiceRevision=room.match.revision;
  await lastChoice.scrollIntoViewIfNeeded();await lastChoice.tap();assert.equal(room.match.revision,choiceRevision);assert.equal(await phone.locator('.move-preview').count(),1);assert.equal(await lastChoice.getAttribute('aria-pressed'),'true');
  await lastChoice.tap();await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision!==String(r),choiceRevision);assert.equal(room.match.pieces.find(p=>p.id===lastChoiceId).step,0);assert.equal(await phone.evaluate(()=>scrollY),0);room.settings={...room.settings,pieces:originalPieces};
  await phone.setViewportSize({width:390,height:844});
  for(const boardSize of [3,4,5,6]){
    room.settings={...room.settings,board:boardSize,effects:false};room.match=createMatch(entries.slice(0,boardSize),room.settings,Date.now());room.match.deadline=Date.now()+60000;room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();
    await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);await phone.locator('.announcement-dismiss').evaluate(button=>{if(button.getClientRects().length)button.click();});
    assert.equal(await phone.locator('.board-avatar').count(),boardSize);assert.ok(await phone.locator('.board-avatar').evaluateAll(nodes=>nodes.every(node=>Number(node.getAttribute('width'))>=88&&Number(node.getAttribute('height'))>=88)));await capture(phone,`large-avatars-${boardSize}`);
  }
  const cameraBoard=phone.locator('.parchis-board'),cameraView=()=>cameraBoard.getAttribute('viewBox'),cameraRevision=room.match.revision;
  async function dieAtBoardCenter(page){
    const position=await page.evaluate(()=>{const board=document.querySelector('.parchis-board'),point=board.createSVGPoint();point.x=point.y=500;const expected=point.matrixTransform(board.getScreenCTM()),die=document.querySelector('.dice-zone').getBoundingClientRect();return {expected:{x:expected.x,y:expected.y},actual:{x:die.x+die.width/2,y:die.y+die.height/2}};});
    assert.ok(Math.abs(position.actual.x-position.expected.x)<1&&Math.abs(position.actual.y-position.expected.y)<1,JSON.stringify(position));
  }
  await dieAtBoardCenter(phone);await dieAtBoardCenter(tv);
  assert.equal(await cameraView(),'0 0 1000 1000');assert.equal(await tv.locator('.board-camera-controls').isHidden(),true);
  for(const [width,height] of [[320,568],[667,375]]){await phone.setViewportSize({width,height});await capture(phone,`camera-controls-${width}`);const controls=await phone.locator('.board-camera-controls').boundingBox();assert.ok(controls.x>=0&&controls.x+controls.width<=width&&controls.y+controls.height<=height);}
  await phone.setViewportSize({width:320,height:568});await phone.locator('[data-camera=in]').tap();await phone.locator('[data-camera=in]').tap();assert.equal(await cameraBoard.getAttribute('data-camera-zoom'),'2');await capture(phone,'camera-zoom-320');
  await dieAtBoardCenter(phone);
  const initialCamera=await cameraView(),cameraBounds=await cameraBoard.boundingBox();await phone.mouse.move(cameraBounds.x+cameraBounds.width*.2,cameraBounds.y+cameraBounds.height*.15);await phone.mouse.down();await phone.mouse.move(cameraBounds.x+cameraBounds.width*.2+35,cameraBounds.y+cameraBounds.height*.15+20,{steps:5});await phone.mouse.up();
  assert.notEqual(await cameraView(),initialCamera);assert.equal(room.match.revision,cameraRevision);assert.equal(room.match.die,null);assert.equal(await phone.locator('.move-preview').count(),0);await capture(phone,'camera-pan-320');
  await dieAtBoardCenter(phone);
  const movedCamera=await cameraView();room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);assert.equal(await cameraView(),movedCamera);
  await dieAtBoardCenter(phone);
  await phone.setViewportSize({width:390,height:844});assert.equal(await cameraView(),movedCamera);await phone.locator('[data-camera=center]').tap();assert.equal(await cameraView(),'0 0 1000 1000');
  await dieAtBoardCenter(phone);
  const touch=await phone.context().newCDPSession(phone),touchBounds=await cameraBoard.boundingBox(),touchPoints=(left,right)=>[{id:1,x:touchBounds.x+touchBounds.width*left,y:touchBounds.y+touchBounds.height*.4},{id:2,x:touchBounds.x+touchBounds.width*right,y:touchBounds.y+touchBounds.height*.4}];
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touchPoints(.3,.7)});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touchPoints(.2,.8)});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touchPoints(.15,.85)});await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();
  assert.ok(Number(await cameraBoard.getAttribute('data-camera-zoom'))>1.5);assert.equal(room.match.revision,fixtureRevision);await capture(phone,'camera-pinch-390');await phone.locator('[data-camera=center]').tap();assert.equal(await cameraView(),'0 0 1000 1000');assert.equal(await tv.locator('.parchis-board').getAttribute('viewBox'),'0 0 1000 1000');
  await dieAtBoardCenter(phone);await dieAtBoardCenter(tv);
  rollDice(room.match,{value:5,seed:42,now:Date.now()-1200});room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await phone.locator('.board-piece.movable').first().waitFor();const cameraPiece=phone.locator('.board-piece.movable').first(),cameraPieceId=await cameraPiece.getAttribute('data-piece'),pieceBounds=await cameraPiece.boundingBox();
  await phone.mouse.move(pieceBounds.x+pieceBounds.width/2,pieceBounds.y+pieceBounds.height/2);await phone.mouse.wheel(0,-350);assert.ok(Number(await cameraBoard.getAttribute('data-camera-zoom'))>1.5);
  await dieAtBoardCenter(phone);
  const enlargedPiece=await cameraPiece.boundingBox();await phone.mouse.move(enlargedPiece.x+enlargedPiece.width/2,enlargedPiece.y+enlargedPiece.height/2);await phone.mouse.down();await phone.mouse.move(enlargedPiece.x+enlargedPiece.width/2+18,enlargedPiece.y+enlargedPiece.height/2-12,{steps:4});await phone.mouse.up();assert.equal(room.match.revision,fixtureRevision);assert.equal(await phone.locator('.move-preview').count(),0);
  await cameraPiece.tap();assert.equal(room.match.revision,fixtureRevision);assert.equal(await phone.locator('.move-preview').count(),1);await capture(phone,'camera-zoom-piece-preview');
  await dieAtBoardCenter(phone);
  await cameraPiece.tap();await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision!==String(r),fixtureRevision);assert.equal(room.match.pieces.find(piece=>piece.id===cameraPieceId).step,0);await phone.locator('[data-camera=center]').tap();assert.equal(await cameraView(),'0 0 1000 1000');assert.equal(await phone.evaluate(()=>scrollY),0);
  room.match.deadline=Date.now()+60000;const quietTV=await page({width:1280,height:720},false,{reducedMotion:'reduce'});await quietTV.goto(url);await quietTV.locator('[data-role=tv]').click();await quietTV.locator('.parchis-board').waitFor();
  await phone.locator('[data-camera=in]').tap();
  const playerCamera=await cameraView();
  await tv.bringToFront();
  const captureLift=await observeLifts(tv);
  room.settings={...room.settings,tvFollowMovement:true,pieces:originalPieces};room.match=createMatch(entries,room.settings,Date.now());const stepping=room.match.pieces[0],stepEnemy=entries.find(player=>player.team!==entries[0].team),stepVictim=room.match.pieces.find(piece=>piece.owner===stepEnemy.id);stepping.step=1;
  stepVictim.step=Array.from({length:lastSafe(room.match)+1},(_,i)=>i).find(step=>cellAt(room.match,stepVictim,step)===cellAt(room.match,stepping,21));const victimCell=cellAt(room.match,stepVictim);
  room.match.sequence=fixtureRevision*100;rollDice(room.match,{value:3,seed:8,now:Date.now()-1200});room.match.steps=20;movePiece(room.match,stepping.id,Date.now()+1000);room.match.deadline=Date.now()+60000;room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);
  // Give the software renderer time to capture intermediate positions; real return timing is tested in domain.
  room.match.animation.captureDuration=1800;room.match.animation.returnAt+=1200;room.match.animation.duration+=1200;room.match.notBefore+=1200;room.match.publicData=publicView(room.match);
  const capturePath=await observeCaptureReturn(tv,stepVictim.id,boardLayout(room.settings).points.get(victimCell),boardLayout(room.settings).points.get(cellAt(room.match,stepVictim)));
  // Observe the brief capture notice concurrently with the other screens' assertions.
  const landingCapture=(async()=>{await tv.locator('.game-announcement[data-kind=capture]:not([hidden])').waitFor({timeout:15000});await capture(tv,'step-movement-capture-tv');})();
  backend.hub.emit();
  await tv.waitForFunction(()=>Number(document.querySelector('.parchis-board')?.dataset.cameraZoom)>2&&document.querySelector('.parchis-board')?.classList.contains('camera-following'));
  await captureLift(stepping.id);
  assert.equal(await cameraView(),playerCamera);assert.equal(await tv.locator('.game-announcement[data-kind=capture]').isVisible(),false);assert.equal(await phone.locator('.board-piece.movable').count(),0);
  const heldVictim=await tv.locator(`[data-piece="${stepVictim.id}"]`).evaluate(node=>{const m=node.transform.baseVal.consolidate().matrix;return {x:m.e,y:m.f};}),expectedVictim=boardLayout(room.settings).points.get(victimCell);assert.ok(Math.abs(heldVictim.x-expectedVictim.x)<1&&Math.abs(heldVictim.y-expectedVictim.y)<1);assert.equal(stepVictim.step,-1);
  await Promise.all([capture(tv,'step-movement-follow-tv'),capture(phone,'step-movement-player-camera')]);
  const originalStart=room.match.animation.startedAt;room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await tv.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);assert.equal(room.match.animation.startedAt,originalStart);assert.equal(await cameraView(),playerCamera);
  const resumed=await tv.locator(`[data-piece="${stepping.id}"]`).evaluate(node=>{const m=node.transform.baseVal.consolidate().matrix;return {x:m.e,y:m.f};}),originalPoint=boardLayout(room.settings).points.get(room.match.animation.fromCell);assert.ok(Math.hypot(resumed.x-originalPoint.x,resumed.y-originalPoint.y)>20);
  await quietTV.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);assert.equal(await quietTV.locator('.parchis-board').getAttribute('viewBox'),'0 0 1000 1000');assert.equal(await quietTV.locator('.camera-following').count(),0);await capture(quietTV,'step-movement-reduced-tv');await quietTV.close();
  await capturePath.middle();await Promise.all([capture(tv,'captured-counter-return-tv'),capture(phone,'captured-counter-return-player')]);await landingCapture;
  await tv.waitForFunction(()=>!document.querySelector('.parchis-board')?.classList.contains('camera-following'));assert.equal(await tv.locator('.parchis-board').getAttribute('viewBox'),'0 0 1000 1000');assert.equal(await cameraView(),playerCamera);await capture(tv,'step-movement-return-tv');await phone.locator('[data-camera=center]').tap();
  await capturePath.finish();
  await tv.waitForFunction(()=>document.querySelector('.game-announcement')?.hidden);
  await tv.bringToFront();
  // Record elevations so a short hop cannot be missed while Playwright receives the new state.
  const doubleLift=await observeLifts(tv);
  room.settings={...room.settings,pieces:2,doubleAlways:true};room.match=createMatch(entries,room.settings,Date.now());rollDice(room.match,{value:5,seed:8,now:Date.now()-1200});movePiece(room.match,room.match.pieces[0].id,Date.now()+1000);room.match.deadline=Date.now()+60000;const secondStepping=room.match.animation.tracks[1].pieceId;
  // Slow this two-piece fixture for screenshots; production timings are asserted by domain tests.
  for(const key of ['leadIn','stepDuration','returnDuration','captureDuration','arrivalAt','returnAt','duration'])room.match.animation[key]*=3;for(const track of room.match.animation.tracks){track.offset*=3;track.duration*=3;}room.match.notBefore=room.match.animation.startedAt+room.match.animation.duration;
  room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await tv.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);
  await doubleLift(secondStepping);await capture(tv,'step-movement-double-exit-tv');await tv.waitForFunction(()=>!document.querySelector('.parchis-board')?.classList.contains('camera-following'));assert.equal(await tv.locator('.parchis-board').getAttribute('viewBox'),'0 0 1000 1000');
  room.settings={...room.settings,tvFollowMovement:false,pieces:originalPieces,doubleAlways:false};
  const fixedLift=await observeLifts(tv);
  room.match=createMatch(entries,room.settings,Date.now());const fixedCameraPiece=room.match.pieces[0];fixedCameraPiece.step=1;rollDice(room.match,{value:6,seed:8,now:Date.now()-1200});movePiece(room.match,fixedCameraPiece.id,Date.now()+300);room.match.deadline=Date.now()+60000;room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();
  await tv.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);
  await fixedLift(fixedCameraPiece.id);
  assert.equal(await tv.locator('.parchis-board').getAttribute('viewBox'),'0 0 1000 1000');assert.equal(await tv.locator('.camera-following').count(),0);await capture(tv,'step-movement-fixed-tv');
  await tv.waitForFunction(id=>Math.abs(document.querySelector(`[data-piece="${id}"] .counter-disc`)?.transform.baseVal.consolidate()?.matrix.f||0)<.001&&document.querySelector('.play-instructions')?.textContent!=='La ficha avanza casilla a casilla…',fixedCameraPiece.id);
  assert.equal(await tv.locator('.parchis-board').getAttribute('viewBox'),'0 0 1000 1000');assert.equal(await tv.locator('.camera-following').count(),0);
  const teamExitPlayers=entries.map((player,index)=>({...player,team:index<2?1:index+1}));room.settings={...room.settings,teams:true,exitCaptureBonus:true};room.match=createMatch(teamExitPlayers,room.settings,Date.now());const teamExitPiece=room.match.pieces[0],teamExitOwn=room.match.pieces[1],teamExitAlly=room.match.pieces.find(piece=>piece.owner===teamExitPlayers[1].id),teamExitCell=cellAt(room.match,teamExitPiece,0);teamExitOwn.step=0;teamExitOwn.arrived=2;teamExitAlly.step=Array.from({length:lastSafe(room.match)+1},(_,step)=>step).find(step=>cellAt(room.match,teamExitAlly,step)===teamExitCell);teamExitAlly.arrived=1;room.match.sequence=fixtureRevision*100;
  rollDice(room.match,{value:5,seed:8,now:Date.now()-1200});room.match.deadline=Date.now()+60000;room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);
  await phone.locator('.announcement-dismiss').evaluate(button=>{if(button.getClientRects().length)button.click();});const teamExitToken=phone.locator(`[data-piece="${teamExitPiece.id}"].movable`);await teamExitToken.tap();assert.equal(await phone.locator('.move-preview').count(),1);assert.notEqual(teamExitAlly.step,-1);
  await teamExitToken.tap();await Promise.all([tv.locator('.game-announcement[data-kind=capture]:not([hidden])').waitFor(),phone.locator('.game-announcement[data-kind=capture]:not([hidden])').waitFor()]);
  assert.equal(teamExitAlly.step,-1);assert.equal(teamExitOwn.step,0);assert.equal(teamExitPiece.step,0);assert.equal(room.match.stats[teamExitPiece.owner].capturesByOwner[teamExitAlly.owner],1);assert.deepEqual(room.match.bonuses,[20]);assert.ok((await tv.locator('.game-announcement').textContent()).includes(teamExitPlayers[1].name));
  await Promise.all([capture(tv,'team-exit-capture-tv'),capture(phone,'team-exit-capture-player')]);await tv.waitForFunction(()=>document.querySelector('.game-announcement')?.hidden);fixtureRevision=room.match.revision;
  const beforePodiumSettings=room.settings;room.settings={...room.settings,finishFirst:false,finishLast:true,pieces:1};room.match=createMatch(entries,room.settings,Date.now());const arrivingPiece=room.match.pieces[0];arrivingPiece.step=goal(room.match)-1;rollDice(room.match,{value:1,seed:8,now:Date.now()-1200});movePiece(room.match,arrivingPiece.id,Date.now()+300);room.match.deadline=Date.now()+60000;room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();
  await Promise.all([tv.locator('.game-announcement[data-kind=finish]:not([hidden])').waitFor(),phone.locator('.game-announcement[data-kind=finish]:not([hidden])').waitFor()]);assert.equal(await tv.locator('.parchis-board .podium-medal[data-place="1"]').count(),1);assert.equal(await phone.locator('.game-announcement .podium-medal[data-place="1"]').count(),1);await Promise.all([capture(tv,'podium-arrival-tv'),capture(phone,'podium-arrival-player')]);await tv.waitForFunction(()=>document.querySelector('.game-announcement')?.hidden);room.settings=beforePodiumSettings;
  for(const board of (focusedStatistics?[]:[3,4,5,6]))for(const theme of ['classic','garden','night','halloween','christmas'])for(const effects of [true,false]){
    room.settings={...room.settings,board,theme,effects};room.match=createMatch(entries.slice(0,board),room.settings,Date.now());rollDice(room.match,{value:5,seed:42,now:Date.now()-1200});room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();
    await phone.waitForFunction(({theme})=>document.querySelector('#game-view')?.dataset.theme===theme,{theme});
    await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);assert.equal(await tv.locator('.move-preview').count(),0);assert.equal(await phone.locator('.move-preview').count(),0);
    // These fixtures inspect the board; turn dismissal is tested above with real clicks.
    // Dismiss atomically here so automatic expiry cannot race Playwright's stability check.
    await phone.locator('.announcement-dismiss').evaluate(button=>{if(button.getClientRects().length)button.click();});await phone.locator('.board-piece.movable').first().click();assert.equal(await phone.locator('.move-preview').count(),1);
    if(effects){await phone.waitForFunction(theme=>document.querySelector('.die-model')?.dataset.status==='ready'&&document.querySelector('.die-model')?.dataset.theme===theme&&document.querySelectorAll('.die-model canvas').length===1,theme);assert.equal(await phone.locator('.die-model canvas').count(),1);}
    for(const [width,height] of [[390,844],[667,375]]){await phone.setViewportSize({width,height});await capture(phone,`player-${board}-${theme}-${effects?'3d':'2d'}-${width}`);}
    if(theme==='classic')await capture(tv,`tv-${board}-${effects?'3d':'2d'}`);
  }
  room.settings={...room.settings,board:6,theme:'halloween',effects:false};
  room.match=createMatch(entries,room.settings,Date.now());const ownPieces=room.match.pieces.filter(p=>p.owner===entries[0].id);ownPieces[0].step=0;ownPieces[1].step=0;
  rollDice(room.match,{value:2,seed:42,now:Date.now()-1200});room.match.notBefore=Date.now()+600;room.match.bonuses=[20];room.match.phase='move';room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();
  await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);assert.equal(await phone.locator('.board-piece.movable').count(),0);await phone.locator('.board-piece.movable').first().waitFor();
  assert.equal(await phone.locator('.move-preview').count(),0);await capture(phone,'bonus-controls-after-animation');
  const rectangles=await phone.locator('.board-piece').evaluateAll((nodes,ids)=>nodes.filter(n=>ids.includes(n.dataset.piece)).map(n=>{const r=n.querySelector('.counter-body').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,r:r.width/2};}),ownPieces.slice(0,2).map(p=>p.id));
  assert.equal(rectangles.length,2);assert.ok(Math.hypot(rectangles[0].x-rectangles[1].x,rectangles[0].y-rectangles[1].y)>=rectangles[0].r+rectangles[1].r-1);await capture(phone,'two-counters-side-by-side');
  for(const [width,height] of [[320,568],[568,320],[768,1024],[1280,720],[1920,1080]]){await phone.setViewportSize({width,height});await capture(phone,`extra-${width}x${height}`);}
  await phone.locator('.statistics').click();assert.match(await phone.locator('.statistics > strong').textContent(),/Progreso de los equipos/);
  await phone.setViewportSize({width:390,height:844});
  const requests2d=[],lightTV=await page({width:1280,height:720});lightTV.on('request',r=>requests2d.push(r.url()));await lightTV.goto(url);await lightTV.locator('[data-role="tv"]').click();await lightTV.locator('.parchis-board').waitFor();
  assert.equal(requests2d.some(url=>url.includes('/vendor/three/')||url.includes('/assets/dice/')),false);assert.equal(await lightTV.locator('.die-model canvas').count(),0);await lightTV.close();
  for(const [i,p] of room.match.players.entries()){
    const stats=room.match.stats[p.id];stats.histogram=[1+i,3,2+i,4,5,2];stats.rolls=stats.histogram.reduce((a,b)=>a+b,0);stats.predictedCaptures=i+2;stats.predictionOutcomes=6*(i+2);stats.threatOpportunities=i+2;stats.capturingActions=i+1;stats.history=[0,4+i,12+i*2,10+i,25+i*3];
    stats.capturesByOwner=Object.fromEntries(room.match.players.map((other,j)=>[other.id,other.id===p.id||other.team===p.team?0:(i+j)%3]));stats.captures=Object.values(stats.capturesByOwner).reduce((sum,n)=>sum+n,0);
  }
  for(const player of room.match.players)room.match.stats[player.id].lost=room.match.players.reduce((sum,other)=>sum+room.match.stats[other.id].capturesByOwner[player.id],0);
  room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);
  if(await phone.locator('.announcement-dismiss').isVisible())await phone.locator('.announcement-dismiss').click();
  const stable=await phone.locator('.parchis-board').boundingBox();
  for(let i=0;i<6;i++){await phone.locator('.statistics').click();const rect=await phone.locator('.parchis-board').boundingBox();assert.ok(Math.abs(rect.y-stable.y)<1&&Math.abs(rect.height-stable.height)<1);assert.equal(await phone.evaluate(()=>scrollY),0);const chart=await phone.locator('.statistics').boundingBox(),instructions=await phone.locator('.play-instructions').boundingBox(),log=await phone.locator('.game-log').boundingBox();assert.ok(chart.width>=368);assert.ok(instructions.y+instructions.height<=chart.y+1);assert.ok(log.y>=chart.y+chart.height-1);await capture(phone,'statistics-full-width-'+i);}
  while(await phone.locator('.statistics > strong').textContent()!=='Progreso de la partida')await phone.locator('.statistics').click();
  const fullProgressWidth=()=>phone.locator('.progress-row').evaluateAll(rows=>{const content=rows[0].parentElement,panel=content.parentElement,style=getComputedStyle(panel),available=panel.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);return Math.abs(content.getBoundingClientRect().width-available)<1&&rows.every(row=>{const r=row.getBoundingClientRect(),bar=row.querySelector('.progress-track').getBoundingClientRect(),name=row.querySelector(':scope > span').getBoundingClientRect(),percent=row.querySelector(':scope > b').getBoundingClientRect();return Math.abs(r.width-content.clientWidth)<1&&Math.abs(bar.width-r.width)<1&&Math.abs(bar.x-r.x)<1&&bar.y>=Math.max(name.bottom,percent.bottom)&&row.scrollWidth<=row.clientWidth+1;});});
  for(const [width,height] of [[320,568],[390,844],[667,375],[768,1024]]){await phone.setViewportSize({width,height});await capture(phone,`progress-available-width-${width}`);assert.equal(await fullProgressWidth(),true);}
  await phone.locator('.statistics').click();assert.equal(await phone.locator('.statistics > strong').textContent(),'Progreso de los equipos');assert.equal(await fullProgressWidth(),true);
  while(await phone.locator('.statistics > strong').textContent()!=='Fichas comidas')await phone.locator('.statistics').click();
  const captureRows=phone.locator('.capture-stat-row');assert.equal(await captureRows.count(),6);
  for(const [i,player] of room.match.players.entries()){
    const row=captureRows.nth(i),others=room.match.players.filter(other=>other.id!==player.id);
    assert.equal(await row.locator('.capture-player .capture-counter').evaluate(node=>node.style.getPropertyValue('--counter-color')),colors[player.seat]);assert.equal(await row.locator('.capture-victim').count(),5);
    for(const [j,other] of others.entries()){const item=row.locator('.capture-victim').nth(j),count=room.match.stats[player.id].capturesByOwner[other.id];assert.equal(await item.locator('b').textContent(),String(count));assert.equal(await item.locator('.capture-counter').evaluate(node=>node.style.getPropertyValue('--counter-color')),colors[other.seat]);assert.ok((await item.getAttribute('aria-label')).includes(other.name));}
  }
  assert.ok(await phone.locator('.capture-victim.is-empty').count()>0);assert.ok(await phone.locator('.capture-victim:not(.is-empty)').count()>0);
  for(const [width,height] of [[320,568],[390,844],[667,375],[768,1024]]){
    await phone.setViewportSize({width,height});await capture(phone,`capture-counters-${width}`);
    assert.ok(await captureRows.evaluateAll(rows=>rows.every(row=>{const r=row.getBoundingClientRect();return row.scrollWidth<=row.clientWidth+1&&[...row.querySelectorAll('.capture-victim')].every(item=>{const chip=item.getBoundingClientRect();return chip.x>=r.x-1&&chip.right<=r.right+1;});})));
    if(width===768){const positions=await captureRows.evaluateAll(rows=>rows.map(row=>{const r=row.getBoundingClientRect();return {x:r.x,y:r.y};}));assert.ok(Math.abs(positions[0].y-positions[1].y)<1&&positions[1].x>positions[0].x);assert.ok(positions.some(p=>p.y>positions[0].y+1));}
    if(width===667){const tops=await captureRows.first().locator('.capture-victim').evaluateAll(items=>items.map(item=>item.getBoundingClientRect().y));assert.ok(tops.some(y=>y>tops[0]+1));}
  }
  room.match.startedAt=Date.now()-24000;room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await tv.waitForFunction(()=>document.querySelector('.statistics > strong')?.textContent==='Fichas comidas');await capture(tv,'capture-counters-tv');
  const statisticTitles=['Progreso de la partida','Progreso de los equipos','Estadísticas de los dados','Fichas comidas','Probabilidad de captura','Evolución del recorrido'];
  async function checkTVStatistics(width,height,stress=false){
    await tv.setViewportSize({width,height});
    for(const [index,title] of statisticTitles.entries()){
      room.match.startedAt=Date.now()-index*8000-1000;room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();
      await tv.waitForFunction(title=>document.querySelector('.statistics > strong')?.textContent===title&&document.querySelector('.statistics-content')?.dataset.fit==='ready',title);
      await capture(tv,`tv-all-statistics-${width}-${index}${stress?'-long':''}`);
      const fit=await tv.locator('.statistics-content').evaluate(viewport=>{
        const bounds=viewport.getBoundingClientRect(),inside=node=>{const r=node.getBoundingClientRect();return r.left>=bounds.left-1&&r.right<=bounds.right+1&&r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1;};
        const entries=viewport.querySelector('.statistics-entries'),nodes=entries.querySelectorAll(':scope > *, .capture-victim, .dice-stat-row, .chart-legend > span');
        return {scale:Number(viewport.dataset.scale),overflow:getComputedStyle(viewport).overflow,allVisible:inside(entries)&&[...nodes].every(inside),progress:entries.querySelectorAll('.progress-row').length,dice:entries.querySelectorAll('.dice-stat-row:not(.dice-stat-head)').length,captures:entries.querySelectorAll('.capture-stat-row').length,victims:entries.querySelectorAll('.capture-victim').length,probability:entries.querySelectorAll('.probability-row').length,history:entries.querySelectorAll('.progress-history polyline').length,legend:entries.querySelectorAll('.chart-legend > span').length};
      });
      assert.equal(fit.overflow,'hidden');assert.equal(fit.allVisible,true,JSON.stringify({width,height,index,stress,fit}));assert.ok(fit.scale>=.6,JSON.stringify({width,height,index,stress,fit}));
      if(index===0)assert.equal(fit.progress,6);if(index===1)assert.equal(fit.progress,new Set(room.match.players.map(player=>player.team)).size);if(index===2)assert.equal(fit.dice,6);if(index===3){assert.equal(fit.captures,6);assert.equal(fit.victims,30);}if(index===4)assert.equal(fit.probability,6);if(index===5){assert.equal(fit.history,6);assert.equal(fit.legend,6);}
    }
  }
  for(const [width,height] of [[960,540],[1280,720],[1920,1080]])await checkTVStatistics(width,height);
  for(const [i,player] of room.match.players.entries()){
    player.name='Nombre largo de jugador para la TV '+(i+1);const stats=room.match.stats[player.id];stats.histogram=Array(6).fill(99999);stats.rolls=599994;stats.predictedCaptures=1000000;stats.predictionOutcomes=6000000;stats.capturingActions=999999;stats.threatOpportunities=3000000;stats.capturesByOwner=Object.fromEntries(room.match.players.map(other=>[other.id,other.id===player.id?0:9999]));stats.captures=49995;stats.lost=49995;
  }
  await checkTVStatistics(1280,720,true);
  for(const [width,height] of [[320,568],[390,844],[768,1024],[667,375]]){
    await phone.setViewportSize({width,height});room.match=createMatch(entries,room.settings,Date.now());room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();
    await phone.locator('.game-announcement[data-kind=turn]:not([hidden])').waitFor();
    const location=await phone.evaluate(()=>{const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};};return {board:rect('.parchis-board'),view:rect('.game-view'),notice:rect('.game-announcement')};});
    const target=width<height?location.board:location.view;assert.ok(Math.abs(location.notice.x-target.x)<2&&Math.abs(location.notice.y-target.y)<2,JSON.stringify({width,height,location}));
    const tvLocation=await tv.evaluate(()=>{const n=document.querySelector('.game-announcement').getBoundingClientRect(),v=document.querySelector('.game-view').getBoundingClientRect();return Math.abs(n.x+n.width/2-v.x-v.width/2)<2&&Math.abs(n.y+n.height/2-v.y-v.height/2)<2;});assert.equal(tvLocation,true);
    await Promise.all([capture(phone,`turn-position-${width}`),...(width===320?[capture(tv,'turn-position-tv')]:[])]);await phone.locator('.announcement-dismiss').evaluate(button=>button.click());
  }
  await phone.setViewportSize({width:390,height:844});
  room.match=createMatch(entries,room.settings,Date.now());const attacker=room.match.pieces[0],enemy=entries.find(p=>p.team!==entries[0].team),victim=room.match.pieces.find(p=>p.owner===enemy.id);attacker.step=1;
  victim.step=Array.from({length:lastSafe(room.match)+1},(_,i)=>i).find(step=>cellAt(room.match,victim,step)===cellAt(room.match,attacker,3));
  rollDice(room.match,{value:2,seed:8,now:Date.now()-1200});movePiece(room.match,attacker.id,Date.now());assert.equal(room.match.lastEvent?.kind,'capture');room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();
  await Promise.all([phone,tv].map(p=>p.locator('.game-announcement[data-kind="capture"]:not([hidden])').waitFor({timeout:4000})));assert.equal(await phone.locator('.game-announcement span').textContent(),entries[0].name+' ha comido una ficha a '+enemy.name);await capture(phone,'large-capture-announcement');
  await phone.waitForFunction(()=>document.querySelector('.game-announcement')?.hidden);await tv.waitForFunction(()=>document.querySelector('.game-announcement')?.hidden);
  room.match=createMatch(entries,room.settings,Date.now());const end=goal(room.match),almost=room.match.pieces.filter(p=>p.owner===entries[0].id);almost.forEach(p=>p.step=end);almost[0].step--;
  room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);
  while(!(await phone.locator('.statistics > strong').textContent()).includes('Progreso de la partida'))await phone.locator('.statistics').click();
  const expectedProgress=String(Math.round((almost.length*(end+1)-1)/(almost.length*(end+1))*10000)/100);
  assert.equal(await phone.locator('.progress-row').first().locator('[role=progressbar]').getAttribute('aria-valuenow'),expectedProgress);assert.match(await phone.locator('.progress-row b').first().textContent(),/^99,\d{2}\s?%$/);await capture(phone,'progress-before-last-goal');
  almost[0].step=end;room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await phone.waitForFunction(()=>document.querySelector('.progress-row [role=progressbar]')?.getAttribute('aria-valuenow')==='100');
  await capture(phone,'progress-all-finished');
  room.match.players[0].name='W'.repeat(40);room.match.revision=++fixtureRevision;room.match.publicData=publicView(room.match);backend.hub.emit();await phone.waitForFunction(r=>document.querySelector('#game-view')?.dataset.revision===String(r),fixtureRevision);
  const labels=await phone.locator('.board-player-label').evaluateAll(nodes=>nodes.map(n=>({name:n.getAttribute('aria-label'),ink:getComputedStyle(n.querySelector('text')).fill,paper:getComputedStyle(n.querySelector('rect')).fill,fits:n.querySelector('text').getComputedTextLength()<=Number(n.querySelector('rect').getAttribute('width'))-12})));
  assert.equal(labels.length,6);assert.ok(labels.every(l=>l.fits));assert.equal(labels[0].name,'W'.repeat(40));assert.equal(labels[0].ink,'rgb(16, 44, 59)');await capture(phone,'readable-player-names-mobile');await capture(tv,'readable-player-names-tv');
  for(const [board,count] of [[3,3],[4,4],[5,5],[6,6],[6,2]]){
    const participants=entries.slice(0,count),ids=participants.map(p=>p.id),label=count===board?String(board):`${board}-players-${count}`;room.phase='playing';room.result=null;room.settings={...room.settings,board,pieces:1,teams:true,finishFirst:false,finishLast:true};for(const player of room.players.values()){player.playing=ids.includes(player.id);if(player.playing)player.team=ids.indexOf(player.id)%2+1;}room.match=createMatch(participants.map((p,i)=>({...p,team:i%2+1})),room.settings,Date.now());
    for(let i=0;i<participants.length-1;i++){const g=room.match,p=g.pieces.find(p=>p.owner===g.players[g.turn].id);p.step=goal(g)-1;rollDice(g,{value:1,seed:8,now:g.notBefore});movePiece(g,p.id,g.notBefore);}room.match.publicData=publicView(room.match);backend.hub.complete(room.id,room.match.result,room.roundId);
    await tv.waitForFunction(n=>document.querySelectorAll('[data-result-player]').length===n,count);await phone.waitForFunction(n=>document.querySelectorAll('[data-result-player]').length===n,count);assert.equal(await tv.locator('.result-players .podium-medal').count(),count);assert.equal(await phone.locator('.round-points').count(),count);assert.match(await tv.locator('.results-heading h1').textContent(),/Equipo ganador/);
    for(const [width,height] of [[1280,720],[960,540]]){await tv.setViewportSize({width,height});await assertResultsFit(tv,true);await capture(tv,`team-results-${label}-tv-${width}`);}
    for(const [width,height] of [[320,568],[390,844],[667,375]]){await phone.setViewportSize({width,height});await assertResultsFit(phone,false);await phone.locator('[data-result-player]').last().scrollIntoViewIfNeeded();await phone.locator('.result-players').evaluate(node=>node.scrollTop=0);await capture(phone,`team-results-${label}-player-${width}`);}
    const points=room.match.result.scores;for(const player of participants){assert.equal(await tv.locator(`[data-result-player="${player.id}"] .round-points`).textContent(),`+${points[player.id]} ${points[player.id]===1?'punto':'puntos'} esta partida`);for(const page of [tv,phone]){const star=page.locator(`[data-result-player="${player.id}"] .win-counter`),total=room.players.get(player.id).score;assert.equal((await star.textContent()).trim(),String(total));assert.equal(await star.locator('[data-icon="star"]').count(),1);assert.equal(await star.getAttribute('aria-label'),`${total} ${total===1?'punto acumulado':'puntos acumulados'}`);}}
  }
  await tv.locator('[data-action=restart]:not(:disabled)').waitFor();
  await phone.close();await tv.waitForFunction(()=>document.querySelector('[data-action=restart]')?.disabled);await capture(tv,'restart-without-human-blocked');
  assert.deepEqual(errors,[]);await writeFile('/artifacts/parchis/browser-report.json',JSON.stringify({ok:true,mode:focusedStatistics?'statistics':'full',report,errors},null,2));console.log(JSON.stringify({ok:true,mode:focusedStatistics?'statistics':'full',screenshots:report.length}));
}catch(error){console.error(JSON.stringify({errors,event:[...backend.hub.rooms.values()][0]?.match?.lastEvent}));for(const c of contexts)for(const p of c.pages()){console.error(await p.locator('.game-announcement').evaluateAll(nodes=>nodes.map(n=>({hidden:n.hidden,kind:n.dataset.kind,text:n.textContent,phase:document.querySelector('#game-view')?.dataset.gamePhase}))));}throw error;}finally{await Promise.all(contexts.map(c=>c.close()));await browser.close();for(const socket of proxy.clients)socket.close();proxy.close();server.close();backend.close();}








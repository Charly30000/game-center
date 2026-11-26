import http from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {serveFile} from '../../../server/static.mjs';
import {defaults} from '../domain/settings.mjs';
import {createMatch,rollDice,movePiece,publicView,legalMoves} from '../domain/engine.mjs';
import {createViews} from '../public/views.js';
import {boardLayout} from '../public/board-layout.js';
import {pieceLayout} from '../public/piece-layout.js';

const {chromium}=createRequire('/qa/package.json')('playwright'),config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
const views=createViews(config),index=await readFile(new URL('../public/index.html',import.meta.url),'utf8'),errors=[],report=[];
let revision=0;
function snapshot({board=4,pieces=2,moving=false,selecting=false,penalty=false,role='player',tvFollowMovement=false,owner=0}={}){
  const players=Array.from({length:board},(_,i)=>({id:`p${i}`,name:`Jugador ${i+1}`,seat:i,team:i+1,avatar:i})),settings={...defaults,board,pieces,effects:false,tvFollowMovement},g=createMatch(players,settings,Date.now());
  if(selecting)rollDice(g,{value:5,seed:1,now:Date.now()-1200});
  if(penalty){const piece=g.pieces[0];piece.step=1;g.sixes=2;g.lastDie=piece.id;rollDice(g,{value:6,seed:1,now:Date.now()-1100});
    // Extend this return only in QA to record the path and capture all three screens.
    for(const key of ['leadIn','stepDuration','returnDuration','captureDuration','arrivalAt','returnAt','duration'])g.animation[key]*=3;
    for(const track of g.animation.tracks){track.offset*=3;track.duration*=3;}g.animation.startedAt=Date.now()+300;g.notBefore=g.animation.startedAt+g.animation.duration;g.turnStartedAt=g.notBefore;
  }
  if(moving){g.turn=owner;const piece=g.pieces.find(p=>p.owner===players[owner].id);piece.step=1;rollDice(g,{value:6,seed:1,now:Date.now()-1200});movePiece(g,piece.id,Date.now());
    // Lengthen only this visual fixture so toggles can be tested during the same movement.
    for(const key of ['leadIn','stepDuration','returnDuration','captureDuration','arrivalAt','returnAt','duration'])g.animation[key]*=4;
    for(const track of g.animation.tracks){track.offset*=4;track.duration*=4;}g.animation.startedAt=Date.now()-g.animation.leadIn-300;g.notBefore=g.animation.startedAt+g.animation.duration;
  }
  g.revision=++revision;
  return {role,roundId:'camera-qa',room:{id:'qa',name:'Pruebas'},settings,serverNow:Date.now(),game:publicView(g),me:{...players[0],privateData:{legalMoves:selecting?legalMoves(g):[]}}};
}
const initial=snapshot(),server=http.createServer((req,res)=>{
  const path=new URL(req.url,'http://qa').pathname;
  if(path==='/games/parchis/'){
    const script=`import {createGameView} from './game-view.js';const actions=[];const view=createGameView(document.querySelector('#game-view'),{action:async(...args)=>actions.push(args)});view.update(${JSON.stringify(initial)});window.cameraQA={actions,update:state=>view.update(state)};`;
    const html=index.replace('<script type="module" src="./app.js"></script>',`<script type="module">${script}</script>`).replace('<body>','<body data-parchis-theme="classic">').replace(/<main id="app">.*?<\/main>/,`<main id="app" data-screen="playing">${views.playing(initial)}</main>`);
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html);
  }
  if(path.startsWith('/games/parchis/'))return serveFile(res,'games/parchis/public',path.slice(15));
  if(path.startsWith('/vendor/three/'))return serveFile(res,'/node_modules/three/build',path.split('/').at(-1));
  if(path.startsWith('/shared/'))return serveFile(res,'public/shared',path.slice(8));
  if(path.startsWith('/fonts/fredoka/'))return serveFile(res,'/node_modules/@fontsource/fredoka/files',path.slice(15));
  if(path.startsWith('/fonts/space-mono/'))return serveFile(res,'/node_modules/@fontsource/space-mono/files',path.slice(18));
  res.writeHead(404).end();
});
server.listen(0,'127.0.0.1');await once(server,'listening');const url=`http://127.0.0.1:${server.address().port}/games/parchis/`;
const browser=await chromium.launch({args:['--no-sandbox']}),contexts=[];
async function page(options={}){const context=await browser.newContext({viewport:{width:390,height:844},...options});contexts.push(context);const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});await page.goto(url);await page.waitForFunction(()=>window.cameraQA);return page;}
const update=(page,state)=>page.evaluate(state=>window.cameraQA.update(state),state);
async function capture(page,label){
  await page.evaluate(()=>document.querySelector('.announcement-dismiss:not([hidden])')?.click());
  const fit=await page.evaluate(()=>{const controls=document.querySelector('.board-camera-controls').getBoundingClientRect(),choices=document.querySelector('.move-choices').getBoundingClientRect(),check=document.querySelector('.player-camera-follow').getBoundingClientRect();return {width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight,controls:{x:controls.x,right:controls.right,bottom:controls.bottom},choices:choices.bottom,check:{height:check.height,width:check.width}};});
  assert.equal(fit.overflow,false);if(await page.locator('.board-camera-controls').isVisible()){assert.ok(fit.controls.x>=0&&fit.controls.right<=fit.width&&fit.controls.bottom<=fit.height,JSON.stringify(fit));assert.ok(fit.check.width>=44&&fit.check.height>=44);assert.ok(fit.choices<=fit.height);}
  await page.screenshot({path:`/artifacts/parchis/${label}.png`});report.push({label,...fit});
}
try{
  await mkdir('/artifacts/parchis',{recursive:true});const phone=await page({isMobile:true,hasTouch:true}),other=await page(),tv=await page({viewport:{width:1280,height:720}}),check=phone.locator('[data-player-camera-follow]');
  assert.equal(await check.isChecked(),true);await phone.locator('[data-camera=in]').click();await phone.locator('[data-camera=in]').click();
  const manual=await phone.locator('.parchis-board').getAttribute('viewBox');assert.notEqual(manual,'0 0 1000 1000');
  await update(phone,snapshot({moving:true,owner:1}));await phone.waitForFunction(()=>document.querySelector('.parchis-board').classList.contains('camera-following'));
  assert.equal(await phone.locator('[data-camera=in]').isDisabled(),true);await capture(phone,'player-follow-on');
  await check.uncheck();assert.equal(await phone.locator('.parchis-board').getAttribute('viewBox'),manual);assert.equal(await phone.locator('.camera-following').count(),0);await capture(phone,'player-follow-off-during-move');
  await check.check();await phone.waitForFunction(()=>document.querySelector('.camera-following'));await check.uncheck();assert.equal(await phone.locator('.parchis-board').getAttribute('viewBox'),manual);
  assert.equal(await other.locator('[data-player-camera-follow]').isChecked(),true);
  await update(tv,snapshot({role:'tv',moving:true}));assert.equal(await tv.locator('.board-camera-controls').isHidden(),true);assert.equal(await tv.locator('.camera-following').count(),0);
  await update(tv,snapshot({role:'tv',moving:true,tvFollowMovement:true}));await tv.waitForFunction(()=>document.querySelector('.camera-following'));
  await phone.reload();await phone.waitForFunction(()=>window.cameraQA);assert.equal(await check.isChecked(),false);await check.check();await phone.reload();await phone.waitForFunction(()=>window.cameraQA);assert.equal(await check.isChecked(),true);
  for(const board of [3,4,5,6])for(const [width,height] of [[320,568],[667,375]]){
    await phone.setViewportSize({width,height});await update(phone,snapshot({board,moving:true,owner:1}));await phone.waitForFunction(()=>Number(document.querySelector('.parchis-board').dataset.cameraZoom)>2);
    await capture(phone,`player-follow-${board}-${width}`);await check.uncheck();await phone.locator('[data-camera=center]').click({force:true});await phone.locator('[data-camera=in]').click();
    assert.equal(await phone.locator('.parchis-board').getAttribute('data-camera-zoom'),'1.5');await check.check();
  }
  for(const [width,height] of [[390,844],[768,1024],[1280,720]]){await phone.setViewportSize({width,height});await update(phone,snapshot());await capture(phone,`player-follow-controls-${width}`);}
  for(const [width,height] of [[320,568],[667,375]]){
    await phone.setViewportSize({width,height});await update(phone,snapshot({pieces:8,selecting:true}));assert.equal(await phone.locator('.move-choices button:not(:disabled)').count(),8);
    await phone.locator('.move-choices button').last().scrollIntoViewIfNeeded();await capture(phone,`player-follow-move-choices-${width}`);
    const instructions=await phone.evaluate(()=>{const text=document.querySelector('.play-instructions').getBoundingClientRect(),stats=document.querySelector('.statistics').getBoundingClientRect();return {width:text.width,gap:stats.top-text.bottom};});assert.ok(instructions.width>200&&instructions.gap>=0&&instructions.gap<15,JSON.stringify(instructions));
  }
  await phone.setViewportSize({width:390,height:844});await phone.locator('[data-camera=center]').click();await update(phone,snapshot({moving:true}));await phone.waitForFunction(()=>document.querySelector('.camera-following'));await phone.waitForFunction(()=>!document.querySelector('.camera-following'),{},{timeout:20000});assert.equal(await phone.locator('.parchis-board').getAttribute('viewBox'),'0 0 1000 1000');await capture(phone,'player-follow-finished');
  const reduced=await page({reducedMotion:'reduce'});await update(reduced,snapshot({moving:true}));assert.equal(await reduced.locator('[data-player-camera-follow]').isChecked(),true);assert.equal(await reduced.locator('.camera-following').count(),0);await capture(reduced,'player-follow-reduced-motion');
  const penalty=snapshot({board:6,penalty:true,tvFollowMovement:true}),pieceId=penalty.game.animation.pieceId,layout=boardLayout(penalty.settings),before=pieceLayout(penalty.game.animation.beforePieces,penalty.settings,layout).get(pieceId),after=pieceLayout(penalty.game.pieces,penalty.settings,layout).get(pieceId);
  await phone.evaluate(({pieceId,before,after})=>{window.penaltyTrace={middle:0,deviation:0};window.penaltyObserver=new MutationObserver(records=>{for(const {target:node} of records)if(node.dataset?.piece===pieceId){const m=node.transform.baseVal.getItem(0).matrix,dx=after.x-before.x,dy=after.y-before.y,t=((m.e-before.x)*dx+(m.f-before.y)*dy)/(dx*dx+dy*dy);if(t>.02&&t<.98){window.penaltyTrace.middle++;window.penaltyTrace.deviation=Math.max(window.penaltyTrace.deviation,Math.abs((m.e-before.x)*dy-(m.f-before.y)*dx)/Math.hypot(dx,dy));}}});window.penaltyObserver.observe(document.querySelector('.parchis-board'),{subtree:true,attributes:true,attributeFilter:['transform']});},{pieceId,before,after});
  await other.locator('[data-player-camera-follow]').uncheck();await Promise.all([update(phone,penalty),update(other,penalty),update(tv,{...penalty,role:'tv'})]);
  await phone.waitForFunction(()=>window.penaltyTrace.middle>0);assert.equal(await phone.locator('.camera-following').count(),1);assert.equal(await tv.locator('.camera-following').count(),1);assert.equal(await other.locator('.camera-following').count(),0);
  await Promise.all([capture(phone,'three-sixes-return-player'),capture(tv,'three-sixes-return-tv'),capture(other,'three-sixes-return-fixed-camera')]);
  await phone.waitForFunction(()=>!document.querySelector('.camera-following'));
  const trace=await phone.evaluate(()=>{window.penaltyObserver.disconnect();return window.penaltyTrace;});assert.ok(trace.middle>0&&trace.deviation<.01,JSON.stringify(trace));
  const destination=await phone.locator(`[data-piece="${pieceId}"]`).evaluate(node=>{const m=node.transform.baseVal.getItem(0).matrix;return {x:m.e,y:m.f};});assert.ok(Math.hypot(destination.x-after.x,destination.y-after.y)<.01);await capture(phone,'three-sixes-return-finished');
  for(const page of [phone,other,tv,reduced])assert.equal(await page.evaluate(()=>window.cameraQA.actions.length),0);
  assert.deepEqual(errors,[]);await writeFile('/artifacts/parchis/player-camera-browser-report.json',JSON.stringify({ok:true,report,errors},null,2));console.log(JSON.stringify({ok:true,screenshots:report.length}));
}finally{await Promise.all(contexts.map(c=>c.close()));await browser.close();server.close();}

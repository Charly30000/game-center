import http from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {WebSocket,WebSocketServer} from 'ws';
import {serveFile} from '../../../server/static.mjs';
import {createGameServer} from '../transport/server.mjs';
import {createRules} from '../domain/game.mjs';
import {createMatch,rollDice,movePiece,publicView,cellAt,lastSafe,goal} from '../domain/engine.mjs';
const {chromium}=createRequire('/qa/package.json')('playwright'),config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8')),manifest=JSON.parse(await readFile(new URL('../public/assets/audio/manifest.json',import.meta.url),'utf8'));
const backend=createGameServer(config),rules=createRules({die:()=>5}),errors=[],contexts=[],report=[];
backend.hub.rules={...rules,start({players,settings}){const g=createMatch([...players].sort((a,b)=>Number(a.bot)-Number(b.bot)),settings,Date.now());g.publicData=publicView(g);return g;},tick(args){if(args.room.match.rollReveal||args.room.match.pendingResult)return rules.tick(args);return null;}};
backend.listen(0,'127.0.0.1');await once(backend,'listening');
const server=http.createServer((req,res)=>{const path=new URL(req.url,'http://qa').pathname;
  if(path.startsWith('/games/parchis/'))return serveFile(res,'games/parchis/public',path.slice(15)||'index.html');
  if(path.startsWith('/vendor/three/addons/'))return serveFile(res,'/node_modules/three/examples/jsm',path.slice(21));
  if(path.startsWith('/vendor/three/'))return serveFile(res,'/node_modules/three/build',path.split('/').at(-1));
  if(path.startsWith('/shared/'))return serveFile(res,'public/shared',path.slice(8));
  if(path.startsWith('/fonts/fredoka/'))return serveFile(res,'/node_modules/@fontsource/fredoka/files',path.slice(15));
  if(path.startsWith('/fonts/space-mono/'))return serveFile(res,'/node_modules/@fontsource/space-mono/files',path.slice(18));
  if(path==='/api/connection'){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{}');}res.writeHead(404).end();
});
let delayTVRoll=0;
const proxy=new WebSocketServer({noServer:true});server.on('upgrade',(req,socket,head)=>proxy.handleUpgrade(req,socket,head,client=>{
  const upstream=new WebSocket(`ws://127.0.0.1:${backend.address().port}/socket`),queue=[];let role;
  client.on('message',data=>{const message=JSON.parse(data.toString());if(message.type==='hello')role=message.payload.role;upstream.readyState===1?upstream.send(data,{binary:false}):queue.push(data);});
  upstream.on('open',()=>queue.forEach(data=>upstream.send(data,{binary:false})));
  upstream.on('message',data=>{const message=JSON.parse(data.toString()),deliver=()=>{if(client.readyState===1)client.send(data,{binary:false});};if(delayTVRoll&&role==='tv'&&message.game?.phase==='rolling')setTimeout(deliver,delayTVRoll);else deliver();});
  upstream.on('error',()=>client.close());upstream.on('close',()=>client.close());client.on('close',()=>upstream.close());client.on('error',()=>{});
}));
server.listen(0,'127.0.0.1');await once(server,'listening');
const room=[...backend.hub.rooms.values()][0],url=`http://127.0.0.1:${server.address().port}/games/parchis/?room=${room.id}`,browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function page(viewport){const context=await browser.newContext({viewport});contexts.push(context);const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});await page.addInitScript(sounds=>{
  const names=new WeakMap(),byHash=new Map(Object.entries(sounds).map(([name,data])=>[data.sha256,name])),decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
  window.soundStarts=[];window.soundStops=[];
  AudioContext.prototype.decodeAudioData=function(bytes){const copy=bytes.slice(0);return decode.call(this,bytes).then(async buffer=>{const digest=await crypto.subtle.digest('SHA-256',copy),hash=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');names.set(buffer,byHash.get(hash));return buffer;});};
  AudioBufferSourceNode.prototype.start=function(...args){const data=this.buffer.getChannelData(0),offset=args[1]||0,first=Math.floor(offset*this.buffer.sampleRate);let power=0;for(let i=first;i<data.length;i++)power+=data[i]*data[i];window.soundStarts.push({name:names.get(this.buffer),duration:this.buffer.duration,offset,segmentRms:Math.sqrt(power/Math.max(1,data.length-first)),at:performance.now()});return start.apply(this,args);};
  AudioBufferSourceNode.prototype.stop=function(...args){window.soundStops.push(names.get(this.buffer));return stop.apply(this,args);};
},manifest.sounds);await page.goto(url);return page;}
const count=(page,name)=>page.evaluate(name=>window.soundStarts.filter(s=>s.name===name).length,name);
async function heard(page,name,previous=0){await page.waitForFunction(({name,previous})=>window.soundStarts.filter(s=>s.name===name).length>previous,{name,previous});}
async function capture(page,label){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const fit=await page.evaluate(()=>{const b=document.querySelector('#sound-toggle').getBoundingClientRect();return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,overflow:document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight,button:{x:b.x,right:b.right,y:b.y,bottom:b.bottom}};});await page.screenshot({path:`/artifacts/parchis/${label}.png`});assert.equal(fit.overflow,false,JSON.stringify(fit));assert.ok(fit.button.x>=0&&fit.button.right<=fit.width);report.push({label,...fit});}
try{
  await mkdir('/artifacts/parchis',{recursive:true});const tv=await page({width:1280,height:720});await tv.goto(url.split('?')[0]);await tv.locator(`[data-room="${room.id}"]`).click();await tv.locator('[data-role=tv]').waitFor();assert.deepEqual(await tv.evaluate(()=>window.soundStarts),[]);await tv.locator('[data-role=tv]').click();
  const a=await page({width:390,height:844}),b=await page({width:390,height:844});
  for(const [page,name] of [[a,'Ana'],[b,'Luis']]){await page.locator('[data-role=player]').click();if(name==='Luis'){await page.locator('#player-name').fill('Ana');await page.locator('#profile button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('nombre'));assert.deepEqual(await page.evaluate(()=>window.soundStarts),[]);}await page.locator('#player-name').fill(name);await page.locator('#profile button[type=submit]').click();await page.locator('.seat-board').waitFor();assert.deepEqual(await page.evaluate(()=>window.soundStarts),[]);}
  backend.hub.addBot(room);room.settings.effects=false;backend.hub.emit();await tv.locator('[data-action=start]').click();for(const page of [tv,a,b])assert.deepEqual(await page.evaluate(()=>window.soundStarts),[]);await tv.locator('#modal-confirm').click();await a.locator('.die-control').waitFor();
  await a.locator('.announcement-dismiss').evaluate(button=>{if(!button.hidden)button.click();});delayTVRoll=750;await a.locator('.die-control').click();await heard(a,'dice');await heard(tv,'dice');await heard(b,'dice');assert.ok(await tv.evaluate(()=>{const sound=window.soundStarts.find(sound=>sound.name==='dice');return sound.offset>.1&&sound.segmentRms>.02;}));delayTVRoll=0;
  await a.locator('.move-choices button:not(:disabled)').first().waitFor();const beforePreview=await a.evaluate(()=>window.soundStarts.length);await a.locator('.move-choices button').first().click();await a.locator('.move-preview').waitFor();assert.equal(await a.evaluate(()=>window.soundStarts.length),beforePreview);await a.locator('.move-choices button').nth(1).click();assert.equal(await a.evaluate(()=>window.soundStarts.length),beforePreview);await a.locator('.move-choices button').nth(1).click();await heard(a,'step');await heard(tv,'step');await heard(b,'step');
  const entries=room.match.players.map(p=>({...p})),aId=entries[0].id,bId=entries[1].id;let revision=100;
  function publish(g){g.revision=++revision;g.publicData=publicView(g);room.match=g;room.phase='playing';room.result=null;backend.hub.emit();}
  const captureGame=createMatch(entries,room.settings,Date.now()),attacker=captureGame.pieces.find(p=>p.owner===aId),victim=captureGame.pieces.find(p=>p.owner===bId);attacker.step=1;victim.step=Array.from({length:lastSafe(captureGame)+1},(_,i)=>i).find(i=>cellAt(captureGame,victim,i)===cellAt(captureGame,attacker,3));rollDice(captureGame,{value:2,seed:1,now:Date.now()-1200});movePiece(captureGame,attacker.id,Date.now()+250);publish(captureGame);
  await heard(a,'capture');await heard(b,'captured');await heard(tv,'capture');assert.equal(await count(a,'captured'),0);assert.equal(await count(b,'capture'),0);
  const penalty=createMatch(entries,room.settings,Date.now()),penalized=penalty.pieces.find(p=>p.owner===aId);penalized.step=1;penalty.sixes=2;penalty.lastDie=penalized.id;rollDice(penalty,{value:6,seed:1,now:Date.now()-1100});publish(penalty);await heard(a,'home');await heard(tv,'home');await heard(b,'home');
  const goalGame=createMatch(entries,room.settings,Date.now()),finisher=goalGame.pieces.find(p=>p.owner===aId);finisher.step=goal(goalGame)-1;rollDice(goalGame,{value:1,seed:1,now:Date.now()-1200});movePiece(goalGame,finisher.id,Date.now()+250);publish(goalGame);await heard(a,'goal');await heard(tv,'goal');await heard(b,'goal');
  await capture(a,'audio-player');await capture(tv,'audio-tv');await a.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen();});await a.setViewportSize({width:320,height:568});await capture(a,'audio-player-320');
  const ownGoals=await count(a,'goal'),tvGoals=await count(tv,'goal');await a.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  const hiddenGoal=createMatch(entries,room.settings,Date.now()),hiddenPiece=hiddenGoal.pieces.find(p=>p.owner===aId);hiddenPiece.step=goal(hiddenGoal)-1;rollDice(hiddenGoal,{value:1,seed:1,now:Date.now()-1200});movePiece(hiddenGoal,hiddenPiece.id,Date.now()+250);publish(hiddenGoal);await heard(tv,'goal',tvGoals);assert.equal(await count(a,'goal'),ownGoals);
  await a.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});backend.hub.emit();assert.equal(await count(a,'goal'),ownGoals);
  backend.hub.complete(room.id,{winners:[aId],scores:Object.fromEntries(entries.map(p=>[p.id,p.id===aId?1:0]))},room.roundId);await heard(a,'victory');await heard(b,'defeat');await heard(tv,'victory');
  for(const [page,name] of [[a,'victory'],[b,'defeat']]){const sound=await page.evaluate(name=>window.soundStarts.find(s=>s.name===name),name);assert.ok(Math.abs(sound.duration-manifest.sounds[name].duration)<.001);}
  const victoryCount=await count(a,'victory');backend.hub.emit();assert.equal(await count(a,'victory'),victoryCount);await a.locator('#sound-toggle').click();assert.equal(await a.locator('#sound-toggle').getAttribute('aria-pressed'),'false');assert.ok((await a.evaluate(()=>window.soundStops)).includes('victory'));await capture(a,'audio-muted-results');
  await a.reload();await a.locator('.results-heading').waitFor();assert.equal(await a.locator('#sound-toggle').getAttribute('aria-pressed'),'false');assert.equal(await count(a,'victory'),0);await a.locator('#sound-toggle').click();backend.hub.emit();assert.equal(await count(a,'victory'),0);
  await a.setViewportSize({width:667,height:375});await capture(a,'audio-player-landscape');
  assert.deepEqual(errors,[]);const played={tv:await tv.evaluate(()=>window.soundStarts),winner:await a.evaluate(()=>window.soundStarts),loser:await b.evaluate(()=>window.soundStarts)};await writeFile('/artifacts/parchis/audio-browser-report.json',JSON.stringify({ok:true,report,played,errors},null,2));console.log(JSON.stringify({ok:true,screenshots:report.length}));
}finally{await Promise.all(contexts.map(c=>c.close()));await browser.close();for(const socket of proxy.clients)socket.close();proxy.close();server.close();backend.close();}

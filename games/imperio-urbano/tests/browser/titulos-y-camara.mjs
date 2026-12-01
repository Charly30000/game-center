import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {personalView,publicView} from '../../domain/presentation.mjs';
import {planMotion} from '../../public/motion-timeline.js';
import {assertBoardGeometry,openFixture} from './fixture.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const captures=process.env.CAPTURES||'/captures';
await mkdir(captures,{recursive:true});
const fixture=await openFixture(71);
const browser=await chromium.launch();

try{
  const {hub}=fixture,[room]=hub.rooms.values();
  hub.connect('tv-fixture',{role:'tv',roomId:room.id});
  const [marina]=['Marina','Bruno'].map((name,avatar)=>{
    const client='player-'+avatar;
    const session=hub.connect(client,{role:'player',roomId:room.id});
    hub.action(client,'profile',{name,avatar});
    return session;
  });
  hub.action('tv-fixture','start',{roundId:room.roundId});
  const match=room.match,engine=match.engine;
  const owner=engine.players.find(player=>player.id===marina.playerId);
  const neighbor=engine.players.find(player=>player!==owner);
  engine.deeds[1]={owner:owner.id,level:2,mortgaged:false};
  engine.deeds[3]={owner:owner.id,level:2,mortgaged:false};
  engine.deeds[6]={owner:owner.id,level:0,mortgaged:true};
  for(const id of [9,11,19,21,29,31,39])engine.deeds[id].owner=neighbor.id;
  match.publicData=publicView(engine);
  match.privateData=Object.fromEntries(engine.players.map(player=>[player.id,personalView(engine,player)]));

  const context=await browser.newContext({viewport:{width:393,height:873},hasTouch:true,isMobile:true});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({key,token})=>{if(!localStorage.getItem(key))localStorage.setItem(key,token);},{
    key:'imperio-urbano.session.'+room.id,token:marina.token,
  });
  await page.goto(fixture.url+'?room='+room.id);
  const board=page.locator('.iu-map-surface'),viewport=page.locator('.iu-map-scroll');
  await board.waitFor();
  if(engine.turnId===owner.id)await page.getByRole('button',{name:'Cerrar dados'}).click();
  assert.equal(await board.locator('.iu-board-ownership .iu-lot-owner').count(),10);
  await assertBoardGeometry(board);
  assert.equal(await board.locator('[data-map-tile="6"] .iu-mortgage-icon').count(),1);
  assert(await board.locator('.iu-lot-owner').first().evaluate(element=>element.offsetWidth>15));
  await viewport.scrollIntoViewIfNeeded();

  const gestures=await context.newCDPSession(page);
  const rect=await viewport.boundingBox();
  const x=rect.x+rect.width/2,y=rect.y+Math.min(rect.height/2,120);
  const points=(a,b)=>[{id:1,x:a,y},{id:2,x:b,y}];
  await gestures.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(x-28,x+28)});
  await gestures.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(x-65,x+65)});
  await gestures.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(x-83,x+83)});
  await gestures.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>parseFloat(document.querySelector('.iu-map-surface').style.width)>200);
  const before=await viewport.evaluate(element=>element.scrollLeft);
  await gestures.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:3,x,y}]});
  await gestures.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:3,x:x-45,y}]});
  await gestures.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:3,x:x-65,y}]});
  await gestures.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(previous=>document.querySelector('.iu-map-scroll').scrollLeft>previous+20,before);
  assert.equal(await page.locator('.iu-title-card').count(),0,'Arrastrar el plano no abre una propiedad');
  await page.getByRole('button',{name:'Centrar plano'}).click();
  assert.equal(await board.evaluate(element=>element.style.width),'100%');
  await viewport.screenshot({path:join(captures,'propietarios-interior-movil.png')});
  await page.getByRole('button',{name:'Ampliar plano'}).click();
  neighbor.position=12;
  match.publicData=publicView(engine);
  match.motion=planMotion([{type:'move',actor:neighbor.id,from:6,to:12,steps:6,seq:101}],hub.now());
  hub.emit(room.id);
  await viewport.and(page.locator('.iu-camera-following')).waitFor();
  await viewport.and(page.locator('.iu-camera-following')).waitFor({state:'detached'});
  assert.equal(await board.evaluate(element=>element.style.width),'200%');
  match.motion=null;
  const follow=page.getByRole('checkbox',{name:'Seguir ficha'});
  assert.equal(await follow.isChecked(),true);
  await follow.uncheck();
  await page.reload();await board.waitFor();
  assert.equal(await follow.isChecked(),false);
  if(engine.turnId===owner.id)await page.getByRole('button',{name:'Cerrar dados'}).click();
  await page.getByRole('button',{name:'Títulos',exact:true}).click();
  const titles=page.locator('button.iu-deed-stamp');
  assert.equal(await titles.count(),3);
  await titles.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  await page.screenshot({path:join(captures,'titulos-tarjetas-movil.png')});
  await titles.filter({hasText:'Calle del Torno'}).click();
  const rent=page.locator('[data-current-rent]');
  assert.equal(await rent.count(),1);
  assert.match(await rent.innerText(),/Con 2 casas/);
  assert.match(await rent.innerText(),/30/);
  await rent.scrollIntoViewIfNeeded();
  await page.screenshot({path:join(captures,'titulo-alquiler-vigente.png')});
  await page.locator('.iu-back').click();
  await titles.filter({hasText:'Muelle Azul'}).click();
  await page.getByText('Propiedad hipotecada',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-current-rent]').count(),0);
  await page.screenshot({path:join(captures,'titulo-hipotecado-movil.png')});
  assert.deepEqual(errors,[]);
  console.log('Cámara: pellizco, arrastre, centrado y preferencia. Títulos: tarjetas, alquiler vigente, hipoteca y marcas en el plano.');
}finally{
  await browser.close();await fixture.close();
}

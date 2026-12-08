import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {personalView,publicView} from '../../domain/presentation.mjs';
import {openFixture} from './fixture.mjs';

const {chromium} = createRequire('/qa/package.json')('playwright');
const captures = process.env.CAPTURES || '/captures';
await mkdir(captures,{recursive:true});
const fixture = await openFixture(9);
const browser = await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const errors = [];

try {
  const {hub} = fixture;
  const [room] = hub.rooms.values();
  hub.connect('fixture-tv',{role:'tv',roomId:room.id});
  const players = ['Rocío','Mateo'].map((name,index) => {
    const socket = 'fixture-'+index;
    const credentials = hub.connect(socket,{role:'player',roomId:room.id});
    hub.action(socket,'profile',{name,avatar:index});
    return credentials;
  });
  hub.action('fixture-tv','start',{roundId:room.roundId});
  const game = room.match.engine;
  const turn = game.players.find(player=>player.id===game.turnId);
  function publish(){
    room.match.motion=null;
    game.revision++;
    room.match.publicData = publicView(game);
    room.match.tvData = {...room.match.tvData,...room.match.publicData,events:game.events};
    room.match.privateData = Object.fromEntries(game.players.map(p => [p.id,personalView(game,p)]));
    hub.emit(room.id);
  }
  turn.position = 39;
  publish();

  async function screen(viewport,credentials,latency=0) {
    const page = await browser.newPage({viewport});
    page.setDefaultTimeout(9000);
    page.on('pageerror',error=>errors.push(error.message));
    if(credentials)await page.addInitScript(({key,token})=>{
      if(!localStorage.getItem(key))localStorage.setItem(key,token);
    },{key:'imperio-urbano.session.'+room.id,token:credentials.token});
    if(latency)await page.addInitScript(ms=>{
      const NativeSocket=window.WebSocket;
      const originalNow=Date.now;
      Date.now=()=>originalNow()+120000;
      window.WebSocket=class extends NativeSocket {
        set onmessage(handler){
          super.onmessage=event=>{
            const message=JSON.parse(event.data);
            if(message.type==='state'&&message.game?.motion)setTimeout(()=>handler(event),ms);
            else handler(event);
          };
        }
      };
    },latency);
    await page.goto(fixture.url+'?room='+room.id);
    return page;
  }
  const tv = await screen({width:1920,height:1080});
  await tv.locator('[data-role="tv"]').click();
  await tv.locator('[data-flat]').click();
  const mobile = await screen({width:390,height:844},players.find(p=>p.playerId===turn.id),650);
  const findToken = page => page.locator('[data-board-token="'+turn.id+'"]');
  async function at(page,tile) {
    const marker = findToken(page);
    try {
      await marker.and(page.locator('[data-board-position="'+tile+'"]')).waitFor();
    } catch (error) {
      const seen = await marker.getAttribute('data-board-position');
      throw new Error(`Se esperaba casilla ${tile} en ${page.viewportSize().width}px; se vio ${seen}; errores: ${errors.join(' / ')}`,{cause:error});
    }
  }
  async function roll(){
    await mobile.locator('[data-iu="throw-dice"]').click();
  }
  for(const page of [tv,mobile]){
    const marker = findToken(page);
    await marker.waitFor();
    assert.equal(await marker.textContent(),'');
    assert.equal(await marker.locator('img').getAttribute('src'),'./assets/city/tokens/'+turn.token+'.webp');
    assert.equal(await page.locator('[data-board-token]').count(),2);
    await at(page,39);
  }
  const dice = [1,2];
  game.random = () => dice.shift() ?? 0;
  const started = performance.now();
  await roll();
  const result=page=>page.locator('.iu-rolling-dice:visible output').filter({hasText:/^2 \+ 3 = 5$/}).waitFor();
  await Promise.all([tv,mobile].map(result));
  const stamps=await Promise.all([tv,mobile].map(async page=>{
    await at(page,0);
    return page.evaluate(()=>performance.timeOrigin+performance.now());
  }));
  assert(Math.abs(stamps[0]-stamps[1])<160,'TV y móvil deben entrar en la primera casilla a la vez');
  assert.equal(turn.position,4);
  await Promise.all([tv,mobile].map(page=>at(page,2)));
  await tv.screenshot({path:join(captures,'movimiento-tv-2d.png')});
  await mobile.screenshot({path:join(captures,'movimiento-movil-2d.png')});
  await Promise.all([tv,mobile].map(page=>at(page,4)));
  assert(performance.now()-started>=1800,'Cinco pasos deben permanecer visibles durante unos dos segundos');

  await tv.emulateMedia({reducedMotion:'reduce'});
  turn.position=24;game.phase='roll';game.tradeWindow++;publish();
  const jailDice = [1,3];
  game.random = () => jailDice.shift() ?? 0;
  await Promise.all([tv,mobile].map(page=>at(page,24)));
  await roll();
  assert.equal(turn.position,10);
  assert.equal(turn.jailed,true);
  await Promise.all([at(tv,24),at(mobile,25)]);
  await mobile.reload();
  await mobile.locator('.iu-board-tokens').waitFor();
  await Promise.all([at(tv,10),at(mobile,10)]);
  assert.equal(await tv.locator('[data-moving]').count(),0);
  assert.equal(await mobile.locator('[data-moving]').count(),0);

  turn.position=0;turn.jailed=false;game.phase='roll';game.tradeWindow++;
  game.decks.chest=['chest-rebate',...game.decks.chest.filter(id=>id!=='chest-rebate')];
  game.random=()=>0;publish();
  const cashBefore=turn.cash;
  await roll();
  const card=page=>page.getByRole('dialog',{name:'Carta de la ciudad'});
  await Promise.all([tv,mobile].map(async page=>{
    await card(page).getByRole('heading',{name:'Devolución del impuesto local'}).waitFor();
    await card(page).getByText('Cobra 200 ¤ de la banca.',{exact:true}).waitFor();
    assert.equal(await card(page).locator('.iu-action-card').count(),1);
    await page.locator(`[data-balance-id="${turn.id}"] .iu-cash-delta`).getByText('+200 ¤',{exact:true}).waitFor();
  }));
  assert.equal(turn.cash,cashBefore+200);
  await tv.screenshot({path:join(captures,'carta-tv.png')});
  await card(tv).waitFor({state:'hidden'});

  for(const [id,title,amount,expectedCards] of [
    ['chance-fine','Multa de estacionamiento',15,1],
    ['chance-repair','Reforma de fachadas',50,2],
  ]){
    if(id==='chance-repair'){
      for(const tile of [1,3])Object.assign(game.deeds[tile],{owner:turn.id,level:1});
      game.bank.houses-=2;
    }
    turn.position=4;game.phase='roll';game.tradeWindow++;
    game.decks.chance=[id,...game.decks.chance.filter(entry=>entry!==id)];
    const dice=[0,1];game.random=()=>dice.shift()??0;publish();
    const previousCash=turn.cash;
    await roll();
    await Promise.all([tv,mobile].map(async page=>{
      await card(page).getByRole('heading',{name:title,exact:true}).waitFor();
      assert.equal(await card(page).locator('.iu-action-card').count(),expectedCards);
      if(expectedCards===2)await card(page).getByText(`${turn.name} paga 50 ¤ a la banca.`,{exact:true}).waitFor();
    }));
    assert.equal(turn.cash,previousCash-amount);
    await card(tv).waitFor({state:'hidden'});
  }
  await tv.emulateMedia({reducedMotion:'no-preference'});
  await tv.setViewportSize({width:960,height:600});
  await tv.bringToFront();
  await tv.locator('[data-flat]').click();
  const canvas=tv.locator('.has-scene canvas');
  await canvas.waitFor();
  turn.position=39;game.phase='roll';game.tradeWindow++;
  const sameDice=[1,2];game.random=()=>sameDice.shift()??0;publish();
  await at(mobile,39);await roll();
  await result(mobile);
  const move=room.match.motion.clips.find(clip=>clip.type==='move');
  const frame=await tv.waitForFunction(()=>{
    const tile=document.querySelector('.has-scene canvas')?.dataset.motionTile;
    return tile===undefined?false:{tile,seenAt:Date.now()};
  }).then(handle=>handle.jsonValue()).catch(error=>{throw new Error(errors.join(' / ')||'No se dibujó un fotograma durante el movimiento 3D',{cause:error});});
  const expected=([39,0,1,2,3])[Math.min(4,Math.floor((frame.seenAt-move.at)/440))];
  const distance=Math.abs(([39,0,1,2,3]).indexOf(Number(frame.tile))-([39,0,1,2,3]).indexOf(expected));
  assert(distance<=1,'El fotograma 3D debe corresponder al avance del horario, con margen de un fotograma');
  await Promise.all([at(mobile,4),tv.locator('canvas[data-motion-tile]').waitFor({state:'detached'})]);
  assert.deepEqual(errors,[]);
  console.log('TV y móvil sincronizados con 650 ms de retraso y reloj local desajustado. Verificados dados, cruce por salida, guardia, recarga y carta.');
} finally {
  await browser.close();
  await fixture.close();
}

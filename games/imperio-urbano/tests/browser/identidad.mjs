import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {openFixture} from './fixture.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const output=(process.env.CAPTURES||'/captures')+'/identidad';
await mkdir(output,{recursive:true});

const fixture=await openFixture();
const browser=await chromium.launch({headless:true});
const room=[...fixture.hub.rooms.values()][0];
const errors=[];

async function device(width,height){
  const page=await browser.newPage({viewport:{width,height}});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',res=>{if(res.status()>=400)errors.push(res.status()+' '+res.url());});
  await page.goto(fixture.url);
  await page.locator('[data-screen=rooms] .harbour-logo').waitFor();
  return page;
}

async function verifyLayout(page,selector){
  await page.waitForFunction(query=>{
    const elements=[...document.querySelectorAll(query)];
    return elements.length>0&&elements.every(element=>{
      const r=element.getBoundingClientRect();
      return r.width>0&&r.height>0&&r.top>=0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
    });
  },selector,{timeout:5000});
}

async function verifyArtwork(page,selector){
  await page.locator(selector).evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  await verifyLayout(page,selector);
}

const capture=(page,name)=>page.screenshot({path:output+'/'+name+'.png'});
async function player(page,name,avatar){
  await page.locator('[data-role=player]').click();
  await page.locator('#player-name').fill(name);
  if(avatar!==undefined)await page.locator(`[data-avatar="${avatar}"]`).click();
  await page.locator('#profile button[type=submit]').click();
  await page.locator('[data-screen=waiting]').waitFor();
}

try{
  const tv=await device(1920,1080);
  const winner=await device(390,844);
  const loser=await device(320,568);
  await verifyArtwork(tv,'.harbour-logo');
  await capture(tv,'salas-1080');
  const cover=await tv.goto(fixture.url+'assets/cover.svg');
  assert.equal(cover.status(),200);
  await capture(tv,'portada');
  await tv.goto(fixture.url);
  for(const [page,label] of [[tv,'1080'],[winner,'movil-390'],[loser,'movil-320']]){
    await page.locator('[data-room="'+room.id+'"]').click();
    await page.locator('[data-screen=roles] .device-card').first().waitFor();
    await verifyLayout(page,'.device-card');
    await verifyArtwork(page,'.device-card > img');
    await capture(page,'dispositivo-'+label);
  }
  await loser.setViewportSize({width:568,height:320});
  await verifyLayout(loser,'.device-card');
  await capture(loser,'dispositivo-horizontal');
  await loser.setViewportSize({width:320,height:568});
  await tv.locator('[data-role=tv]').click();
  await tv.locator('#effects').uncheck();
  await player(winner,'Marina',0);
  await winner.locator('[data-piece="7"]').click();
  await winner.locator('[data-piece="7"][aria-pressed=true]').waitFor();
  await capture(winner,'elegir-pieza');
  const lobbyBots=tv.locator('.roster .player-card').filter({has:tv.locator('.bot-label')});
  assert.equal(await lobbyBots.count(),0);
  assert.equal(await tv.locator('[data-action=start]').isDisabled(),true);
  await tv.locator('[data-plus]').click();
  await tv.locator('.stepper output').filter({hasText:/^1$/}).waitFor();
  await tv.locator('[data-plus]').click();
  await lobbyBots.nth(1).waitFor();
  assert.deepEqual(await lobbyBots.locator('.player-name').allTextContents(),['CPU 1','CPU 2']);
  await verifyArtwork(tv,'.roster .player-card .avatar');
  await capture(tv,'sala-bots-1080');
  await tv.setViewportSize({width:390,height:844});
  await verifyLayout(tv,'.roster, .rules');
  await capture(tv,'sala-bots-movil');
  await tv.setViewportSize({width:1920,height:1080});
  await tv.locator('[data-minus]').click();
  await tv.locator('.stepper output').filter({hasText:/^1$/}).waitFor();
  await tv.locator('[data-minus]').click();
  await tv.locator('.stepper output').filter({hasText:/^0$/}).waitFor();
  await player(loser,'Nico',0);
  await loser.locator('[data-piece="7"]:disabled').getByText('Marina').waitFor();
  await loser.locator('[data-piece="1"]').click();
  await loser.locator('[data-piece="1"][aria-pressed=true]').waitFor();
  await capture(loser,'personaje-reservado');
  await lobbyBots.first().waitFor({state:'detached'});
  await tv.locator('[data-action=start]').click();
  await tv.locator('#modal-confirm').click();
  await tv.locator('[data-screen=playing]').waitFor();
  await tv.locator('.iu-order-draw:visible').waitFor();
  await tv.locator('.iu-order-draw').getByText(/Orden de salida/).waitFor();
  assert.equal(await tv.locator('.iu-order-draw button').count(),0);
  await capture(tv,'sorteo-del-puerto');
  const victor=[...room.players.values()].find(p=>p.name==='Marina');
  assert.equal(room.match.publicData.players.find(p=>p.id===victor.id).token,7);
  assert.equal(room.match.publicData.players.find(p=>p.name==='Nico').token,1);
  fixture.hub.complete(room.id,{winners:[victor.id],scores:{[victor.id]:1}},room.roundId);

  for(const [page,outcome,label] of [[tv,'winner','tv'],[winner,'winner','movil'],[loser,'loser','movil']]){
    await page.locator('.results-heading.'+outcome).waitFor();
    await verifyArtwork(page,'.result-art');
    await verifyLayout(page,'.result-copy, .results-actions');
    const art=await page.locator('.result-art').getAttribute('src');
    assert(art.endsWith(outcome==='winner'?'/victoria.webp':'/derrota.webp'));
    assert.equal(await page.locator('.result-players .winner-card .player-name').textContent(),'Marina');
    assert.equal(await page.locator('.result-players .player-card').count(),2);
    await capture(page,outcome+'-'+label);
  }
  await loser.setViewportSize({width:568,height:320});
  await verifyLayout(loser,'.result-copy, .results-actions, .result-players .player-card');
  await capture(loser,'derrota-horizontal');
  await tv.locator('[data-action=restart]').click();
  await tv.locator('[data-screen=playing]').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Identidad validada en TV 1080p y tres ventanas móviles. Portada, roles, victoria, derrota y revancha correctos.');
}finally{
  await browser.close();
  await fixture.close();
}

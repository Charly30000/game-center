import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {openFixture} from './fixture.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const output=(process.env.CAPTURES||'/captures')+'/identidad';
await mkdir(output,{recursive:true});

const fixture=await openFixture();
const browser=await chromium.launch({headless:true,ignoreDefaultArgs:['--hide-scrollbars']});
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

async function verifyDeviceToolbar(page){
  await verifyLayout(page,'.device-toolbar h1, .room-controls [data-room-count], .room-controls button, .device-card');
  const aligned=await page.locator('.device-toolbar').evaluate(toolbar=>{
    const middle=selector=>{
      const {top,height}=toolbar.querySelector(selector).getBoundingClientRect();
      return top+height/2;
    };
    const title=middle('h1');
    return ['[data-room-count]','[data-action=close-room]'].every(selector=>Math.abs(middle(selector)-title)<2);
  });
  assert(aligned,'El contador y Cerrar sala deben quedar en la línea del título');
}

async function verifyTurnRoster(){
  const {hub}=fixture;
  const crowded=hub.makeNumberedRoom();
  hub.connect('roster-admin',{role:'tv',roomId:crowded.id});
  hub.connect('roster-player',{role:'player',roomId:crowded.id});
  hub.action('roster-player','profile',{name:'Participante de prueba',avatar:0});
  hub.action('roster-admin','settings',{roundId:crowded.roundId,botCount:7,effects:false});
  hub.action('roster-admin','start',{roundId:crowded.roundId});
  crowded.nextDecision=Number.MAX_SAFE_INTEGER;
  const game=crowded.match.tvData;
  game.turn=2;
  const page=await device(568,320);
  await page.locator('[data-room="'+crowded.id+'"]').click();
  await page.locator('[data-role=tv]').click();
  const roster=page.locator('.iu-tv-roster');
  await roster.waitFor();
  assert.equal(await roster.locator('.iu-tv-player').count(),8);
  async function reveal(index){
    game.turnId=game.players[index].id;game.turn++;
    hub.emit(crowded.id);
    await page.waitForFunction(id=>{
      const list=document.querySelector('.iu-tv-roster'),active=list.querySelector('[aria-current=true]');
      if(active?.dataset.playerId!==id)return false;
      const viewport=list.getBoundingClientRect(),row=active.getBoundingClientRect();
      return row.top>=viewport.top-.5&&row.bottom<=viewport.bottom+.5;
    },game.turnId);
    return roster.evaluate(list=>list.scrollTop);
  }
  for(const [width,height] of [[568,320],[320,480]]){
    await page.setViewportSize({width,height});
    const spacing=await roster.evaluate(list=>{
      const bounds=[...list.children].map(row=>row.getBoundingClientRect());
      const distinct=bounds.every((a,index)=>bounds.slice(index+1).every(b=>
        Math.min(a.right,b.right)<=Math.max(a.left,b.left)+.5||Math.min(a.bottom,b.bottom)<=Math.max(a.top,b.top)+.5
      ));
      const activity=list.parentNode.querySelector('.iu-chronicle h3').getBoundingClientRect();
      const dice=list.parentNode.querySelector('.iu-tv-dice').getBoundingClientRect();
      const separatePanels=!dice.height||!activity.height||activity.bottom<dice.top;
      return {scrollable:list.scrollHeight>list.clientHeight,distinct,separatePanels,thin:getComputedStyle(list).scrollbarWidth==='thin'};
    });
    assert.deepEqual(spacing,{scrollable:true,distinct:true,separatePanels:true,thin:true});
    assert.equal(await reveal(0),0);
    assert(await reveal(7)>0,'La lista debe bajar hasta la última fila');
    await capture(page,`orden-de-juego-${width}x${height}`);
    assert.equal(await reveal(0),0,'La lista debe volver arriba cuando vuelve el primer turno');
  }
  await reveal(7);
  await roster.evaluate(list=>{list.scrollTop=0;});
  game.players[7].name='Nombre actualizado';
  hub.emit(crowded.id);
  await roster.getByText('Nombre actualizado',{exact:true}).waitFor();
  assert.equal(await roster.evaluate(list=>list.scrollTop),0,'Actualizar el mismo turno debe respetar el desplazamiento manual');
  await page.close();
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
    await verifyDeviceToolbar(page);
    await verifyArtwork(page,'.device-card > img');
    await capture(page,'dispositivo-'+label);
  }
  await loser.setViewportSize({width:568,height:320});
  await verifyDeviceToolbar(loser);
  await loser.getByRole('button',{name:'Cerrar sala'}).click();
  await loser.getByRole('heading',{name:'¿Cerrar la sala?'}).waitFor();
  await loser.locator('#modal-cancel').click();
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
  await verifyTurnRoster();
  assert.deepEqual(errors,[]);
  console.log('Identidad y selector validados en TV 1080p y móviles. Orden de juego con ocho filas, desplazamiento por turnos y scroll manual verificados.');
}finally{
  await browser.close();
  await fixture.close();
}

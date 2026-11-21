import assert from 'node:assert/strict';
import {createDeck} from '../domain/cards.mjs';
import {publish} from '../domain/game.mjs';

export async function verifyCounters(page){
  const result=await page.evaluate(()=>{
    const rect=node=>{const r=node.getBoundingClientRect();return {text:node.textContent,x:r.x,y:r.y,right:r.right,bottom:r.bottom};};
    return {labels:[...document.querySelectorAll('.fc-stock-count,.fc-recycles,.fc-discard-count')].filter(node=>node.getBoundingClientRect().height>0).map(rect),seats:[...document.querySelectorAll('.fc-seat')].map(rect)};
  });
  const overlap=(a,b)=>a.x<b.right-.5&&b.x<a.right-.5&&a.y<b.bottom-.5&&b.y<a.bottom-.5;
  assert.ok(result.labels.length===0||result.labels.length===3,'Se muestran todos los contadores o se prioriza la mesa compacta');
  if(result.labels.length)assert.ok(result.labels[0].bottom<=result.labels[1].y+1,'Restablecimientos debajo del mazo');
  for(const [i,label]of result.labels.entries()){
    for(const other of result.labels.slice(i+1))assert.ok(!overlap(label,other),JSON.stringify({message:'Contadores solapados',label,other}));
    for(const seat of result.seats){if(overlap(label,seat))await page.screenshot({path:'/artifacts/four-colors/contador-solapado.png'});assert.ok(!overlap(label,seat),JSON.stringify({message:'Contador detrás de un asiento',label,seat}));}
  }
}

export async function verifySeats(tv){
  await tv.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const {geometry,area}=await tv.evaluate(()=>{
    const rect=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    return {geometry:[...document.querySelectorAll('.fc-seat')].map(rect),area:rect(document.querySelector('.fc-arena'))};
  });
  assert.equal(geometry.length,10);
  for(let i=0;i<geometry.length;i++){
    const a=geometry[i];assert.ok(a.x>=area.x-1&&a.right<=area.x+area.width+1&&a.y>=area.y-1&&a.bottom<=area.y+area.height+1,'Asiento dentro del tablero');
    for(const b of geometry.slice(i+1))assert.ok(a.right<=b.x||b.right<=a.x||a.bottom<=b.y||b.bottom<=a.y,'Asientos sin solaparse');
  }
  assert.ok(Math.max(...geometry.map(r=>r.y))-Math.min(...geometry.map(r=>r.y))>area.height*.6);
  assert.equal(await tv.locator('.fc-seat[aria-current=true]').count(),1);
  assert.equal(await tv.locator('.fc-clock').count(),0);
  assert.ok(await tv.locator('.fc-stock').isDisabled());assert.equal(await tv.locator('.fc-stock.can-draw').count(),0);
}

export async function verifyMobileSeats(phone){
  await phone.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const result=await phone.evaluate(()=>{
    const rect=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    return {seats:[...document.querySelectorAll('.fc-seat')].map(node=>({id:node.dataset.seat,mine:node.classList.contains('is-me'),...rect(node)})),area:rect(document.querySelector('.fc-arena'))};
  });
  const {seats,area}=result,mine=seats.find(seat=>seat.mine);assert.ok(mine);assert.ok(Math.abs(mine.x+mine.width/2-(area.x+area.width/2))<1,'Tu asiento centrado abajo');
  for(let i=0;i<seats.length;i++){
    const a=seats[i];assert.ok(a.x>=area.x-1&&a.right<=area.right+1&&a.y>=area.y-1&&a.bottom<=area.bottom+1,JSON.stringify({message:'Asiento móvil fuera del tablero',a,area}));
    if(!a.mine)assert.ok(a.y+a.height/2<mine.y+mine.height/2-1,'Tu asiento es el inferior');
    for(const b of seats.slice(i+1))assert.ok(a.right<=b.x+.5||b.right<=a.x+.5||a.bottom<=b.y+.5||b.bottom<=a.y+.5,JSON.stringify({message:'Asientos móviles solapados',a,b,area}));
  }
  const angle=seat=>Math.atan2(seat.y+seat.height/2-(area.y+area.height/2),seat.x+seat.width/2-(area.x+area.width/2));
  const rotation=seats.reduce((sum,seat,index)=>sum+(angle(seats[(index+1)%seats.length])-angle(seat)+Math.PI*2)%(Math.PI*2),0);
  assert.ok(Math.abs(rotation-Math.PI*2)<.01,'El orden visual conserva una vuelta horaria completa');
  return result;
}

export async function verifyRotatedPerspectives(browser,base,snap){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),page=await context.newPage();
  await page.route('**/app.js',route=>route.fulfill({contentType:'application/javascript',body:''}));
  try{
    await page.goto(base);
    await page.evaluate(async()=>{
      const {restorePlayerFullscreen}=await import('/games/four-colors/orientation.js');window.__orientationLocks=[];
      screen.orientation.lock=async mode=>{window.__orientationLocks.push(mode);};
      const button=document.querySelector('#fullscreen');button.hidden=false;button.onclick=()=>restorePlayerFullscreen();
      document.querySelector('#game-title').textContent='4 Colors';
      document.querySelector('#app').innerHTML='<div class="toolbar"><h1>4 Colors</h1></div><section id="game-view" class="game-view"></section>';
    });
    await page.locator('#fullscreen').click();await page.waitForFunction(()=>Boolean(document.fullscreenElement));
    for(const [width,height]of [[390,844],[844,390]]){
      await page.setViewportSize({width,height});
      assert.ok(await page.evaluate(()=>Boolean(document.fullscreenElement)),'Mantiene pantalla completa al girar');
      for(const count of [2,4,6,7,10])for(let own=0;own<count;own++){
        await page.evaluate(async({count,own})=>{
          const {createGameView}=await import('/games/four-colors/game-view.js');window.__perspectiveView?.dispose();
          const players=Array.from({length:count},(_,i)=>({id:`p${i}`,name:`Persona ${i+1}`,avatar:i,online:true,playing:true}));
          const cards=[{id:'c1',color:'red',value:'1',face:'red-1'},{id:'c2',color:'blue',value:'2',face:'blue-2'}];
          const state={role:'player',phase:'playing',players,me:{...players[own],privateData:{hand:cards,playable:[]}},settings:{effects:false,colorChoice:'manual'},
            game:{revision:1,order:players.map(p=>p.id),turnId:players[(own+1)%count].id,color:'red',direction:own%2?-1:1,pendingDraw:0,drawn:false,catchable:null,deckCount:70,recycleCount:3,counts:Object.fromEntries(players.map(p=>[p.id,7])),pile:[{id:'c10',color:'red',value:'5',face:'red-5'}],lastEvent:{kind:'start'}}};
          window.__perspectiveView=createGameView(document.querySelector('#game-view'),{action:async()=>true});window.__perspectiveView.update(state);
        },{count,own});
        await verifyMobileSeats(page);await verifyCounters(page);
        if(count===10&&own===5)await snap(page,`movil-pantalla-completa-${width}x${height}`);
      }
    }
    assert.deepEqual(await page.evaluate(()=>window.__orientationLocks),[],'Girar en pantalla completa no pide un nuevo bloqueo');
    await page.evaluate(()=>window.__perspectiveView.dispose());
    return {cases:58,fullscreen:true,orientationLocks:[]};
  }finally{await context.close();}
}

export async function verifyDiscardModels(page){
  const faces=[...new Set(createDeck().map(card=>card.face)),'back'];
  const result=await page.evaluate(async faces=>{
    const THREE=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
    const {createDiscardStack}=await import('/games/four-colors/discard-stack.js'),{frameCards}=await import('/games/four-colors/scene-framing.js'),loader=new GLTFLoader();
    const models=await Promise.all(faces.map(face=>loader.loadAsync(`/games/four-colors/assets/models/${face}.glb`)));
    let minGap=Infinity,maxThickness=0;
    for(let offset=0;offset<faces.length;offset++){
      const selected=Array.from({length:8},(_,i)=>models[(offset+i)%models.length]);
      const stack=createDiscardStack(selected,selected.map((_,i)=>({id:`c${offset*8+i}`})));stack.updateMatrixWorld(true);
      let previous=-Infinity;
      for(const card of stack.children){const box=new THREE.Box3().setFromObject(card);if(box.min.y<=previous)throw new Error('Cartas 3D interpenetradas');if(Number.isFinite(previous))minGap=Math.min(minGap,box.min.y-previous);previous=box.max.y;maxThickness=Math.max(maxThickness,box.max.y-box.min.y);}
      const bounds=new THREE.Box3().setFromObject(stack);
      for(const aspect of [.5,.67,1,1.5,2]){
        const camera=new THREE.OrthographicCamera(-2,2,2,-2,.1,30);camera.position.set(1.1,8,4);frameCards(camera,bounds,aspect);
        for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
          const point=new THREE.Vector3(x,y,z).project(camera);if(Math.abs(point.x)>.881||Math.abs(point.y)>.881)throw Error('El encuadre móvil recorta el descarte');
          const landing=new THREE.Vector3(x,y+.18,z).project(camera);if(Math.abs(landing.x)>1||Math.abs(landing.y)>1)throw Error('La animación móvil sale del encuadre');
        }
      }
    }
    for(const model of models)model.scene.traverse(node=>{node.geometry?.dispose();for(const mat of Array.isArray(node.material)?node.material:node.material?[node.material]:[])mat.dispose();});
    return {models:models.length,stacks:faces.length,cards:faces.length*8,framedStacks:faces.length*5,minGap,maxThickness};
  },faces);
  assert.ok(result.minGap>.011);return result;
}

export async function verifyTablePlay({tv,phone,hub,room,snap,simulateUpdate}){
  const originalTick=hub.tick;hub.tick=()=>{};
  const [human,bot]=room.match.order;
  function scenario(hands){
    const match=room.match,deck=createDeck(),get=face=>{const index=deck.findIndex(card=>card.face===face);assert.ok(index>=0,face);return deck.splice(index,1)[0];};
    match.discard=[get('red-5')];match.privateData=Object.fromEntries(match.order.map((id,i)=>[id,{hand:hands[i].map(get)}]));
    Object.assign(match,{deck,turn:0,direction:1,color:'red',pendingDraw:0,pendingKind:null,drawnId:null,awaitingPass:false,catchable:null,finished:false,stalled:0,totalDiscarded:1,recycleCount:0,handStats:Object.fromEntries(match.order.map((id,index)=>[id,{cardsReceived:hands[index].length,maxHandSize:hands[index].length}])),lastEvent:{kind:'start'}});
    match.settings.stackMode='mixed';match.revision++;publish(match);hub.syncHands(room);hub.emit();return match;
  }
  async function ready(match){await phone.waitForFunction(revision=>document.querySelector('.fc-game')?.dataset.revision===String(revision),match.revision);}
  const rectCenter=r=>({x:r.x+r.width/2,y:r.y+r.height/2});
  async function drag(face,{outside=false,touch=false}={}){
    const card=room.match.privateData[human].hand.find(card=>card.face===face),button=phone.locator(`[data-card="${card.id}"]`);
    await button.scrollIntoViewIfNeeded();const from=rectCenter(await button.boundingBox()),table=await phone.locator('.fc-table').boundingBox();
    const to=outside?{x:from.x+12,y:phone.viewportSize().height-3}:rectCenter(table);
    if(touch){
      const session=await phone.context().newCDPSession(phone);
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
      await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[to]});assert.equal(await phone.locator('.fc-drag-ghost').count(),1);
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await session.detach();
    }else{
      await phone.mouse.move(from.x,from.y);await phone.mouse.down();await phone.mouse.move(to.x,to.y,{steps:12});assert.equal(await phone.locator('.fc-drag-ghost').count(),1);
      if(!outside)assert.equal(await phone.locator('.fc-table.is-drop-ready').count(),1);
      await phone.mouse.up();
    }
  }
  function serverPlay(id,face,color){
    const match=room.match,card=match.privateData[id].hand.find(card=>card.face===face);
    const result=hub.rules.action({room,player:room.players.get(id),role:'player',type:'play',payload:{cardId:card.id,color,announce:true,revision:match.revision}});
    hub.syncHands(room);if(result)hub.complete(room.id,result,room.roundId);else hub.emit();
  }
  const flights=page=>page.evaluate(()=>window.__cardFlights.length);
  try{
    let match=scenario([['red-1','yellow-2','blue-3'],['green-1','blue-2','yellow-7']]);await ready(match);
    const before=match.revision,initialFlights=await flights(tv);
    await drag('red-1');await phone.waitForFunction(()=>document.querySelectorAll('.fc-card').length===2);
    assert.equal(match.revision,before+1);assert.equal(match.discard.at(-1).face,'red-1');assert.ok(await flights(tv)>initialFlights);
    assert.equal(await phone.locator('.fc-discard-count').textContent(),'2 descartadas');assert.equal(match.totalDiscarded,2);
    const flight=await tv.evaluate(()=>window.__cardFlights.at(-1));assert.ok(flight.src.endsWith('/red-1.png'));await snap(tv,'tv-carta-en-vuelo');

    match=scenario([['red-1','yellow-2','blue-3'],['green-1','blue-2','yellow-7']]);await ready(match);const rejected=match.revision;
    await drag('red-1',{outside:true});await phone.waitForTimeout(100);assert.equal(match.revision,rejected,'Soltar fuera no juega ni dispara el clic');
    await drag('red-1',{touch:true});await phone.waitForFunction(()=>document.querySelectorAll('.fc-card').length===2);assert.equal(match.revision,rejected+1,'Arrastre táctil aceptado una vez');

    match=scenario([['wild-wild','green-2','blue-2'],['blue-1','green-5']]);await ready(match);
    const wild=match.privateData[human].hand.find(card=>card.value==='wild');await phone.locator(`[data-card="${wild.id}"]`).click();await phone.locator('button[data-color="blue"]').click();
    await tv.locator('.fc-spotlight[data-kind=color]:not([hidden])').waitFor();assert.equal(match.color,'blue');assert.ok((await tv.locator('.fc-spotlight').innerText()).includes('Azul'));await tv.waitForTimeout(250);await snap(tv,'tv-color-elegido');
    const seen=await flights(tv);hub.emit();await phone.waitForTimeout(50);assert.equal(await flights(tv),seen,'Estado repetido sin repetir vuelo');

    match=scenario([['blue-3','green-2'],['yellow-1','green-5']]);
    const drawnIndex=match.deck.findIndex(card=>card.face==='red-2'),drawnCard=match.deck.splice(drawnIndex,1)[0];match.deck.push(drawnCard);publish(match);hub.syncHands(room);hub.emit();await ready(match);
    await phone.locator('.fc-stock').click();await phone.waitForFunction(()=>document.querySelectorAll('.fc-card').length===3);
    assert.equal(await phone.locator('[data-game-action=pass]').count(),0,'No ofrece pasar con una carta robada jugable');
    const playable=phone.locator(`[data-card="${drawnCard.id}"]`);assert.ok(await playable.isEnabled());
    const highlight=await playable.evaluate(node=>{const css=getComputedStyle(node);return {outline:css.outlineWidth,shadow:css.boxShadow,indicator:getComputedStyle(node,'::after').content};});
    assert.ok(parseFloat(highlight.outline)>=3&&highlight.shadow!=='none'&&!highlight.indicator.includes('✓'));await snap(phone,'movil-jugable-destacada');
    await playable.click();await phone.waitForFunction(()=>document.querySelectorAll('.fc-card').length===2);

    match=scenario([['blue-3','green-2'],['yellow-1','green-5']]);
    for(const face of ['blue-1','green-1']){const index=match.deck.findIndex(card=>card.face===face);match.deck.push(match.deck.splice(index,1)[0]);}
    publish(match);hub.syncHands(room);hub.emit();await ready(match);
    await phone.locator('.fc-stock').click();await phone.locator('[data-confirm-pass]').waitFor();
    assert.equal(match.publicData.turnId,human);assert.equal(match.awaitingPass,true);assert.ok(await phone.locator('.fc-stock').isDisabled());
    assert.ok(await phone.locator('.fc-actions [data-game-action=pass]').isEnabled(),'Pase inferior disponible al agotar el límite');
    const waitingRevision=match.revision;await phone.waitForTimeout(1900);assert.equal(match.revision,waitingRevision,'Esperar no pasa el turno');
    await snap(phone,'movil-confirmar-pase');
    assert.equal(await phone.locator('.fc-pass-panel button').count(),1,'Solo ofrece confirmar el pase');
    await phone.keyboard.press('Escape');hub.emit();await phone.waitForTimeout(80);
    assert.ok(await phone.locator('[data-confirm-pass]').isVisible(),'Escape y estados repetidos conservan la confirmación');assert.equal(match.revision,waitingRevision);
    await phone.evaluate(()=>document.querySelector('.fc-color-picker').hidden=true);hub.emit();
    await phone.locator('[data-confirm-pass]').waitFor();assert.equal(match.revision,waitingRevision,'Un estado repetido recupera la modal ausente sin pasar');
    await phone.keyboard.press('Tab');assert.equal(await phone.evaluate(()=>document.activeElement.hasAttribute('data-confirm-pass')),true,'El foco permanece en la confirmación');
    await phone.locator('[data-confirm-pass]').click();
    await phone.waitForFunction(()=>!document.querySelector('.fc-game').classList.contains('is-my-turn'));
    assert.equal(match.publicData.turnId,bot);assert.equal(match.revision,waitingRevision+1);assert.equal(match.awaitingPass,false);

    for(const [width,height]of [[320,568],[568,320]])for(const limit of [1,4]){
      await phone.setViewportSize({width,height});match=scenario([['blue-3','green-2'],['yellow-1','green-5']]);
      room.settings.drawLimit=limit;match.settings.drawLimit=limit;
      for(const face of ['blue-1','green-1','yellow-2','green-3'].slice(0,limit)){
        const index=match.deck.findIndex(card=>card.face===face);match.deck.push(match.deck.splice(index,1)[0]);
      }
      publish(match);hub.syncHands(room);hub.emit();await ready(match);
      assert.equal(await phone.locator('.fc-actions [data-game-action=pass]').count(),0,'No pasa antes de completar el robo');
      await phone.locator('.fc-stock').click();await phone.locator('[data-confirm-pass]').waitFor();
      assert.equal(match.privateData[human].hand.length,2+limit);assert.equal(match.publicData.turnId,human);
      if(width===320&&limit===1){
        await phone.reload();await phone.locator('[data-confirm-pass]').waitFor();
        assert.equal(match.publicData.turnId,human,'Recargar recupera la confirmación pendiente');
      }
      const panel=await phone.locator('.fc-pass-panel').boundingBox();
      assert.ok(panel.x>=0&&panel.y>=0&&panel.x+panel.width<=width&&panel.y+panel.height<=height,'Modal dentro del móvil');
      const fallback=phone.locator('.fc-actions [data-game-action=pass]'),button=await fallback.boundingBox(),hand=await phone.locator('.fc-hand').boundingBox();
      assert.ok(button.y>=hand.y+hand.height-1&&button.y+button.height<=height,'Pase inferior debajo de las cartas y dentro de pantalla');
      const hiddenModal=await phone.addStyleTag({content:'.fc-color-picker:has(.fc-pass-panel){display:none!important}'});
      assert.ok(await phone.locator('[data-confirm-pass]').isHidden());assert.ok(await fallback.isEnabled());
      if(limit===1){await phone.waitForTimeout(1900);await snap(phone,`movil-pase-alternativo-${width}x${height}`);}
      const revision=match.revision;await fallback.click();
      await phone.waitForFunction(()=>!document.querySelector('.fc-game').classList.contains('is-my-turn'));
      assert.equal(match.publicData.turnId,bot);assert.equal(match.revision,revision+1,'El botón inferior pasa directamente sin depender de la modal');
      await hiddenModal.evaluate(node=>node.remove());
    }
    room.settings.drawLimit=2;room.match.settings.drawLimit=2;await phone.setViewportSize({width:667,height:375});

    const previousSettings={...room.settings};let drawScenarios=0;
    for(const stackMode of ['none','same','mixed'])for(const penaltySkip of [false,true])for(const colorChoice of ['manual','random'])for(const drawMode of ['limit','until']){
      const settings={stackMode,penaltySkip,colorChoice,drawMode,drawLimit:2};
      match=scenario([['blue-3','green-2'],['yellow-7','green-8']]);Object.assign(room.settings,settings);Object.assign(match.settings,settings);
      for(const face of ['red-1','green-1','blue-1']){const index=match.deck.findIndex(card=>card.face===face);match.deck.push(match.deck.splice(index,1)[0]);}
      publish(match);hub.syncHands(room);hub.emit();await ready(match);
      await phone.locator('.fc-stock').click();
      if(drawMode==='until'){
        await phone.waitForFunction(()=>document.querySelectorAll('.fc-card').length===5);
        assert.equal(match.awaitingPass,false);assert.ok(await phone.locator('.fc-color-picker').isHidden());assert.equal(await phone.locator('.fc-actions [data-game-action=pass]').count(),0);
      }else{
        await phone.locator('[data-confirm-pass]').waitFor();assert.equal(match.privateData[human].hand.length,4);assert.ok(await phone.locator('.fc-stock').isDisabled());
        await phone.locator('[data-confirm-pass]').click();await phone.waitForFunction(()=>!document.querySelector('.fc-game').classList.contains('is-my-turn'));
      }
      drawScenarios++;
      match=scenario([['blue-3','green-2'],['red-draw2','yellow-7']]);Object.assign(room.settings,settings);Object.assign(match.settings,settings);match.turn=1;
      for(const face of ['green-1','blue-1']){const index=match.deck.findIndex(card=>card.face===face);match.deck.push(match.deck.splice(index,1)[0]);}
      serverPlay(bot,'red-draw2');await ready(match);await phone.locator('.fc-stock').click();
      await phone.waitForFunction(()=>document.querySelectorAll('.fc-card').length===4);
      assert.equal(match.lastEvent.count,2);assert.ok(await phone.locator('.fc-stock').isDisabled(),'Pagar +2 nunca habilita otro robo ordinario');
      if(penaltySkip){assert.equal(match.awaitingPass,false);assert.equal(match.publicData.turnId,bot);assert.ok(await phone.locator('.fc-color-picker').isHidden());}
      else{
        await phone.locator('[data-confirm-pass]').waitFor();assert.equal(match.awaitingPass,true);assert.ok(await phone.locator('.fc-actions [data-game-action=pass]').isEnabled());
        if(stackMode==='mixed'&&colorChoice==='manual'&&drawMode==='limit'){await phone.waitForTimeout(1900);await snap(phone,'movil-pase-penalizacion-sin-salto');}
        await phone.locator('[data-confirm-pass]').click();await phone.waitForFunction(()=>!document.querySelector('.fc-game').classList.contains('is-my-turn'));
      }
      drawScenarios++;
    }
    assert.equal(drawScenarios,48);Object.assign(room.settings,previousSettings);Object.assign(room.match.settings,previousSettings);

    match=scenario([['red-1','blue-2'],['green-1','blue-3']]);await ready(match);
    await phone.locator(`[data-card="${match.privateData[human].hand[0].id}"]`).click();
    await tv.locator('.fc-spotlight[data-kind=last-card]:not([hidden])').waitFor();
    assert.ok((await tv.locator('.fc-spotlight').textContent()).includes('¡Última carta!'));
    assert.equal(await tv.locator('.fc-spotlight .fc-last-card-image img').count(),2);await tv.waitForTimeout(250);await snap(tv,'tv-ultima-carta');
    await tv.waitForTimeout(1900);hub.emit();await tv.waitForTimeout(80);assert.ok(await tv.locator('.fc-spotlight').isHidden(),'No se repite la última carta en un estado idéntico');

    match=scenario([['wild-draw4','blue-2'],['green-1','blue-3']]);await ready(match);
    await phone.locator(`[data-card="${match.privateData[human].hand[0].id}"]`).click();await phone.locator('button[data-color=blue]').click();
    await tv.locator('.fc-last-card-notice').waitFor();
    const combined=await tv.locator('.fc-spotlight').innerText();assert.ok(combined.includes('+4')&&combined.includes('Azul')&&combined.includes('¡Última carta!'));
    await phone.waitForTimeout(250);await snap(phone,'movil-ultima-color-penalizacion');

    match=scenario([['red-draw2','blue-3','wild-draw4'],['wild-draw4','green-draw2','green-7']]);await ready(match);
    const draw2=match.privateData[human].hand.find(card=>card.value==='draw2');await phone.locator(`[data-card="${draw2.id}"]`).click();
    await tv.locator('.fc-spotlight[data-kind=penalty]:not([hidden])').waitFor();assert.equal(match.pendingDraw,2);
    serverPlay(bot,'wild-draw4','blue');await phone.waitForFunction(()=>document.querySelector('.fc-debt b')?.textContent==='+6');
    assert.ok((await tv.locator('.fc-spotlight').innerText()).includes('+6'));assert.ok((await tv.locator('.fc-spotlight').innerText()).includes('Azul'));await tv.waitForTimeout(250);await snap(tv,'tv-acumulacion-6');
    assert.ok(await phone.locator('.fc-stock.can-draw').isEnabled());assert.ok((await phone.locator('.fc-stock').getAttribute('aria-label')).includes('6'));
    const prior=match.privateData[human].hand.length,drawFlights=await flights(tv);await phone.locator('.fc-stock').click();
    await phone.locator('.fc-spotlight[data-kind=draw]:not([hidden])').waitFor();assert.equal(match.privateData[human].hand.length,prior+6);
    const received=await tv.evaluate(start=>window.__cardFlights.slice(start),drawFlights);assert.equal(received.length,6);assert.ok(received.every(item=>item.src.endsWith('/back.png')),'Robo ajeno solo con reversos');await snap(phone,'movil-robo-6');

    match=scenario([['red-reverse','blue-2','yellow-7'],['green-3','red-8']]);await ready(match);
    const reverse=match.privateData[human].hand[0];await phone.locator(`[data-card="${reverse.id}"]`).click();await tv.locator('.fc-direction-ring.is-reversed').waitFor();assert.equal(match.direction,-1);
    assert.ok((await phone.locator('.fc-turn-banner strong').innerText()).includes('¡Es tu turno!'));await snap(tv,'tv-sentido-invertido');

    match=scenario([['red-1','yellow-2','blue-3'],['green-1','blue-2','yellow-7']]);await ready(match);
    const start=rectCenter(await phone.locator(`[data-card="${match.privateData[human].hand[0].id}"]`).boundingBox()),end=rectCenter(await phone.locator('.fc-table').boundingBox());
    await phone.mouse.move(start.x,start.y);await phone.mouse.down();await phone.mouse.move(end.x,end.y,{steps:8});
    match.revision++;publish(match);hub.syncHands(room);hub.emit();await phone.locator('.fc-drag-ghost').waitFor({state:'detached'});const invalidated=match.revision;
    await phone.mouse.up();await phone.waitForTimeout(80);assert.equal(match.revision,invalidated,'Revisión nueva invalida el arrastre');
    await phone.waitForTimeout(1900);hub.emit();await phone.waitForTimeout(50);assert.ok(await phone.locator('.fc-turn-notice').isHidden(),'El aviso de turno no se repite con estados idénticos');

    const pileFaces=['green-2','blue-4','yellow-4','wild-wild','red-skip','green-reverse','wild-draw4'];
    for(const face of pileFaces){const index=match.deck.findIndex(card=>card.face===face);match.discard.push(match.deck.splice(index,1)[0]);}
    match.color='blue';match.totalDiscarded=match.discard.length;match.revision++;publish(match);hub.syncHands(room);hub.emit();await ready(match);
    await tv.waitForFunction(key=>document.querySelector('.fc-scene[data-ready]')?.dataset.pile===key,match.discard.map(card=>card.id).join(','));
    await snap(tv,'tv-descarte-ocho-cartas');await verifyMobileSeats(phone);

    match=scenario([['blue-3','green-2'],['yellow-1','green-5']]);
    match.discard=[...match.deck,...match.discard];match.totalDiscarded=match.discard.length;match.deck=[];match.recycleCount=0;match.revision++;publish(match);hub.syncHands(room);hub.emit();await ready(match);
    const totalDiscarded=match.totalDiscarded;
    await phone.locator('.fc-stock').click();await phone.waitForFunction(()=>document.querySelector('.fc-recycles')?.textContent==='Mazo rehecho: 1');
    assert.equal(match.recycleCount,1);assert.equal(match.totalDiscarded,totalDiscarded);assert.equal(await phone.locator('.fc-discard-count').textContent(),`${totalDiscarded} descartadas`);
    assert.equal(await tv.locator('.fc-recycles').textContent(),'Mazo rehecho: 1');await snap(phone,'movil-contador-mazo');

    match=scenario([['blue-3','green-2'],['yellow-7','green-8']]);
    for(const face of ['green-1','blue-1']){const index=match.deck.findIndex(card=>card.face===face);match.deck.push(match.deck.splice(index,1)[0]);}
    publish(match);hub.syncHands(room);hub.emit();await ready(match);await phone.locator('.fc-stock').click();await phone.locator('[data-confirm-pass]').waitFor();
    const pendingRevision=match.revision,pendingHand=JSON.stringify(match.privateData[human].hand),pendingRound=room.roundId;
    let documents=0;const navigation=request=>{if(request.isNavigationRequest()&&request.frame()===phone.mainFrame())documents++;};phone.on('request',navigation);
    let loaded=phone.waitForEvent('load');simulateUpdate('f'.repeat(64));await loaded;await phone.locator('[data-confirm-pass]').waitFor();
    assert.equal(documents,1);assert.equal(match.revision,pendingRevision);assert.equal(room.roundId,pendingRound);assert.equal(JSON.stringify(match.privateData[human].hand),pendingHand);
    assert.equal(await phone.locator(`.fc-seat.is-me[data-seat="${human}"]`).count(),1,'La actualización recupera la misma identidad');
    hub.emit();await phone.waitForTimeout(100);assert.equal(documents,1,'La nueva compilación no causa un bucle de recarga');
    await snap(phone,'movil-pase-tras-actualizacion');
    loaded=phone.waitForEvent('load');simulateUpdate(null);await loaded;await phone.locator('[data-confirm-pass]').waitFor();
    assert.equal(documents,2,'Una recarga por cada cambio de compilación');phone.off('request',navigation);
  }finally{hub.tick=originalTick;}
}

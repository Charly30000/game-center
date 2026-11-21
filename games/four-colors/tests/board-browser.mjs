import assert from 'node:assert/strict';
import {createDeck} from '../domain/cards.mjs';
import {verifyMobileSeats,verifyCounters,verifySeats} from './table-browser.mjs';

export async function verifyBoardLayouts(browser,base,snap){
  const context=await browser.newContext({viewport:{width:320,height:568}}),cases=[],singleCards=[];
  const faces=['red-5','blue-4','yellow-4','wild-wild','red-skip','green-reverse','wild-draw4','green-2'],deck=createDeck();
  const pile=faces.map(face=>{const index=deck.findIndex(card=>card.face===face);return deck.splice(index,1)[0];});
  try{
    for(const role of ['player','tv'])for(const effects of [false,true]){
      const page=await context.newPage();await page.route('**/app.js',route=>route.fulfill({contentType:'application/javascript',body:''}));
      await page.goto(base);await page.evaluate(()=>document.querySelector('#app').innerHTML='<div class="toolbar"><h1>4 Colors</h1></div><section id="game-view" class="game-view"></section>');
      await page.addStyleTag({content:'.fc-turn-notice{display:none!important}'});
      await page.evaluate(()=>document.querySelector('#connection').textContent='En directo');
      if(effects)await page.evaluate(async pile=>{
        const THREE=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'),{createDiscardStack}=await import('/games/four-colors/discard-stack.js');
        const loader=new GLTFLoader(),models=await Promise.all(pile.map(card=>loader.loadAsync(`/games/four-colors/assets/models/${card.face}.glb`)));
        const stack=createDiscardStack(models,pile);window.__boardBounds=new THREE.Box3().setFromObject(stack);window.__boardTopBounds=new THREE.Box3().setFromObject(stack.children.at(-1));window.__boardStackHeight=stack.userData.height;
        window.__boardSingleBounds=new THREE.Box3().setFromObject(createDiscardStack(models.slice(-1),pile.slice(-1)));
      },pile);
      const sizes=role==='player'?[[320,568],[360,640],[390,844],[568,320],[667,375],[844,390],[768,1024]]:[[1280,720],[1920,1080]];
      for(const [width,height]of sizes)for(const count of role==='player'?[2,3,4,6,7,10]:[2,10])for(const ownTurn of role==='player'?[false,true]:[false]){
        await page.setViewportSize({width,height});
        await page.evaluate(async({role,effects,count,pile,ownTurn})=>{
          const {createGameView}=await import('/games/four-colors/game-view.js');
          window.__boardView??=createGameView(document.querySelector('#game-view'),{action:async()=>true});
          const players=Array.from({length:count},(_,i)=>({id:`p${i}`,name:`Jugador ${i+1}`,avatar:i,online:true,playing:true}));
          window.__boardState={role,phase:'playing',roundId:'layout',players,settings:{effects,colorChoice:'manual'},
            me:role==='player'?{...players[0],privateData:{hand:[{id:'c1',color:'red',value:'1',face:'red-1'},{id:'c2',color:'blue',value:'2',face:'blue-2'}],playable:[]}}:null,
            game:{revision:count*2+Number(ownTurn),order:players.map(p=>p.id),turnId:players[ownTurn?0:1].id,color:'green',direction:1,pendingDraw:0,drawn:false,awaitingPass:false,catchable:null,deckCount:37,recycleCount:12,totalDiscarded:1234,discardCount:8,counts:Object.fromEntries(players.map(p=>[p.id,7])),pile,lastEvent:{kind:'start'}}};
          window.__boardView.update(window.__boardState);
        },{role,effects,count,pile,ownTurn});
        if(effects)await page.locator('.fc-scene[data-ready]').waitFor();
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        if(role==='player')await verifyMobileSeats(page);else if(count===10)await verifySeats(page);
        await verifyCounters(page);
        const geometry=await page.evaluate(async({effects,role})=>{
          const rect=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
          function face(img){
            const box=rect(img),enlargement=img.closest('.fc-discard')?Number(getComputedStyle(img.closest('.fc-discard')).scale)||1:1,scale=Math.min(img.clientWidth/256,img.clientHeight/384)*enlargement,matrix=new DOMMatrixReadOnly(getComputedStyle(img.closest('.fc-stock')||img).transform);
            const width=Math.abs(matrix.a)*256*scale+Math.abs(matrix.c)*384*scale,height=Math.abs(matrix.b)*256*scale+Math.abs(matrix.d)*384*scale;
            const x=box.x+(box.width-width)/2,y=box.y+(box.height-height)/2;return {x,y,right:x+width,bottom:y+height,width,height,faceHeight:384*scale};
          }
          const stock=face(document.querySelector('.fc-stock img'));let discard;
          if(effects){
            const viewport=rect(document.querySelector('.fc-scene')),THREE=await import('three'),{frameCards}=await import('/games/four-colors/scene-framing.js');
            const aspect=viewport.width/viewport.height,camera=new THREE.OrthographicCamera(-2.05*aspect,2.05*aspect,2.05,-2.05,.1,30);camera.position.set(1.1,8,4);
            if(role==='player')frameCards(camera,window.__boardBounds,aspect);else{camera.lookAt(0,window.__boardStackHeight/2,0);camera.updateMatrixWorld(true);}
            let maxX=0,maxY=0;const bounds=window.__boardBounds;
            for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const p=new THREE.Vector3(x,y,z).project(camera);maxX=Math.max(maxX,Math.abs(p.x));maxY=Math.max(maxY,Math.abs(p.y));}
            let topMin=Infinity,topMax=-Infinity;const top=window.__boardTopBounds;
            for(const x of [top.min.x,top.max.x])for(const y of [top.min.y,top.max.y])for(const z of [top.min.z,top.max.z]){const p=new THREE.Vector3(x,y,z).project(camera);topMin=Math.min(topMin,p.y);topMax=Math.max(topMax,p.y);}
            const width=viewport.width*maxX,height=viewport.height*maxY,x=viewport.x+(viewport.width-width)/2,y=viewport.y+(viewport.height-height)/2;discard={x,y,right:x+width,bottom:y+height,width,height,faceHeight:(topMax-topMin)*viewport.height/2};
          }else discard=face(document.querySelector('.fc-pile img:last-child'));
          const stockButton=document.querySelector('.fc-stock');
          return {stock,discard,discardScale:Number(getComputedStyle(document.querySelector('.fc-discard')).scale)||1,stockAspectError:Math.abs(stockButton.clientHeight-stockButton.clientWidth*1.5),arena:rect(document.querySelector('.fc-arena')),seats:[...document.querySelectorAll('.fc-seat')].map(rect),counters:document.querySelector('.fc-stock-counters').getBoundingClientRect().height>0};
        },{effects,role});
        const details={role,mode:effects?'3d':'2d',width,height,count,ownTurn,...geometry};
        if(role==='player'){
          assert.ok(geometry.stock.faceHeight>=53&&geometry.discard.faceHeight>=(effects?36:45)&&geometry.discard.faceHeight>=geometry.stock.faceHeight*.6,JSON.stringify({message:'Cartas de mesa demasiado pequeñas',...details}));
          assert.ok(geometry.stockAspectError<=2,'El mazo conserva la proporción de la carta y no deja bandas vacías');
          assert.ok(geometry.discardScale>=1&&geometry.discardScale<=1.251,'El aumento móvil del descarte está acotado');
          if(count===2)assert.ok(geometry.discardScale>1.2,'El descarte crece visiblemente cuando hay espacio');
          if(count===3)assert.ok(geometry.discardScale>1.1,JSON.stringify({message:'El aumento debe ser visible incluso con ocho descartes, un jugador y dos bots',...details}));
          assert.equal(geometry.counters,geometry.arena.width>480&&geometry.arena.height>300,'Los contadores ceden su espacio en mesas pequeñas');
          const overlap=(a,b)=>a.x<b.right-1&&b.x<a.right-1&&a.y<b.bottom-1&&b.y<a.bottom-1;
          for(const card of [geometry.stock,geometry.discard])for(const seat of geometry.seats)assert.ok(!overlap(card,seat),JSON.stringify({message:'Carta sobre un jugador',card,seat,...details}));
        }
        else assert.equal(geometry.discardScale,1,'La TV conserva su tamaño');
        cases.push(details);
        if(count===3&&ownTurn&&(width===320||width===390)){
          await page.waitForTimeout(260);await snap(page,`descarte-ampliado-${effects?'3d':'2d'}-${width}x${height}`);
        }
        if(count===10&&(!ownTurn&&(role==='tv'||width===320||width===360||width===390||width===568||width===768)||ownTurn&&(width===320||width===390))){
          await page.waitForTimeout(260);await snap(page,`mesa-${role}-${effects?'3d':'2d'}-${width}x${height}${ownTurn?'-mi-turno':''}`);
        }
        if(role==='player'&&count===3&&ownTurn&&width!==768){
          await page.evaluate(()=>{const state=structuredClone(window.__boardState);state.game.pile=state.game.pile.slice(-1);state.game.revision+=1000;window.__boardView.update(state);});
          if(effects)await page.locator('.fc-scene[data-ready]').waitFor();
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          const scale=await page.locator('.fc-discard').evaluate(node=>Number(getComputedStyle(node).scale)||1);
          assert.ok(scale>=1.2,JSON.stringify({message:'La carta visible al empezar debe crecer al menos un 20 %',width,height,effects,scale}));
          const clear=await page.evaluate(async effects=>{
            let card;
            if(effects){
              const THREE=await import('three'),{frameCards}=await import('/games/four-colors/scene-framing.js'),viewport=document.querySelector('.fc-scene').getBoundingClientRect();
              const camera=new THREE.OrthographicCamera(-2,2,2,-2,.1,30);camera.position.set(1.1,8,4);frameCards(camera,window.__boardSingleBounds,viewport.width/viewport.height);
              let mx=0,my=0;const bounds=window.__boardSingleBounds;
              for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const p=new THREE.Vector3(x,y,z).project(camera);mx=Math.max(mx,Math.abs(p.x));my=Math.max(my,Math.abs(p.y));}
              card={left:viewport.x+viewport.width*(1-mx)/2,right:viewport.x+viewport.width*(1+mx)/2,top:viewport.y+viewport.height*(1-my)/2,bottom:viewport.y+viewport.height*(1+my)/2};
            }else{
              const img=document.querySelector('.fc-pile img'),box=img.getBoundingClientRect(),matrix=new DOMMatrixReadOnly(getComputedStyle(img).transform);
              const ratio=Math.min(img.clientWidth/256,img.clientHeight/384)*(Number(getComputedStyle(document.querySelector('.fc-discard')).scale)||1);
              const w=(Math.abs(matrix.a)*256+Math.abs(matrix.c)*384)*ratio,h=(Math.abs(matrix.b)*256+Math.abs(matrix.d)*384)*ratio;
              card={left:box.x+(box.width-w)/2,right:box.x+(box.width+w)/2,top:box.y+(box.height-h)/2,bottom:box.y+(box.height+h)/2};
            }
            return [...document.querySelectorAll('.fc-seat')].every(node=>{const seat=node.getBoundingClientRect();return card.right<=seat.left+1||card.left>=seat.right-1||card.bottom<=seat.top+1||card.top>=seat.bottom-1;});
          },effects);
          assert.ok(clear,'La carta única ampliada no tapa a los jugadores');
          singleCards.push({width,height,mode:effects?'3d':'2d',scale});
          if(width===390){
            await page.waitForTimeout(260);
            await page.locator('.fc-discard').evaluate(node=>node.style.setProperty('--fc-discard-scale','1'));
            await snap(page,`descarte-antes-${effects?'3d':'2d'}-${width}x${height}`);
            await page.locator('.fc-discard').evaluate((node,scale)=>node.style.setProperty('--fc-discard-scale',String(scale)),scale);
            await snap(page,`descarte-despues-${effects?'3d':'2d'}-${width}x${height}`);
          }else if(width===320){await page.waitForTimeout(260);await snap(page,`descarte-una-carta-${effects?'3d':'2d'}-${width}x${height}`);}
        }
      }
      await page.evaluate(()=>window.__boardView.dispose());await page.close();
    }
    return {cases:cases.length,singleCardCases:singleCards.length,singleCards,geometry:cases};
  }finally{await context.close();}
}

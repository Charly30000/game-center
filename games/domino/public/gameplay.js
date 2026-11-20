import {StaticBoard} from './static-board.js';
import {resultsContent} from './results.js';
import {createTurnIndicator,playDirection} from './turn-indicator.js';
import {nearestTarget} from './board-view.js';
import {captureFocus,restoreFocus} from '/shared/remote-navigation.js';

export function createGameplay(root,{action,escape,image,toolbar,toast,confirmAction,chooseSide,requestPass,feedback=()=>{},isOnline}){
  let state,selected=null,gameId,board,rack,stock,ghost,dragInfo,busy=false,received=null,lastHand=new Set(),disposed=false;
  let mode=null,generation=0,fallback,rendererFailed=false,handLoad,stockLoad,ghostLoad,resultKey,targetKey,targets=[],flight,observedRevision=-1,resultTimer,resultAfter=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),mobile=()=>state.role==='player';
  root.innerHTML=toolbar('Dominó')+`<section class="domino-game"><div class="game-status" role="status"></div><div class="turn-banner" role="status" aria-live="polite" aria-atomic="true" hidden><strong></strong><span></span></div><div class="table-area">${playDirection()}<div class="table-surface"><div class="drop-targets"></div></div><div class="seats"></div><div class="table-tools"></div></div><section class="hand-area"><div class="hand-heading"></div><div class="rack"><div class="tile-targets"></div></div><div class="hand-tools"></div></section><section class="stock-panel" hidden aria-label="Pozo de fichas"><h2>Elige una ficha para robar</h2><p>Están boca abajo. Toca cualquiera.</p><div class="stock-rack"></div></section><div class="round-summary"></div><div class="turn-announcement" aria-hidden="true" hidden><div><strong>¡Es tu turno!</strong><span>Ya puedes jugar</span></div></div></section>`;
  const status=root.querySelector('.game-status'),surface=root.querySelector('.table-surface'),tableArea=root.querySelector('.table-area'),seats=root.querySelector('.seats'),tableTools=root.querySelector('.table-tools'),handArea=root.querySelector('.hand-area'),rackHost=root.querySelector('.rack'),heading=root.querySelector('.hand-heading'),tools=root.querySelector('.hand-tools'),summary=root.querySelector('.round-summary'),dropLayer=root.querySelector('.drop-targets'),stockPanel=root.querySelector('.stock-panel'),stockHost=root.querySelector('.stock-rack');
  const indicator=createTurnIndicator(root.querySelector('.turn-banner'),root.querySelector('.turn-announcement'));
  const button=(command,label,disabled=false,extra='')=>`<button data-game="${command}" ${disabled?'disabled':''} ${extra}>${label}</button>`;
  const ownTurn=()=>mobile()&&state.me?.playing&&state.game.turnId===state.me.id&&!state.game.result;
  const option=()=>state.me?.privateData?.legal?.find(move=>move.id===selected);
  const finished=()=>Boolean(state.game.result)&&performance.now()>=resultAfter;
  function boardOptions(){return {rotation:mobile()&&surface.clientHeight>surface.clientWidth?Math.PI/2:0,targets:ownTurn()?Object.values(option()?.placements||{}):[],flight};}
  function updateTargets(){
    const legal=ownTurn()&&isOnline()?option():null;
    targets=(legal?.sides||[]).flatMap(side=>{const point=board?.project(legal.placements?.[side]);return point?[{side,...point}]:[];});
    const key=JSON.stringify([selected,state?.game?.revision,busy,targets]);if(key===targetKey)return;targetKey=key;
    dropLayer.replaceChildren(...targets.map(target=>{
      const node=document.createElement('button');node.type='button';node.className='drop-target';node.dataset.side=target.side;node.disabled=busy;
      node.style.left=`${target.x}px`;node.style.top=`${target.y}px`;
      const value=state.game.chain.length?(target.side==='left'?state.game.chain[0].left:state.game.chain.at(-1).right):'+';
      node.textContent=value;node.setAttribute('aria-label',`Colocar en el extremo ${target.side==='left'?'izquierdo':'derecho'}: ${value}`);
      node.onclick=()=>place(selected,target.side);return node;
    }));
  }
  async function mountBoard(nextMode){
    const version=++generation;board?.dispose();fallback?.dispose();board=null;fallback=null;if(!nextMode)return;
    if(nextMode==='2d'){board=new StaticBoard(surface,{onView:updateTargets});board.update(state.game.chain,boardOptions());return;}
    if(!mobile()){fallback=new StaticBoard(surface);fallback.update(state.game.chain,boardOptions());}
    const unavailable=()=>{if(disposed||version!==generation)return;if(mobile()){toast('Este navegador necesita WebGL para mostrar el tablero 3D.');return;}rendererFailed=true;mode=null;toast('No se pudo cargar el 3D. Se muestra la mesa 2D.');refresh();};
    try{
      const {DominoScene}=await import('./scene.js');if(disposed||version!==generation)return;
      board=new DominoScene(surface,{interactive:mobile(),showTable:!mobile(),onView:updateTargets,onError:unavailable,onReady:()=>{if(version===generation){fallback?.dispose();fallback=null;}}});
      board.update(state.game.chain,boardOptions());
    }catch{unavailable();}
  }
  function ensureBoard(){
    const nextMode=finished()?null:mobile()?'3d':state.settings?.effects!==false&&!reduced.matches&&!rendererFailed?'3d':'2d';
    if(nextMode!==mode){mode=nextMode;mountBoard(nextMode);}
    board?.update(state.game.chain,boardOptions());fallback?.update(state.game.chain,boardOptions());updateTargets();
  }
  async function dragStart(tile,point){
    dragInfo={tileId:tile.id,revision:state.game.revision,gameId:state.game.id,point};
    try{
      if(!ghost&&!ghostLoad)ghostLoad=import('./drag-ghost.js').then(({DragGhost})=>{if(!disposed)ghost=new DragGhost();}).finally(()=>{ghostLoad=null;});
      await ghostLoad;if(dragInfo?.tileId===tile.id)ghost?.show(tile,dragInfo.point);
    }catch{if(!disposed)toast('No se pudo mostrar la ficha al arrastrar. Puedes tocar el círculo amarillo.');}
  }
  function dragMove(point){if(!dragInfo)return;dragInfo.point=point;ghost?.move(point);const rect=surface.getBoundingClientRect(),near=nearestTarget(targets,{x:point.x-rect.left,y:point.y-rect.top},90);for(const node of dropLayer.children)node.classList.toggle('drop-near',node.dataset.side===near?.side);}
  function dragEnd(){dragInfo=null;ghost?.hide();for(const node of dropLayer.children)node.classList.remove('drop-near');}
  function drop(tile,point){
    if(!tile||!dragInfo||dragInfo.revision!==state.game.revision||dragInfo.gameId!==state.game.id)return;
    const rect=surface.getBoundingClientRect(),local={x:point.x-rect.left,y:point.y-rect.top};
    if(local.x< -12||local.y< -12||local.x>rect.width+12||local.y>rect.height+12)return;
    const target=nearestTarget(targets,local,Math.max(64,Math.min(rect.width,rect.height)*.28));if(target)place(tile.id,target.side);
  }
  function ensureHand(){
    if(!mobile()||handArea.hidden||rack||handLoad)return;
    handLoad=import('./hand.js').then(({DominoHand})=>{if(disposed||handArea.hidden)return;rack=new DominoHand(rackHost,{getBoardRect:()=>surface.getBoundingClientRect(),onSelect:id=>{if(selected!==id)feedback('select');selected=id;board?.reset();refresh();},onError:toast,onDragStart:dragStart,onDragMove:dragMove,onDrop:drop,onDragEnd:dragEnd});refresh();}).catch(()=>toast('No se pudieron cargar las fichas 3D.')).finally(()=>{handLoad=null;});
  }
  function ensureStock(){
    if(stockPanel.hidden){stock?.dispose();stock=null;return;}
    if(stock){stock.update(state.game.stockCount,busy||!isOnline());return;}
    if(stockLoad)return;
    stockLoad=import('./stock-picker.js').then(({StockPicker})=>{if(disposed||stockPanel.hidden)return;stock=new StockPicker(stockHost,index=>send('draw',{stockIndex:index}),toast);stock.update(state.game.stockCount,busy||!isOnline());}).catch(()=>toast('No se pudieron cargar las fichas del pozo.')).finally(()=>{stockLoad=null;});
  }
  async function send(type,payload={}){
    if(busy||!isOnline())return;busy=true;controls();
    try{return await action(type,{gameId:state.game.id,revision:state.game.revision,...payload});}
    finally{busy=false;refresh();}
  }
  function place(tileId,side){if(!ownTurn()||!state.me.privateData.legal.some(move=>move.id===tileId&&move.sides.includes(side)))return;return send('play',{tileId,side});}
  function controls(){for(const node of tools.querySelectorAll('[data-send]'))node.disabled=busy||!isOnline()||node.dataset.allowed!=='true';updateTargets();stock?.update(state.game.stockCount,busy||!isOnline());}
  function refresh(){
    if(disposed||!state?.game)return;
    const focus=captureFocus(root),game=state.game,me=state.me,privateData=me?.privateData||{},mine=ownTurn(),current=game.seats.find(seat=>seat.id===game.turnId),done=finished();
    root.classList.toggle('mobile-game',mobile());root.classList.toggle('tv-game',!mobile());
    status.hidden=Boolean(game.result)||mobile();status.textContent=`${game.sets===2?'56 fichas':'28 fichas'} · Pozo: ${game.stockCount} · ${game.drawingId?`${current.name} está robando`:`Turno de ${current.name}`}`;
    if(game.layoutVersion!==1||game.interactionVersion!==2){status.hidden=false;status.textContent='El servidor de Dominó necesita actualizarse. Ejecuta el script de arranque y recarga las pantallas.';tableArea.hidden=true;handArea.hidden=true;summary.hidden=true;return;}
    indicator.update(state,isOnline());tableArea.hidden=done;handArea.hidden=!mobile()||!me?.playing||Boolean(game.result);tableTools.hidden=done;
    const seatKey=JSON.stringify([game.seats,game.turnId,game.scores,state.players.map(player=>[player.id,player.online]),game.result]);
    if(seats.dataset.key!==seatKey){seats.dataset.key=seatKey;seats.innerHTML=game.seats.map((seat,index)=>{
      const angle=-Math.PI/2+index*2*Math.PI/game.seats.length,online=seat.bot||state.players.some(player=>player.id===seat.id&&player.online);
      return `<article data-player-id="${escape(seat.id)}" class="table-seat ${seat.id===me?.id?'self-seat':''} ${seat.id===game.turnId&&!game.result?'active':''}" style="--seat-x:${50+43*Math.cos(angle)}%;--seat-y:${50+42*Math.sin(angle)}%" aria-label="${escape(seat.name)}${seat.id===game.turnId?' tiene el turno':''}">${image(seat.avatar)}<strong>${escape(seat.name)}</strong><small>${seat.count} fichas · ${game.scores[seat.id]} pts${online?'':' · Sin conexión'}</small><span class="opponent-backs" aria-hidden="true">▯▯▯</span></article>`;
    }).join('');}
    tableTools.innerHTML=(mobile()?button('fit','Centrar'):button('cancel','Cancelar'))+`<span class="ends">${game.chain.length?`Extremos: ${game.chain[0].left} · ${game.chain.at(-1).right}`:'Esperando la salida'}</span>`;
    const hand=privateData.hand||[],legal=option();
    heading.innerHTML=`<strong>${escape(me?.name||'')} · ${hand.length} fichas</strong><span>${mine?'Arrastra una ficha al círculo amarillo':'Todas tus fichas · Mantén para ordenar'}</span>`;
    ensureBoard();ensureHand();rack?.update(hand,{selected,received,legal:privateData.legal||[],canPlay:mine&&!busy&&isOnline()});
    tools.innerHTML=(selected&&mine&&legal?button('place','Colocar',busy,'data-send data-allowed="true"'):'')+(privateData.canPass?button('pass','Pasar',busy,'data-send data-allowed="true"'):'');
    stockPanel.hidden=!mobile()||!privateData.canDraw||Boolean(game.result);ensureStock();
    if(done){summary.hidden=false;const key=JSON.stringify([game.id,game.result,game.scores,game.wins,state.role,me?.id]);if(key!==resultKey){summary.innerHTML=resultsContent(state,{escape,image,button});resultKey=key;}}
    else{summary.hidden=true;summary.innerHTML='';resultKey=null;}
    bind();controls();restoreFocus(root,focus);
  }
  function bind(){root.querySelectorAll('[data-game]').forEach(node=>node.onclick=async()=>{
    const command=node.dataset.game;if(command==='pass'&&requestPass){requestPass();return;}if(command==='fit'){board?.reset();return;}
    if(command==='place'){const legal=option(),tile=state.me.privateData.hand.find(item=>item.id===selected);if(!legal)return;const side=legal.sides.length===1?legal.sides[0]:await chooseSide(tile,state.game);if(side)place(tile.id,side);return;}
    if(command==='cancel'&&!await confirmAction(command))return;send(command);
  });}
  let pointers=new Map(),pinch;
  surface.onpointerdown=event=>{
    if(!mobile()||event.target.closest('button'))return;pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});surface.setPointerCapture(event.pointerId);
    if(pointers.size===2){const[a,b]=[...pointers.values()];pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),angle:Math.atan2(b.y-a.y,b.x-a.x),rotation:board?.rotation??boardOptions().rotation,zoom:board?.zoom||1};}
  };
  surface.onpointermove=event=>{
    const previous=pointers.get(event.pointerId);if(!previous)return;pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size===1)board?.navigate?.((previous.x-event.clientX)/50,(previous.y-event.clientY)/50);
    else if(pointers.size===2&&pinch){const[a,b]=[...pointers.values()];board?.setRotation?.(pinch.rotation+Math.atan2(b.y-a.y,b.x-a.x)-pinch.angle);board?.setZoom?.(pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance);}
  };
  surface.onpointerup=surface.onpointercancel=event=>{pointers.delete(event.pointerId);if(pointers.size<2)pinch=null;};
  const motionChanged=()=>{rendererFailed=false;mode=null;refresh();};reduced.addEventListener('change',motionChanged);
  return {
    update(next){
      state=next;const game=state.game;
      if(dragInfo&&!isOnline()){rack?.cancel();dragEnd();}
      if(gameId!==game.id){gameId=game.id;selected=null;received=null;lastHand=new Set();flight=null;observedRevision=game.revision;resultAfter=0;clearTimeout(resultTimer);rack?.reset();board?.reset();}
      else if(game.revision!==observedRevision){
        if(dragInfo){rack?.cancel();dragEnd();}
        if(game.lastAction?.type==='play'&&game.lastAction.revision>observedRevision){
          const index=game.seats.findIndex(seat=>seat.id===game.lastAction.playerId),angle=-Math.PI/2+index*2*Math.PI/game.seats.length;
          let from={x:.5+.43*Math.cos(angle),y:.5+.42*Math.sin(angle)};
          const actor=[...seats.children].find(node=>node.dataset.playerId===game.lastAction.playerId),area=surface.getBoundingClientRect();
          if(mobile()&&game.lastAction.playerId===state.me?.id)from={x:.5,y:.96};
          else if(actor&&area.width&&area.height){const rect=actor.getBoundingClientRect();from={x:Math.max(.04,Math.min(.96,(rect.x+rect.width/2-area.x)/area.width)),y:Math.max(.04,Math.min(.96,(rect.y+rect.height/2-area.y)/area.height))};}
          flight={key:`${game.id}:${game.lastAction.revision}`,tileId:game.lastAction.tileId,from};
          if(game.result&&!reduced.matches){resultAfter=performance.now()+560;clearTimeout(resultTimer);resultTimer=setTimeout(refresh,570);}
        }
        observedRevision=game.revision;board?.reset();
      }
      const hand=state.me?.privateData?.hand||[],ids=hand.map(tile=>tile.id),added=hand.some(tile=>!lastHand.has(tile.id))&&lastHand.size>0;
      if(!ids.includes(selected))selected=null;if(added){received=ids.find(id=>!lastHand.has(id));selected=received;}
      refresh();lastHand=new Set(ids);
    },
    dispose(){disposed=true;generation++;clearTimeout(resultTimer);indicator.dispose();reduced.removeEventListener('change',motionChanged);board?.dispose();fallback?.dispose();rack?.dispose();stock?.dispose();ghost?.dispose();root.classList.remove('mobile-game','tv-game');},
  };
}

import {BOARD} from './board-data.js';
import {openGameDialog} from '/shared/host-view.js';
import {auctionBidderCard,auctionLeaderCard,mountAuctionPresentation} from './auction-presentation.js';
import {TOKEN_NAMES,TOKEN_COLORS} from './tokens.js';
import {boardMap} from './board-map.js';
import {createBoardMotion} from './board-motion.js';
import {mountChronicle} from './chronicle.js';
import {createFlatActionQueue,mountOrderDraw} from './tv-presentation.js';
import {actionArtwork,actionTitles} from './action-artwork.js';
import {mountMotionOverlay} from './motion-overlay.js';
import {DICE_SETTLED,dicePresentation,frameOfMotion,revealedEvents,visiblePlayers,visibleTurn} from './motion-timeline.js';
import {serverNow} from './server-clock.js';
import {mountFinancialPresentation} from './financial-presentation.js';
import {makeRenderer} from './mobile-format.js';

const money = new Intl.NumberFormat('es-ES');
const phaseTitles = {roll:'Preparando la tirada',purchase:'Propiedad en venta',auction:'Subasta abierta',debt:'Pago pendiente',end:'Fin del turno',finished:'Partida terminada'};
const cameras = [['director','Director'],['aerial','Plano de la ciudad'],['street','A pie de calle']];
const pips = ['','⚀','⚁','⚂','⚃','⚄','⚅'];
const labels = {order:'Sorteo de salida',start:'Inauguración',turn:'Cambio de turno',roll:'Tirada','utility-roll':'Tirada para el servicio',move:'En ruta',jail:'Casa de Guardia',release:'Salida de custodia',card:'Carta de la ciudad',buy:'Compra de propiedad',auction:'Subasta',bid:'Puja',build:'Construcción',sell:'Venta de construcciones',mortgage:'Hipoteca',redeem:'Cancelación de hipoteca',trade:'Trato cerrado','trade-open':'Propuesta de trato','trade-counter':'Contraoferta','trade-reject':'Trato rechazado','trade-expire':'Propuesta caducada','trade-cancel':'Propuesta retirada',transfer:'Movimiento de dinero',bankrupt:'Bancarrota',win:'Victoria'};
const propertyOperations=new Set(['build','sell','mortgage','redeem']);

function createElement(tag, className, content) {
  const el=document.createElement(tag);
  if(className)el.className=className;
  if(content!=null)el.textContent=String(content);
  return el;
}

function mountRoster(host,motion) {
  let entries=new Map(),turnId;
  function createRow(id){
    const row=createElement('li','iu-tv-player'),portrait=createElement('img');
    const name=createElement('strong'),location=createElement('span'),body=createElement('div');
    const balance=createElement('b'),amount=document.createTextNode('');
    row.dataset.playerId=id;balance.dataset.balanceId=id;
    body.append(name,location);balance.append(amount);row.append(portrait,body,balance);
    return {row,portrait,name,location,amount};
  }
  function showTurn(behavior='auto'){
    const row=entries.get(turnId)?.row;
    if(!row||!host.clientHeight)return;
    const viewport=host.getBoundingClientRect(),bounds=row.getBoundingClientRect();
    const top=bounds.top-viewport.top,bottom=bounds.bottom-viewport.top-host.clientHeight;
    const offset=top<0?top:Math.max(0,bottom);
    if(Math.abs(offset)>.5)host.scrollTo({top:host.scrollTop+offset,behavior});
  }
  const resize=new ResizeObserver(()=>showTurn());
  resize.observe(host);
  return {
    update(players,activeId){
      const reordered=entries.size!==players.length||players.some((player,index)=>host.children[index]?.dataset.playerId!==player.id);
      if(reordered){
        entries=new Map(players.map(({id})=>[id,entries.get(id)??createRow(id)]));
        host.replaceChildren(...[...entries.values()].map(view=>view.row));
      }
      for(const player of players){
        const {row,portrait,name,location,amount}=entries.get(player.id);
        const active=player.id===activeId;
        const src='./assets/city/tokens/'+player.token+'.webp';
        if(portrait.getAttribute('src')!==src){
          portrait.src=src;portrait.alt=TOKEN_NAMES[player.token];
          row.style.setProperty('--player',TOKEN_COLORS[player.token]);
        }
        row.classList.toggle('is-active',active);
        row.classList.toggle('is-out',player.bankrupt);
        if(active)row.setAttribute('aria-current','true');else row.removeAttribute('aria-current');
        const place=player.bankrupt?'En bancarrota':player.jailed?'En custodia':BOARD[player.position]?.name??'';
        if(name.textContent!==player.name)name.textContent=player.name;
        if(location.textContent!==place)location.textContent=place;
        const cash=player.bankrupt?'—':money.format(player.cash)+' ¤';
        if(amount.data!==cash)amount.data=cash;
      }
      const changed=turnId!==activeId,behavior=turnId&&changed&&!motion.matches?'smooth':'auto';
      turnId=activeId;
      if(changed||reordered)showTurn(behavior);
    },
    dispose(){resize.disconnect();},
  };
}

export function mountTV(host, initialState) {
  host.innerHTML=`<section class="iu-tv">
    <div class="iu-tv-stage">
      <div class="iu-tv-map" aria-label="Tablero con las posiciones de los jugadores"></div>
      <div class="iu-tv-render"></div>
      <div class="iu-tv-turn"><span></span><h2></h2></div>
      <div class="iu-tv-lens"><button type="button" data-camera title="Cambiar cámara">Director</button> <button type="button" data-flat>Ver tablero 2D</button></div>
      <div class="iu-tv-event" aria-live="polite"><img class="iu-event-art" alt="" hidden><div><div class="iu-tv-event-type"></div><p></p><small class="iu-event-details" hidden></small><div class="iu-tv-bidder" hidden></div><button type="button" class="iu-tv-auction" aria-haspopup="dialog" hidden>Ver subasta</button></div></div>
    </div>
    <aside class="iu-tv-aside"><h3>Orden de juego</h3><ol class="iu-tv-roster" aria-label="Orden de juego" tabindex="0"></ol>
      <section class="iu-tv-dice"><span>Última tirada</span><b></b></section>
    </aside></section>`;
  const select=s=>host.querySelector(s);
  const stage=select('.iu-tv-stage');
  const button=select('[data-camera]'),flat=select('[data-flat]');
  const renderHost=select('.iu-tv-render');
  const liteMap=select('.iu-tv-map');
  const motion2D=createBoardMotion(liteMap);
  const roster=select('.iu-tv-roster');
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const turnRoster=mountRoster(roster,motion);
  // El fondo del anfitrión y sus diálogos comparten el contexto de apilamiento.
  const dialogs=initialState.host?host:stage;
  const finance=mountFinancialPresentation({stage:dialogs,rows:roster,sceneVisible:()=>Boolean(renderer),openDialog:dialog=>openGameDialog(dialog,state.host)});
  const auction=mountAuctionPresentation(dialogs,{openDialog:dialog=>openGameDialog(dialog,state.host)});
  const bidder=select('.iu-tv-bidder'),renderBidder=makeRenderer(bidder);
  select('.iu-tv-auction').onclick=auction.show;
  const journal=mountChronicle(select('.iu-tv-aside'));
  const orderDraw=mountOrderDraw(stage);
  let state=initialState, renderer, disposed=false, generation=0, cameraIndex=0, run3D, lastEvent=-1, currentCue=null, flatCue=null;
  const flatActions=createFlatActionQueue(event=>{flatCue=event;showEvent(state.game);});
  const playback=mountMotionOverlay(stage,{
    drawDice:()=>!renderer,
    onPhaseChange:()=>showPresentation(state.game),
  });
  let flatChosen=false;
  flat.onclick=()=>{
    flatChosen=!flatChosen;
    flat.textContent=flatChosen?'Ver ciudad 3D':'Ver tablero 2D';
    if(flatChosen)unload();
    else void load3D();
  };
  function set3D(visible) {
    stage.classList.toggle('has-scene',visible);
    liteMap.setAttribute('aria-hidden',String(visible));
    button.hidden=!visible;
    if(visible&&state.game){motion2D.update(state.game,{visible:false});flatActions.update(state.game,false);}
    if(!disposed){playback.update(state.game);showPresentation(state.game);}
  }
  function unload(){
    generation++;
    renderer?.dispose();
    renderer=null;
    currentCue=null;
    set3D(false);
    if(!disposed&&state.game){liteMap.innerHTML=boardMap(state.game);motion2D.update(state.game);}
  }
  function fallback(){
    flatChosen=true;flat.textContent='Ver ciudad 3D';unload();
  }
  async function load3D(){
    const version=++generation;
    try {
      const {createCity}=await import('./tv-scene.js');
      if(disposed||version!==generation)return;
      const current=await createCity(renderHost,{
        tokens:state.game.players.map(({token})=>token),
        onLoss:fallback,
        onCue:event=>{currentCue=event;showEvent(state.game);},
        isCancelled:()=>disposed||version!==generation,
      });
      if(disposed||version!==generation){current.dispose();return;}
      renderer=current;
      renderer.setCamera(cameras[cameraIndex][0]);
      renderer.update(state.game,true);
      set3D(true);
    } catch(error){
      if(disposed||version!==generation)return;
      fallback();
      console.warn('La TV muestra el plano cenital de la ciudad.',error);
    }
  }
  button.onclick=()=>{
    cameraIndex=(cameraIndex+1)%cameras.length;
    button.textContent=cameras[cameraIndex][1];
    renderer?.setCamera(cameras[cameraIndex][0]);
    playback.update(state.game);
  };
  function showEvent(game){
    if(disposed||!game)return;
    const active=game.players.find(p=>p.id===game.turnId);
    const timed=frameOfMotion(game.motion,serverNow());
    const cue=timed?(timed.waiting?null:game.events.find(e=>e.seq===timed.clip.seq)):(renderer?currentCue:flatCue);
    const last=timed?cue:cue||game.events.at(-1);
    let title=labels[last?.type]||actionTitles[last?.type]||(timed?'Tirada en curso':'Actualidad');
    let text=timed?.clip.dice&&timed.progress<DICE_SETTLED?'Los dados están en camino.':last?.text||(timed?'Resolviendo la acción.':'La ciudad abre sus puertas.');
    let illustration=last?.type, tileId=last?.tile;
    if(last?.type==='transfer'){
      const payer=game.players.find(p=>p.id===last.payer)?.name??'La banca';
      const recipient=game.players.find(p=>p.id===last.recipient)?.name??'la banca';
      title=last.payer?'Pago':'Cobro';
      text=payer+' paga '+money.format(last.amount)+' ¤ a '+recipient+'.';
      illustration=last.payer?'payment':'cash';
    }else if(last?.developments?.length>1&&last.type==='build')title='Construcción en el barrio';
    else if(last?.developments?.length>1&&last.type==='sell')title='Venta de construcciones del barrio';
    else if(last?.developments?.some(change=>change.from!==5&&change.to===5))title='Construcción de hotel';
    else if(last?.type==='buy'&&last.auction)title='Subasta adjudicada';
    const activeAuction=timed?null:game.auction;
    if(activeAuction){
      title='Subasta · '+BOARD[activeAuction.tile].name;
      text='';
      illustration='auction';tileId=activeAuction.tile;
    }else if(!timed&&!cue&&game.phase==='purchase'&&active){
      title='Propiedad en venta';
      const tile=BOARD[active.position];text=active.name+' puede comprar '+tile.name+' por '+money.format(tile.price)+' ¤.';
      illustration='buy';tileId=tile.id;
    }
    const art=select('.iu-event-art'),src=actionArtwork(illustration,tileId);
    const details=select('.iu-event-details'),facts=[];
    renderBidder(activeAuction?auctionLeaderCard(game,activeAuction)+auctionBidderCard(game,activeAuction):'');
    bidder.hidden=!activeAuction;
    if(last&&propertyOperations.has(illustration)){
      const owner=game.players.find(p=>p.id===last.actor);
      if(owner)facts.push(owner.name);
      if(Number.isFinite(last.amount))facts.push((last.amount>0?'+':'')+money.format(last.amount)+' ¤');
    }else if(!activeAuction&&last?.type==='transfer'&&last.reason)facts.push(last.reason);
    details.textContent=facts.join(' · ');
    details.hidden=!facts.length;
    if(src&&art.getAttribute('src')!==src)art.src=src;
    art.hidden=!src;
    select('.iu-tv-event-type').textContent=title;
    const body=select('.iu-tv-event p');
    body.textContent=text;
    body.hidden=!text;
    if(last?.seq!==lastEvent){
      lastEvent=last?.seq;
      if(!motion.matches&&state.settings.effects)select('.iu-tv-event').animate?.([{opacity:.45,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:240});
    }
  }
  function showPresentation(game){
    if(disposed||!game?.players)return;
    const now=serverNow(),timed=frameOfMotion(game.motion,now);
    const display={...game,...visibleTurn(game,now),events:revealedEvents(game,now)};
    const active=game.players.find(p=>p.id===display.turnId);
    const players=visiblePlayers(game,now);
    turnRoster.update(players,display.turnId);
    finance.update(game);
    const phase=timed?(labels[timed.clip.type]||actionTitles[timed.clip.type]):phaseTitles[game.phase];
    select('.iu-tv-turn span').textContent='Turno '+display.turn+' · '+(phase||'Partida');
    select('.iu-tv-turn h2').textContent=active?.name||'Imperio Urbano';
    select('.iu-tv-turn').style.setProperty('--player',TOKEN_COLORS[active?.token??0]);
    const dice=select('.iu-tv-dice b');
    const {values}=dicePresentation(game,now);
    dice.textContent=values?.length===2?values.map(v=>pips[v]).join(' '):'—';
    dice.setAttribute('aria-label',values?.join(' y ')||'Sin tirada');
    showEvent(game);
    journal.update(display);
    const activeAuction=timed?null:game.auction;
    select('.iu-tv-auction').hidden=!activeAuction;
    auction.update(display,{auction:activeAuction,canOpen:!timed});
    if(!timed)flatActions.update(game,!renderer);
  }
  function update(next) {
    state=next;
    const game=state.game;
    if(!game?.players)return;
    playback.update(game);
    showPresentation(game);
    if(!renderer)liteMap.innerHTML=boardMap(game);
    motion2D.update(game,{visible:!renderer});
    orderDraw.update(game);
    const effect=Boolean(state.settings.effects);
    flat.hidden=!effect;
    if(run3D!==effect){
      run3D=effect;
      if(effect&&!flatChosen)void load3D();else unload();
    }
    renderer?.update(game);
  }
  set3D(false);
  update(initialState);
  return {update,dispose(){disposed=true;turnRoster.dispose();journal.dispose();orderDraw.dispose();motion2D.dispose();playback.dispose();flatActions.dispose();finance.dispose();auction.dispose();unload();host.replaceChildren();}};
}

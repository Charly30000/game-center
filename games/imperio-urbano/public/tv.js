import {BOARD,TOKEN_COLORS} from './board-data.js';
import {TOKEN_NAMES} from './tv-space.js';
import {boardMap} from './board-map.js';
import {createBoardMotion} from './board-motion.js';
import {mountChronicle} from './chronicle.js';
import {actionArtwork,createFlatActionQueue,mountOrderDraw} from './tv-presentation.js';
import {mountMotionOverlay} from './motion-overlay.js';
import {DICE_SETTLED,dicePresentation,frameOfMotion,revealedEvents,visiblePlayers} from './motion-timeline.js';
import {serverNow} from './server-clock.js';
import {mountFinancialPresentation} from './financial-presentation.js';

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

function drawRoster(host, game) {
  const rows=game.players.map(player=>{
    const row=createElement('li','iu-tv-player');
    row.style.setProperty('--player',TOKEN_COLORS[player.token]);
    row.classList.toggle('is-active',player.id===game.turnId);
    row.classList.toggle('is-out',player.bankrupt);
    const portrait=createElement('img');
    portrait.src='./assets/city/tokens/'+player.token+'.webp';
    portrait.alt=TOKEN_NAMES[player.token];
    const body=createElement('div');
    body.append(createElement('strong',null,player.name),createElement('span',null,
      player.bankrupt?'En bancarrota':player.jailed?'En custodia':BOARD[player.position]?.name));
    const balance=createElement('b',null,player.bankrupt?'—':money.format(player.cash)+' ¤');
    balance.dataset.balanceId=player.id;
    row.append(portrait,body,balance);
    return row;
  });
  host.replaceChildren(...rows);
}

export function mountTV(host, initialState) {
  host.innerHTML=`<section class="iu-tv">
    <div class="iu-tv-stage">
      <div class="iu-tv-map" aria-label="Tablero con las posiciones de los jugadores"></div>
      <div class="iu-tv-render"></div>
      <div class="iu-tv-turn"><span></span><h2></h2></div>
      <div class="iu-tv-lens"><button type="button" data-camera title="Cambiar cámara">Director</button> <button type="button" data-flat>Ver tablero 2D</button></div>
      <div class="iu-tv-event" aria-live="polite"><img class="iu-event-art" alt="" hidden><div><div class="iu-tv-event-type"></div><p></p><small class="iu-event-details" hidden></small></div></div>
    </div>
    <aside class="iu-tv-aside"><h3>Orden de juego</h3><ol class="iu-tv-roster"></ol>
      <section class="iu-tv-dice"><span>Última tirada</span><b></b></section>
    </aside></section>`;
  const select=s=>host.querySelector(s);
  const stage=select('.iu-tv-stage');
  const button=select('[data-camera]'),flat=select('[data-flat]');
  const renderHost=select('.iu-tv-render');
  const liteMap=select('.iu-tv-map');
  const motion2D=createBoardMotion(liteMap);
  const roster=select('.iu-tv-roster');
  const finance=mountFinancialPresentation({stage,rows:roster});
  const journal=mountChronicle(select('.iu-tv-aside'),stage);
  const orderDraw=mountOrderDraw(stage);
  let state=initialState, renderer, disposed=false, generation=0, cameraIndex=0, run3D, lastEvent=-1, currentCue=null, flatCue=null;
  const flatActions=createFlatActionQueue(event=>{flatCue=event;showEvent(state.game);});
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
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
      const current=await createCity(renderHost,{onLoss:fallback,onCue:event=>{currentCue=event;showEvent(state.game);},isCancelled:()=>disposed||version!==generation});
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
    let title=labels[last?.type]||(timed?'Tirada en curso':'Actualidad');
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
    if(!timed&&!cue&&game.auction){
      title='Subasta · '+BOARD[game.auction.tile].name;
      const leader=game.players.find(p=>p.id===game.auction.leader);
      text=leader?leader.name+' ofrece '+money.format(game.auction.bid)+' ¤.':'La mesa está abierta a las primeras pujas.';
      illustration='auction';tileId=game.auction.tile;
    }else if(!timed&&!cue&&game.phase==='purchase'&&active){
      title='Propiedad en venta';
      const tile=BOARD[active.position];text=active.name+' puede comprar '+tile.name+' por '+money.format(tile.price)+' ¤.';
      illustration='buy';tileId=tile.id;
    }
    const art=select('.iu-event-art'),src=actionArtwork(illustration,tileId);
    const details=select('.iu-event-details'),facts=[];
    if(last&&propertyOperations.has(illustration)){
      const owner=game.players.find(p=>p.id===last.actor);
      if(owner)facts.push(owner.name);
      if(Number.isFinite(last.amount))facts.push((last.amount>0?'+':'')+money.format(last.amount)+' ¤');
    }else if(illustration==='payment'&&last?.reason)facts.push(last.reason);
    details.textContent=facts.join(' · ');
    details.hidden=!facts.length;
    if(src&&art.getAttribute('src')!==src)art.src=src;
    art.hidden=!src;
    select('.iu-tv-event-type').textContent=title;
    select('.iu-tv-event p').textContent=text;
    if(last?.seq!==lastEvent){
      lastEvent=last?.seq;
      if(!motion.matches&&state.settings.effects)select('.iu-tv-event').animate?.([{opacity:.45,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:240});
    }
  }
  function showPresentation(game){
    if(disposed||!game?.players)return;
    const now=serverNow(),timed=frameOfMotion(game.motion,now);
    const active=game.players.find(p=>p.id===game.turnId);
    const players=visiblePlayers(game,now);
    drawRoster(roster,{...game,players});
    finance.update(game);
    const phase=timed?labels[timed.clip.type]:phaseTitles[game.phase];
    select('.iu-tv-turn span').textContent='Turno '+game.turn+' · '+(phase||'Partida');
    select('.iu-tv-turn h2').textContent=active?.name||'Imperio Urbano';
    select('.iu-tv-turn').style.setProperty('--player',TOKEN_COLORS[active?.token??0]);
    const dice=select('.iu-tv-dice b');
    const {values}=dicePresentation(game,now);
    dice.textContent=values?.length===2?values.map(v=>pips[v]).join(' '):'—';
    dice.setAttribute('aria-label',values?.join(' y ')||'Sin tirada');
    showEvent(game);
    journal.update({...game,events:revealedEvents(game,now)},state.settings.effects);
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
  return {update,dispose(){disposed=true;journal.dispose();orderDraw.dispose();motion2D.dispose();playback.dispose();flatActions.dispose();finance.dispose();unload();host.replaceChildren();}};
}

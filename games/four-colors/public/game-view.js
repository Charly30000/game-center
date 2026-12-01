import {config} from './game-config.js';
import {escape} from './views.js';
import {seatPositions} from './table-layout.js';
import {installCardDrag} from './card-drag.js';
import {createTableEffects} from './table-effects.js';
import {installDiscardSize} from './discard-size.js';

const COLORS={red:'Rojo',yellow:'Amarillo',green:'Verde',blue:'Azul'};
const VALUES={skip:'Bloqueo',reverse:'Cambio de sentido',draw2:'+2',draw4:'+4',wild:'Cambio de color'};
const label=card=>`${VALUES[card.value]||card.value}${card.color==='wild'?'':` · ${COLORS[card.color]}`}`;
const asset=face=>new URL(`./assets/cards/2d/${face}.png`,import.meta.url).href;

export function createGameView(host,{action}){
  host.innerHTML=`<div class="fc-game"><div class="fc-hud"><strong data-turn aria-live="polite"></strong><span class="fc-color"></span><span data-direction></span><div class="fc-turn-banner" role="status"><strong></strong><span></span></div></div>
    <div class="fc-arena"><div class="fc-opponents" aria-label="Participantes alrededor de la mesa"></div>
    <div class="fc-table"><span class="fc-table-mark" aria-hidden="true">4<span>COLORS</span></span>
      <svg class="fc-direction-ring" viewBox="0 0 1000 600" preserveAspectRatio="none" role="img"><title>Sentido de juego</title><defs><marker id="fc-direction-arrow" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M1 1L11 6L1 11Z"/></marker></defs><path class="fc-direction-path" d="M555 48 A448 252 0 1 1 445 48" marker-end="url(#fc-direction-arrow)"/></svg>
      <div class="fc-center"><div class="fc-stock-area"><button class="fc-stock" data-game-action="draw" disabled aria-describedby="fc-stock-caption"><img src="${asset('back')}" alt=""></button><div class="fc-stock-counters" id="fc-stock-caption"><span class="fc-stock-label">Mazo</span><span class="fc-stock-count" data-stock role="status" aria-live="polite"></span><span class="fc-recycles" role="status" aria-live="polite"></span></div></div><div class="fc-discard-area"><div class="fc-discard" aria-label="Pila de descarte"><div class="fc-pile"></div><div class="fc-scene" aria-hidden="true"></div></div><span class="fc-discard-count" role="status" aria-live="polite"></span></div></div>
      <span class="fc-drop-hint">Suelta tu carta aquí</span><p class="fc-event" aria-live="polite"></p><span class="fc-debt" hidden></span></div></div>
    <div class="fc-bottom"><div class="fc-hand" aria-label="Tus cartas"><div class="fc-hand-track"></div></div><div class="fc-actions"></div><p class="fc-spectator">Sigue la mesa en directo. Las cartas de cada jugador son privadas.</p></div></div><div class="fc-color-picker" hidden></div>`;
  const root=host.querySelector('.fc-game'),track=host.querySelector('.fc-hand-track'),picker=host.querySelector('.fc-color-picker'),table=host.querySelector('.fc-table'),stock=host.querySelector('.fc-stock');
  const effects=createTableEffects({host,asset}),origins=new Map();
  let state,busy=false,connected=true,announce=false,selected=null,restoreTarget,disposed=false,scene,scenePromise,handKey='',rosterKey='',pileKey='',revision=-1;
  const discardSize=installDiscardSize(host,{getSceneFootprint:()=>scene?.getFootprint()});
  const name=id=>state.players.find(player=>player.id===id)?.name||'Jugador';
  const myTurn=()=>Boolean(state?.phase==='playing'&&state.role==='player'&&state.me?.playing&&state.game.turnId===state.me.id);
  const canPlay=id=>connected&&myTurn()&&!busy&&picker.hidden&&state.me.privateData.playable.includes(id);
  const drag=installCardDrag({host,track,table,canDrag:canPlay,onDrop(id,rect){const card=state.me.privateData.hand.find(card=>card.id===id);if(card)choose(card,track.querySelector(`[data-card="${id}"]`),rect);}});

  async function send(type,payload={}){
    if(!connected||busy||state.phase!=='playing')return;busy=true;renderActions();
    try{await action(type,{...payload,revision:state.game.revision});}finally{busy=false;if(!disposed)renderActions();}
  }
  function closePicker(){picker.hidden=true;selected=null;restoreTarget?.focus();}
  const needsPass=()=>connected&&myTurn()&&state.game.awaitingPass&&!state.game.pendingDraw&&!state.me.privateData.playable.length;
  function openPass(){
    if(!needsPass())return;
    selected=null;restoreTarget=host.querySelector('.fc-actions [data-game-action="pass"]');picker.hidden=false;
    picker.innerHTML='<div class="fc-picker-panel fc-pass-panel" role="dialog" aria-modal="true" aria-labelledby="fc-pass-title"><h2 id="fc-pass-title">No tienes cartas para jugar</h2><p>Has completado el robo y ninguna carta es compatible con la mesa. Confirma para pasar al siguiente jugador.</p><button data-confirm-pass>Pasar turno</button></div>';
    picker.querySelector('[data-confirm-pass]').focus();
  }
  function syncPassDialog(){
    const confirm=picker.querySelector('[data-confirm-pass]');
    if(!needsPass()){
      if(confirm&&!picker.hidden)closePicker();
      return;
    }
    if(confirm&&!picker.hidden)confirm.disabled=busy;
    else if(!busy)openPass();
  }
  function choose(card,button,rect=button?.getBoundingClientRect()){
    if(!canPlay(card.id))return;
    if(rect)origins.set(card.id,rect);
    if(card.color!=='wild'||state.settings.colorChoice==='random'){send('play',{cardId:card.id,announce});return;}
    selected=card;restoreTarget=button;picker.hidden=false;
    picker.innerHTML=`<div class="fc-picker-panel" role="dialog" aria-modal="true" aria-labelledby="fc-color-title"><h2 id="fc-color-title">Elige el siguiente color</h2><div>${Object.entries(COLORS).map(([color,text])=>`<button data-color="${color}" class="color-${color}">${text}</button>`).join('')}</div><button data-close-color>Volver</button></div>`;
    picker.querySelector('button').focus();
  }
  function renderActions(){
    if(!state)return;
    const game=state.game,me=state.me,active=myTurn(),playable=me?.privateData?.playable||[];
    const canDraw=connected&&active&&!busy&&!game.drawn&&!game.awaitingPass&&(game.pendingDraw>0||!playable.length);
    stock.disabled=!canDraw;stock.classList.toggle('can-draw',canDraw);
    stock.setAttribute('aria-label',canDraw?game.pendingDraw?`Robar ${game.pendingDraw} cartas del mazo`:'Robar cartas del mazo':'Mazo de robo');
    host.querySelector('.fc-stock-label').textContent=canDraw?game.pendingDraw?`Robar +${game.pendingDraw}`:'Toca para robar':'Mazo';
    root.classList.toggle('is-my-turn',active);root.classList.toggle('is-draw-turn',canDraw);
    const banner=host.querySelector('.fc-turn-banner');
    banner.querySelector('strong').textContent=active?'¡Es tu turno!':'Espera tu turno';
    banner.querySelector('span').textContent=active?needsPass()?'Confirma el pase para continuar':canDraw?'Toca el mazo para robar cartas':game.drawn?'Juega la carta robada':'Arrastra una carta al tablero o tócala':`Está jugando ${name(game.turnId)}`;
    host.querySelector('.fc-actions').innerHTML=state.role!=='player'||!me?.playing?'':
      `${game.awaitingPass&&active&&!game.pendingDraw&&!playable.length?`<button data-game-action="pass" ${busy||!connected?'disabled':''}>Pasar turno</button>`:''}
      ${me.privateData.hand.length===2?`<button data-game-action="arm" aria-pressed="${announce}" ${!active?'disabled':''}>¡Última! ${announce?'<span class="ui-icon" data-icon="check" aria-hidden="true"></span>':''}</button>`:''}
      ${game.catchable===me.id?'<button data-game-action="announce">¡Última!</button>':game.catchable?'<button data-game-action="catch">¡Te pillé!</button>':''}
      <span class="fc-hand-count">${me.privateData.hand.length} cartas</span>`;
    host.querySelectorAll('.fc-actions [data-game-action]').forEach(button=>button.disabled||button.toggleAttribute('disabled',busy||state.phase!=='playing'));
    syncPassDialog();
  }
  function eventText(event){
    if(!event||event.kind==='start')return 'Iguala el color, el número o el símbolo. ¡A jugar!';
    if(event.kind==='play')return `${name(event.playerId)} juega ${label(event.card)}${event.card.color==='wild'?` → ${COLORS[event.color]}`:''}`;
    if(event.kind==='draw')return `${name(event.playerId)} roba ${event.count} carta${event.count===1?'':'s'}`;
    if(event.kind==='announce')return `${name(event.playerId)}: ¡Última!`;
    if(event.kind==='caught')return `${name(event.playerId)} olvidó avisar: +${event.count} cartas`;
    return `${name(event.playerId)} pasa turno`;
  }
  function seatRect(id){
    const node=state.role==='player'&&id===state.me?.id?host.querySelector('.fc-hand'):host.querySelector(`[data-seat="${id}"]`);
    const rect=(node||stock).getBoundingClientRect();
    return {left:Math.max(0,Math.min(innerWidth-64,rect.left)),top:Math.max(0,Math.min(innerHeight-64,rect.top)),width:Math.min(100,rect.width),height:Math.min(100,rect.height)};
  }
  function animateEvent(event,previous){
    if(event.kind==='play'){
      const target=host.querySelector('.fc-discard').getBoundingClientRect();
      const destination={left:target.left+target.width*.2,top:target.top+target.height*.1,width:target.width*.6,height:target.height*.8};
      effects.play(event.card,origins.get(event.card.id)||seatRect(event.playerId),destination);origins.delete(event.card.id);
      const color=event.card.color==='wild'?event.color:null;
      const player=state.players.find(player=>player.id===event.playerId);
      const lastCard=previous.game.counts[event.playerId]!==1&&state.game.counts[event.playerId]===1?{name:name(event.playerId),avatar:config.avatars[player?.avatar??0]}:null;
      if(event.pendingDraw)effects.message({kind:'penalty',title:'¡Penalización acumulada!',value:`+${event.pendingDraw}`,detail:`${name(event.playerId)} juega ${VALUES[event.card.value]}`,color,colors:COLORS,lastCard});
      else if(color)effects.message({kind:'color',title:state.settings.colorChoice==='random'?'El azar elige el color':`${name(event.playerId)} elige`,detail:COLORS[color],color,colors:COLORS,lastCard});
      else if(lastCard)effects.message({kind:'last-card',title:'¡Última carta!',detail:lastCard.name,lastCard});
      for(const draw of event.draws||[])effects.draw(draw.count,stock.getBoundingClientRect(),seatRect(draw.playerId));
    }else if(event.kind==='draw'||event.kind==='caught'){
      effects.draw(event.count,stock.getBoundingClientRect(),seatRect(event.playerId));
      effects.message({kind:'draw',title:event.kind==='caught'?'¡Te pillaron!':'Robando cartas',value:`+${event.count}`,detail:`${name(event.playerId)} recibe ${event.count} carta${event.count===1?'':'s'}`});
    }
  }
  function update(next){
    const previous=state,wasMyTurn=myTurn();state=next;const game=state.game,me=state.me,changed=revision!==game.revision;
    if(changed){drag.cancel();if(!picker.hidden)closePicker();announce=false;revision=game.revision;}
    const participant=state.role==='player'&&me?.playing;
    root.classList.toggle('fc-tv',!participant);root.dataset.color=game.color;root.dataset.revision=game.revision;
    host.querySelector('[data-turn]').textContent=myTurn()?'¡Es tu turno!':`Turno de ${name(game.turnId)}`;
    const color=host.querySelector('.fc-color');color.className=`fc-color color-${game.color}`;color.textContent=COLORS[game.color];
    const direction=game.direction===1?'Sentido horario':'Sentido antihorario';
    host.querySelector('[data-direction]').textContent=`${game.direction===1?'↻':'↺'} ${direction}`;
    const ring=host.querySelector('.fc-direction-ring');ring.classList.toggle('is-reversed',game.direction===-1);ring.setAttribute('aria-label',direction);
    host.querySelector('[data-stock]').textContent=`${game.deckCount} cartas`;
    const recycles=host.querySelector('.fc-recycles'),recycleLabel=`Mazo restablecido ${game.recycleCount} ${game.recycleCount===1?'vez':'veces'} con cartas del descarte`;
    recycles.innerHTML=`<span class="fc-recycles-prefix">Mazo </span>rehecho: ${game.recycleCount}`;recycles.title=recycleLabel;recycles.setAttribute('aria-label',recycleLabel);
    const discarded=game.totalDiscarded??game.discardCount??game.pile.length,discardCounter=host.querySelector('.fc-discard-count');
    discardCounter.textContent=`${discarded} ${discarded===1?'descartada':'descartadas'}`;
    const discardLabel=`${discarded} cartas descartadas en total; ${game.discardCount??game.pile.length} actualmente en la pila`;
    discardCounter.title=discardLabel;discardCounter.setAttribute('aria-label',discardLabel);
    host.querySelector('.fc-debt').hidden=!game.pendingDraw;host.querySelector('.fc-debt').innerHTML=`<b>+${game.pendingDraw}</b><span>por robar</span>`;
    host.querySelector('.fc-event').textContent=eventText(game.lastEvent);
    const opponents=game.order.map(id=>state.players.find(player=>player.id===id)),anchor=participant?game.order.indexOf(me.id):-1,positions=seatPositions(opponents.length,anchor);
    const roster=JSON.stringify([anchor,opponents.map(player=>[player.id,player.name,player.avatar,player.online,game.counts[player.id],player.id===game.turnId])]);
    if(roster!==rosterKey){
      rosterKey=roster;host.querySelector('.fc-opponents').innerHTML=opponents.map((player,index)=>`<article data-seat="${player.id}" class="fc-seat ${player.id===game.turnId?'is-active':''} ${player.id===me?.id?'is-me':''}" style="--seat-x:${positions[index].x}%;--seat-y:${positions[index].y}%" title="${escape(player.name)}" ${player.id===game.turnId?'aria-current="true"':''}><img src="${escape(config.avatars[player.avatar])}" alt="" width="40" height="40"><div><strong>${escape(player.name)}${player.bot?' · Bot':''}</strong><span>${game.counts[player.id]} carta${game.counts[player.id]===1?'':'s'}${player.online?'':' · Sin conexión'}</span></div>${player.id===game.turnId?'<em>SU TURNO</em>':player.id===me?.id?'<em>TÚ</em>':''}${game.counts[player.id]===1?'<b aria-label="Última carta">!</b>':''}</article>`).join('');
    }
    const pile=JSON.stringify(game.pile.map(card=>card.id));
    if(pile!==pileKey){pileKey=pile;host.querySelector('.fc-pile').innerHTML=game.pile.map((card,index)=>`<img src="${asset(card.face)}" alt="${index===game.pile.length-1?escape(label(card)):''}" style="--i:${index};--angle:${(Number(card.id.slice(1))*13%23)-11}deg" width="256" height="384">`).join('');}
    const cards=me?.privateData?.hand||[],playable=me?.privateData?.playable||[],oldCards=new Set(previous?.me?.privateData?.hand?.map(card=>card.id)||[]);
    const key=JSON.stringify([cards.map(card=>card.id),playable,participant,state.phase]);
    if(key!==handKey){
      handKey=key;const focused=document.activeElement?.dataset.card,scroll=host.querySelector('.fc-hand').scrollLeft;
      track.innerHTML=participant?cards.map(card=>`<button class="fc-card ${playable.includes(card.id)&&state.phase==='playing'?'is-playable':''} ${previous&&!oldCards.has(card.id)?'is-new-card':''}" data-card="${card.id}" ${!playable.includes(card.id)||state.phase!=='playing'?'disabled':''} aria-label="${escape(label(card))}${playable.includes(card.id)?', jugar':''}"><img src="${asset(card.face)}" alt="" width="256" height="384" draggable="false"></button>`).join(''):'';
      host.querySelector('.fc-hand').scrollLeft=scroll;if(focused)track.querySelector(`[data-card="${focused}"]`)?.focus({preventScroll:true});
    }
    renderActions();
    if(myTurn()&&!wasMyTurn)effects.showTurn(true);else if(!myTurn())effects.showTurn(false);
    if(previous&&changed)animateEvent(game.lastEvent,previous);
    if(state.settings.effects&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!scenePromise){
      scenePromise=import('./scene.js').then(module=>disposed?null:module.createTableScene(host.querySelector('.fc-scene'),{fitCards:participant})).then(value=>{if(disposed){value?.dispose();return;}scene=value;scene?.update(state.game);}).catch(()=>{});
    }
    scene?.update(game);
    discardSize.schedule();
  }
  function click(event){
    const button=event.target.closest('button');if(!button||button.disabled||busy)return;
    if(button.dataset.card){const card=state.me.privateData.hand.find(card=>card.id===button.dataset.card);if(card)choose(card,button);}
    if(button.dataset.gameAction==='arm'){announce=!announce;renderActions();return;}
    if(button.dataset.gameAction==='pass'||button.hasAttribute('data-confirm-pass')){
      if(needsPass()){closePicker();send('pass');}
      return;
    }
    if(button.dataset.gameAction)send(button.dataset.gameAction);
    if(button.dataset.color&&selected){const card=selected;closePicker();send('play',{cardId:card.id,color:button.dataset.color,announce});}
    if(button.hasAttribute('data-close-color'))closePicker();
  }
  function keys(event){
    if(picker.hidden)return;
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(!picker.querySelector('[data-confirm-pass]'))closePicker();}
    if(event.key==='Tab'){
      const buttons=[...picker.querySelectorAll('button')],first=buttons[0],last=buttons.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  }
  host.addEventListener('click',click);document.addEventListener('keydown',keys,true);
  const visibility=()=>{root.classList.toggle('is-paused',!connected||document.hidden);if(document.hidden)drag.cancel();else syncPassDialog();};document.addEventListener('visibilitychange',visibility);
  return {update,setOnline(online){if(connected===online)return;connected=online;if(!online){drag.cancel();effects.clear();if(!picker.hidden)closePicker();}visibility();renderActions();},dispose(){disposed=true;discardSize.dispose();drag.dispose();effects.dispose();origins.clear();scene?.dispose();host.removeEventListener('click',click);document.removeEventListener('keydown',keys,true);document.removeEventListener('visibilitychange',visibility);host.replaceChildren();}};
}

import {escape} from './views.js';
import {statisticsMarkup,statisticsPages} from './statistics.js';
import {createThemedDie} from './die-3d.js';
import {createStatisticsFit} from './statistics-fit.js';
import {createAnnouncementQueue} from './announcements.js';
import {boardLayout,colors} from './board-layout.js';
import {createBoardLayer} from './board-layer.js';
import {createBoardCamera} from './board-camera.js';
import {medalMarkup} from './podium.js';
import {createPlayerCameraSettings} from './player-camera-settings.js';

const pips={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const face=n=>`<span class="die-face face-${n}">${Array.from({length:9},(_,i)=>`<i class="${pips[n].includes(i)?'pip':''}"></i>`).join('')}</span>`;
export function createGameView(host,{action}){
  let state,layout,lastDie=null,statPage=0,busy=false,drag=null,clockOffset=0,selectedId=null,revision=null,openingKey=null,lastReady=null,lastPodiumKey=null;
  const animations=[],playerCameraSettings=createPlayerCameraSettings();
  host.innerHTML='<div class="game-announcement" role="status" aria-live="polite" hidden><div class="announcement-medal" hidden></div><strong></strong><span></span><button type="button" class="announcement-dismiss" aria-label="Cerrar aviso de turno" hidden></button></div><div class="parchis-table"><div class="board-stage"><svg class="parchis-board" viewBox="0 0 1000 1000" aria-label="Tablero de Parchís" role="group"></svg><div class="opening-draw" hidden></div><div class="board-dice-viewport"><div class="dice-zone"><button class="die-control" aria-label="Lanzar dado"><span class="die-flight"><span class="die-model"></span><span class="die-flat"></span></span></button></div></div></div><aside class="match-sidebar"><div class="play-guidance"><p class="play-instructions" data-status role="status"></p><div class="board-camera-controls" role="group" aria-label="Vista del tablero" hidden><button type="button" data-camera="out" aria-label="Reducir tablero" title="Reducir tablero"><span class="ui-icon" data-icon="minus" aria-hidden="true"></span></button><button type="button" data-camera="in" aria-label="Ampliar tablero" title="Ampliar tablero"><span class="ui-icon" data-icon="plus" aria-hidden="true"></span></button><button type="button" data-camera="center" aria-label="Centrar tablero" title="Centrar y ver el tablero completo"><span class="ui-icon" data-icon="focus" aria-hidden="true"></span><span>Centrar</span></button><label class="player-camera-follow" title="Seguir la ficha con zoom"><input type="checkbox" data-player-camera-follow checked aria-label="Seguir la ficha con zoom"><span>Seguir ficha</span></label></div></div><button class="statistics" aria-label="Cambiar estadísticas"></button><div class="move-choices" aria-label="Fichas que puedes mover"></div><p class="game-log"></p></aside></div>';
  const board=host.querySelector('svg'),dieButton=host.querySelector('.die-control'),flat=host.querySelector('.die-flat'),flight=host.querySelector('.die-flight');
  const camera=createBoardCamera(board,host.querySelector('.board-camera-controls'),host.querySelector('.dice-zone'));
  const layer=createBoardLayer(board,{onCameraFrame:view=>camera.setAutomaticView(view)}),announcements=createAnnouncementQueue(),announcement=host.querySelector('.game-announcement'),dismissButton=host.querySelector('.announcement-dismiss');
  const die3d=createThemedDie(host.querySelector('.die-model'));
  const statisticsFit=createStatisticsFit(host.querySelector('.statistics'));
  const followCheck=host.querySelector('[data-player-camera-follow]');
  followCheck.checked=playerCameraSettings.follow;
  followCheck.onchange=()=>{playerCameraSettings.setFollow(followCheck.checked);if(state)renderBoard();};
  flat.innerHTML=face(1);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now=()=>performance.now()+clockOffset;
  const legal=()=>state.game.phase==='move'&&now()>=state.game.notBefore?state.me?.privateData?.legalMoves||[]:[];
  const mine=()=>state.game.turnId===state.me?.id;
  async function send(type,payload={}){if(busy)return;busy=true;refreshControls();try{await action(type,{...payload,revision:state.game.revision});}finally{busy=false;refreshControls();}}
  function renderBoard(){layer.render({state,layout,selectedId,now:now(),reduced,followMovement:state.role==='player'?playerCameraSettings.follow:state.role==='tv'&&state.settings.tvFollowMovement});}
  function choosePiece(id){
    if(busy||!legal().some(m=>m.pieceId===id))return;
    if(selectedId===id){selectedId=null;send('move',{pieceId:id});}
    else{selectedId=id;renderBoard();renderChoices();refreshControls();}
  }
  function renderChoices(){
    host.querySelector('.move-choices').innerHTML=legal().map(m=>{const p=state.game.pieces.find(p=>p.id===m.pieceId);return `<button data-move="${escape(p.id)}" class="${selectedId===p.id?'chosen-counter':''}" aria-pressed="${selectedId===p.id}" aria-label="Seleccionar o confirmar ficha ${p.index+1}"><span class="counter-swatch" style="background:${colors[p.seat]}"></span></button>`;}).join('');
  }
  function renderOpening(){
    const g=state.game,panel=host.querySelector('.opening-draw'),round=g.orderRound;
    panel.hidden=g.phase!=='ordering';host.querySelector('.dice-zone').hidden=g.phase==='ordering';
    if(g.phase!=='ordering'||!round)return;
    panel.dataset.attempt=String(round.attempt);const elapsed=now()-round.startedAt,settled=elapsed>=round.duration,key=round.attempt+':'+settled;
    if(openingKey===key)return;openingKey=key;
    const positions=new Map();let position=1;for(const group of round.groups){for(const id of group.playerIds)positions.set(id,{first:position,last:position+group.playerIds.length-1});position+=group.playerIds.length;}
    panel.innerHTML=`<h3>Sorteo de turnos</h3><p>${settled?(round.unique?'Orden decidido. Las posiciones quedan fijadas.':'Los empates se resolverán dentro de cada grupo.'):round.attempt===1?'Primera tirada: todos lanzan.':'Solo relanzan los empatados · ronda '+round.attempt}</p><div class="starting-dice">${round.rolls.map(r=>{const p=g.players.find(p=>p.id===r.playerId),drawing=r.rolling&&!settled,rank=positions.get(r.playerId),fixed=!drawing&&rank.first===rank.last;return `<div data-opening-player="${escape(p.id)}" data-drawing="${drawing}" data-place="${fixed?rank.first:''}"><strong title="${escape(p.name)}">${escape(p.name)}</strong><span role="img" aria-label="${drawing?'Lanzando dado':'Resultado: '+r.value}" class="opening-die ${drawing?'is-spinning':''}" style="--delay:-${Math.max(0,elapsed)}ms">${face(drawing?1:r.value)}</span><small>${drawing?(round.attempt===1?'Lanzando…':'Grupo '+escape(r.groupId.replaceAll('.',' → '))):fixed?rank.first+'.º puesto':'Empate · puestos '+rank.first+'–'+rank.last}</small></div>`;}).join('')}</div>`;
  }
  function stats(){if(!state?.game)return;const panel=host.querySelector('.statistics'),scrollTop=panel.querySelector('.statistics-content')?.scrollTop||0;panel.innerHTML=statisticsMarkup(state,statPage);if(state.role==='tv')statisticsFit.schedule();else panel.querySelector('.statistics-content').scrollTop=scrollTop;}
  function animateDie(){
    const die=state.game.die;if(!die||die.id===lastDie)return;lastDie=die.id;
    for(const animation of animations)animation.cancel();animations.length=0;
    flat.innerHTML=face(die.value);
    const elapsed=Math.max(0,now()-die.startedAt);if(reduced||elapsed>=die.duration)return;
    const angle=(die.seed%41)-20,dx=die.impulse.x*180+(die.seed%2?100:-100),dy=die.impulse.y*140-120;
    animations.push(flight.animate([{transform:`translate(${dx}%,${dy}%) scale(.65) rotate(${angle}deg)`,offset:0},{transform:'translate(-35%,-130%) scale(1.1) rotate(-12deg)',offset:.42},{transform:'translate(15%,15%) scale(.92) rotate(6deg)',offset:.72},{transform:'translate(0,-25%) scale(1.02)',offset:.85},{transform:'translate(0,0) scale(1)',offset:1}],{duration:die.duration,delay:-elapsed,easing:'ease-out',fill:'both'}));
  }
  function refreshControls(){
    if(!state)return;const g=state.game,ready=now()>=g.notBefore;
    const podiumKey=(g.finishEvents||[]).filter(event=>now()>=event.startedAt).map(event=>event.id).join();if(ready!==lastReady||podiumKey!==lastPodiumKey){lastReady=ready;lastPodiumKey=podiumKey;renderBoard();renderChoices();}
    dieButton.dataset.value=String(g.die?.value||0);dieButton.dataset.rollId=String(g.die?.id||0);
    dieButton.disabled=busy||!mine()||g.phase!=='roll'||!ready;
    for(const b of host.querySelectorAll('[data-move]'))b.disabled=busy||!ready;
    renderOpening();
    const own=mine()&&!['ordering','rolling'].includes(g.phase);host.dataset.ownTurn=String(own);
    const cue=announcements.update(state,now());announcement.hidden=!cue;dismissButton.hidden=cue?.kind!=='turn';
    if(cue){announcement.dataset.kind=cue.kind;announcement.querySelector('strong').textContent=cue.title;announcement.querySelector('span').textContent=cue.detail;}
    const medal=announcement.querySelector('.announcement-medal');medal.hidden=!cue?.place;if(medal.dataset.place!==String(cue?.place||0)){medal.dataset.place=String(cue?.place||0);medal.innerHTML=cue?.place?medalMarkup(cue.place):'';}
    host.querySelector('.play-instructions').textContent=g.phase==='ordering'?'Sorteo de turnos: los empates se resuelven por grupos.':g.phase==='rolling'?'Espera a que termine el dado…':!ready?(g.animation&&now()<g.animation.startedAt+g.animation.duration?(g.animation.tracks.some(track=>track.motion==='direct')?'La ficha vuelve a casa…':'La ficha avanza casilla a casilla…'):'Preparando el siguiente turno…'):mine()?(g.phase==='roll'?(state.settings.effects?'Toca el dado o arrástralo para lanzarlo.':'Toca el dado para lanzar.'):`${g.bonus?'Premio: ':''}Cuenta ${g.steps}. ${selectedId?'Toca otra vez la ficha para confirmar.':'Toca una ficha para ver su destino.'}`):'Espera tu turno.';
  }
  dismissButton.onclick=event=>{event.stopPropagation();const focused=document.activeElement===dismissButton;announcements.dismissTurn();refreshControls();if(focused)(dieButton.disabled?host.querySelector('.statistics'):dieButton).focus({preventScroll:true});};
  function roll(impulse){if(!dieButton.disabled)send('roll',{impulse});}
  dieButton.onclick=()=>{if(!drag?.moved)roll();drag=null;};
  dieButton.onpointerdown=e=>{if(state?.settings.effects&&!dieButton.disabled){drag={x:e.clientX,y:e.clientY,moved:false};dieButton.setPointerCapture(e.pointerId);}};
  dieButton.onpointerup=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.hypot(dx,dy)>15;if(drag.moved)roll({x:dx/150,y:dy/150});};
  dieButton.onpointercancel=()=>{drag=null;};
  board.addEventListener('click',event=>{const id=event.target.closest('[data-piece]')?.dataset.piece;if(id)choosePiece(id);});
  board.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();event.target.closest('[data-piece]')?.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
  host.querySelector('.move-choices').addEventListener('click',event=>{const id=event.target.closest('[data-move]')?.dataset.move;if(id)choosePiece(id);});
  host.querySelector('.statistics').onclick=()=>{statPage=(statPage+1)%(statisticsPages(state.settings).length);stats();};
  const timer=setInterval(()=>{if(document.hidden)return;refreshControls();if(state?.role==='tv'){const page=Math.floor((now()-state.game.startedAt)/8000)%(statisticsPages(state.settings).length);if(page!==statPage){statPage=page;stats();}}},200);
  const visibility=()=>{if(document.hidden){animations.forEach(a=>a.pause());layer.pause();}else{lastDie=null;animateDie();renderBoard();refreshControls();}};document.addEventListener('visibilitychange',visibility);
  return {update(next){
    state=next;if(revision!==state.game.revision){selectedId=null;revision=state.game.revision;}clockOffset=next.serverClockOffset??next.serverNow-performance.now();layout=boardLayout(state.settings);host.dataset.theme=state.settings.theme;host.dataset.gamePhase=state.game.phase;host.classList.toggle('mode-2d',!state.settings.effects);host.classList.toggle('tv-view',state.role==='tv');camera.setEnabled(state.role==='player');
    const g=state.game;host.dataset.revision=String(g.revision);
    die3d.update({theme:state.settings.theme,enabled:state.settings.effects,reduced,die:g.die,now});renderBoard();animateDie();
    renderChoices();
    host.querySelector('.game-log').textContent=g.log[0]||'Sacad un cinco para salir de casa.';stats();refreshControls();
  },dispose(){clearInterval(timer);document.removeEventListener('visibilitychange',visibility);animations.forEach(a=>a.cancel());layer.dispose();die3d.dispose();statisticsFit.dispose();camera.dispose();host.replaceChildren();}};
}






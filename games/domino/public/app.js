import {createPlayerDeviceSelection,installHostViewControl} from '/shared/host-view.js';
import {installCenterNavigation} from '/shared/center-navigation.js';
import {installFullscreenControl} from '/shared/fullscreen-control.js';
import {createDominoAudio} from './domino-audio.js';
import {createPassNotice} from './pass-notice.js';
import {config} from './game-config.js';
import {createConnection} from './connection.js';
import {createGameplay} from './gameplay.js';
import {installViewportLayout} from './viewport.js';
import {requestPlayerOrientation,releasePlayerOrientation,restorePlayerFullscreen} from './orientation.js';
import {createDialogs} from './dialogs.js';
import {playerCard} from './player-cards.js';
import {createBotSettings} from './bot-settings.js';
import {installRemoteNavigation,captureFocus,restoreFocus} from '/shared/remote-navigation.js';
const app=document.querySelector('#app'),notice=document.querySelector('#notice'),fullscreen=document.querySelector('#fullscreen');
document.title=config.title+' · Game Center';document.querySelector('#game-title').textContent=config.title;
let state,online=false,view='choose',revoked=false,name='',avatar=0,profileId,playerIdentity,editing=false,toastTimer;
let gameplay,botSettings,roomPage=0,orientationMode=null;
const fitViewport=installViewportLayout(app),dialogs=createDialogs(document.querySelector('#dialogs'));
const passNotice=createPassNotice({dialogs,action});
function updatePassNotice(){passNotice.update(state,{active:view==='session'&&!revoked,online});}
const soundButton=document.createElement('button');soundButton.id='domino-sound';soundButton.hidden=true;fullscreen.before(soundButton);
soundButton.innerHTML='<span class="ui-icon" data-icon="sound" aria-hidden="true"></span>';
const audio=createDominoAudio({onChange:()=>{
  soundButton.hidden=!state||view!=='session'||!['tv','player'].includes(state.role)||revoked;
  soundButton.setAttribute('aria-label',audio.muted?'Activar sonido del Dominó':'Silenciar Dominó');soundButton.setAttribute('aria-pressed',String(!audio.muted&&audio.unlocked));
}});
function syncAudio(){if(state)audio.sync(state,{active:view==='session'&&!revoked,online});}
soundButton.onclick=()=>{if(!audio.unlocked&&!audio.muted)audio.unlock();else audio.toggle();};
document.addEventListener('pointerdown',()=>audio.unlock(),{capture:true});
document.addEventListener('keydown',event=>{if(['Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))audio.unlock();},{capture:true});
window.addEventListener('pagehide',()=>audio.pause());
installCenterNavigation({isPlaying:()=>!revoked&&view==='session'&&state?.phase==='playing',confirmLeave:async leave=>{
  if(await dialogs.ask({kind:'exit',title:'¿Salir al GameCenter?',body:'<p>Aún estás en una partida. ¿Seguro que quieres salir? La partida seguirá con los demás y podrás recuperar tu jugador al volver.</p>',confirm:'Salir al GameCenter'}))leave();
}});
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const image=(index,size='')=>`<img class="avatar ${size}" src="${escape(config.avatars[index]||config.avatars[0])}" alt="" width="64" height="64">`;
const button=(action,label,extra='')=>`<button data-action="${action}" ${extra}>${label}</button>`;
function toast(error){audio.feedback('error');notice.textContent=error?.message||String(error);clearTimeout(toastTimer);toastTimer=setTimeout(()=>notice.textContent='',6000);}
const fullscreenControl=installFullscreenControl(fullscreen,{
  isPlayer:()=>state?.role==='player'&&view==='session'&&!revoked,
  restore:restorePlayerFullscreen,orientation:currentOrientation,
  onChange:()=>{orient();fitViewport();},notify:toast,
  rotation:{request:requestPlayerOrientation,release:releasePlayerOrientation,device:()=>view==='session'&&!revoked?state:null},
});
const updateHostView=installHostViewControl(mode=>action('switch-host-view',{mode}));
const bindPlayerDevices=createPlayerDeviceSelection({
  app,identify,token:()=>net.token(state.room.id),inLobby:()=>state.phase==='lobby',
  recover:()=>navigate('recover'),onSelect:()=>{void fullscreenControl.enter();},
});
const net=createConnection({
  onState(next){
    const previous=state;state=next;
    if(previous&&next.role!==previous.role&&next.host)dialogs.close();
    if(previous&&(next.room?.id!==previous.room?.id||next.phase!==previous.phase&&dialogs.kind!=='takeover'))dialogs.close();
    if(dialogs.kind==='placement'&&previous?.game?.revision!==next.game?.revision)dialogs.close();
    if(next.me&&next.me.id!==playerIdentity){playerIdentity=next.me.id;name=next.me.name;avatar=next.me.avatar??0;}
    if(!previous&&(next.role==='player'||next.host)){view='session';history.replaceState({view,roomId:next.room?.id},'',location.href);}
    if(previous?.role!=='guest'&&next.role==='guest'){view='choose';editing=false;}
    if(!next.room){view='choose';const url=new URL(location.href);url.searchParams.delete('room');history.replaceState({view},'',url);}
    if(previous&&next.role!==previous.role){gameplay?.dispose();gameplay=null;}
    render();orient();
  },
  onStatus(value){online=value;updateHostView(state,view==='session'&&!revoked,online);botSettings?.setOnline(value);syncAudio();document.querySelector('#connection').textContent=value?'En directo':'Reconectando…';document.body.classList.toggle('offline',!value);updateFullscreen();if(state?.game&&gameplay)gameplay.update(state);updatePassNotice();},
  onError:toast,onRevoked(){revoked=true;render();},
});
history.replaceState({view,roomId:new URL(location.href).searchParams.get('room')},'',location.href);
installRemoteNavigation({preferred:()=>app.querySelector('[data-role="tv"],button,input'),onBack:()=>{back();return true;}});
function currentOrientation(){return state?.me?.playing&&state.phase!=='lobby'?config.orientation:'portrait';}
function orient(){
  fullscreenControl.update();
  updateHostView(state,view==='session'&&!revoked,online);
  if(fullscreenControl.keepsOrientation())return;
  const desired=state?.role==='player'&&view==='session'&&!revoked?currentOrientation():null;
  if(desired===orientationMode)return;orientationMode=desired;
  if(desired)requestPlayerOrientation(desired);else releasePlayerOrientation();
}
function updateFullscreen(){fullscreenControl.update();}
async function identify(payload){
  try{await net.hello({...payload,roomId:state?.room?.id||payload.roomId});editing=false;navigate('session');return true;}
  catch(error){
    if(error.code==='CONFIRM_TAKEOVER'&&await dialogs.ask({kind:'takeover',title:'¿Eres tú?',body:'<p>Ese jugador sigue conectado. Recuperarás su mano y se cerrará la otra pantalla.</p>',confirm:'Recuperar jugador'}))return identify({...payload,force:true});
    if(error.code==='SESSION_EXPIRED')net.clearToken(state.room?.id);toast(error);return false;
  }
}
function navigate(next,replace=false){view=next;history[replace?'replaceState':'pushState']({view,roomId:state.room?.id||null},'',location.href);render();}
async function selectRoom(roomId){
  try{await net.hello({role:'guest',roomId});const url=new URL(location.href);url.searchParams.set('room',roomId);history.pushState({view:'choose',roomId},'',url);view='choose';render();}catch(error){toast(error);}
}
async function back(){
  if(dialogs.active){dialogs.close();return;}
  if(revoked){location.reload();return;}
  if(!state?.room||view==='choose'){
    if(config.rooms&&state?.room){await net.hello({role:'guest',roomId:null}).catch(toast);return;}
    location.href='/';return;
  }
  if(state.role==='tv'&&state.phase==='results'){await action('reset');return;}
  if(state.phase==='playing'&&!await dialogs.ask({title:'¿Cambiar de pantalla?',body:'<p>La partida seguirá con los demás. Podrás recuperar tu jugador y sus fichas.</p>',confirm:'Volver a selección'}))return;
  await net.hello({role:'guest',roomId:state.room.id}).catch(toast);navigate('choose');
}
window.addEventListener('popstate',async event=>{
  if(!state)return;view=event.state?.view==='recover'?'recover':'choose';editing=false;
  const roomId=config.rooms?(event.state?.roomId||null):'main';
  await net.hello({role:'guest',roomId}).catch(toast);render();
});
async function action(type,payload={}){try{await net.request(type,{...payload,roundId:state.roundId});return true;}catch(error){toast(error);return false;}}
async function confirmAction(type){
  const roundId=state.roundId,roomId=state.room?.id;
  const valid=()=>(state?.role==='tv'||type==='close-room'&&state?.role==='guest')&&state.roundId===roundId&&state.room?.id===roomId;
  return dialogs.ask({title:type==='close-room'?'¿Cerrar la sala?':'¿Cancelar la partida?',body:'<p>Se borrarán los jugadores, las fichas y los puntos de esta sesión.</p>',confirm:type==='close-room'?'Cerrar sala':'Cancelar partida',valid});
}
async function confirmStart(){
  const roundId=state.roundId;
  const ready=()=>state.players.filter(player=>!player.bot&&player.ready).length;
  return dialogs.ask({kind:'start',title:'¿Empezamos?',body:()=>{
    const bots=state.players.filter(player=>player.bot).length;
    const reservation=state.players.some(player=>!player.bot&&player.ready&&!player.online)?'<p>Las personas sin conexión conservan su plaza.</p>':'';
    return `<p>Hay <strong>${ready()} persona${ready()===1?'':'s'} y ${bots} bot${bots===1?'':'s'}</strong>, con siete fichas por participante.${ready()===1&&!bots?' Se añadirá un rival automático.':''} ¿Estamos todos?</p>${reservation}`;
  },confirm:'Empezar partida',valid:()=>state.role==='tv'&&state.phase==='lobby'&&state.roundId===roundId&&state.players.filter(player=>!player.bot&&player.ready&&player.online).length>=config.minPlayers});
}
function cards(players){return players.map(player=>playerCard(player,{escape,image})).join('')||'<p class="muted">Esperando a los jugadores…</p>';}
function lobbyRoster(){
  const ready=state.players.filter(player=>player.ready).length;
  return `<h2>Jugadores <span class="player-count">${state.players.length}</span><small>${ready}/${config.maxPlayers} preparados</small></h2><div class="players">${cards(state.players)}</div>`;
}
function chooseSide(tile,game){
  const revision=game.revision,gameId=game.id;
  return dialogs.choose({title:'¿En qué extremo?',body:`<p>Tu ficha <strong>${tile.a}–${tile.b}</strong> encaja en ambos lados. Elige dónde colocarla.</p>`,
    options:[{value:'left',label:`Izquierda · ${game.chain[0].left}`},{value:'right',label:`Derecha · ${game.chain.at(-1).right}`}],
    valid:()=>state.role==='player'&&state.game?.id===gameId&&state.game.revision===revision&&state.game.turnId===state.me.id});
}
function toolbar(title,extra='',modifier=''){return `<div class="toolbar${modifier?' '+modifier:''}">${button('back','<span class="ui-icon" data-icon="back" aria-hidden="true"></span> <span class="back-label">Volver</span>','class="device-back" aria-label="Volver"')}<h1>${title}</h1>${state.room?`<span class="room-label">${escape(state.room.name)}</span>`:''}${extra}</div>`;}
function render(){
  syncAudio();updateFullscreen();orient();fitViewport();dialogs.update();if(!state){app.innerHTML='<p>Conectando con el juego…</p>';return;}
  if(!revoked&&view==='session'&&state.role!=='guest'&&state.phase!=='lobby'&&state.game){
    botSettings?.dispose();botSettings=null;
    if(!gameplay){gameplay=createGameplay(app,{action,escape,image,toolbar,toast,confirmAction,chooseSide,requestPass:()=>passNotice.request(),feedback:kind=>audio.feedback(kind),isOnline:()=>online});bind();}
    gameplay.update(state);updatePassNotice();return;
  }
  passNotice.update(state,{active:false,online});gameplay?.dispose();gameplay=null;
  if(revoked){app.innerHTML='<h1>Tu jugador está en otro dispositivo</h1><p>Sus datos están a salvo.</p>'+button('reload','Volver a selección');bind();return;}
  if(view==='choose'&&state.room&&app.querySelector('.roles')){const count=app.querySelector('[data-room-count]');if(count)count.textContent=state.room.count+'/'+config.maxPlayers+' jugadores';return;}
  if(view==='session'&&state.role==='player'&&state.phase==='lobby'&&(!state.me.ready||editing)&&profileId===state.me.id&&app.querySelector('#profile'))return;
  if(!revoked&&view==='session'&&state.role==='tv'&&state.phase==='lobby'&&botSettings&&app.querySelector('#bot-settings')){
    app.querySelector('.roster').innerHTML=lobbyRoster();
    app.querySelector('#effects').checked=state.settings.effects;
    app.querySelector('[data-action="start"]').disabled=state.players.filter(player=>!player.bot&&player.ready&&player.online).length<config.minPlayers;
    botSettings.update(state);fitViewport();return;
  }
  botSettings?.dispose();botSettings=null;
  const focus=captureFocus(app);profileId=null;
  let html;
  if(!state.room){
    roomPage=Math.min(roomPage,Math.max(0,Math.ceil(state.rooms.length/4)-1));
    html=toolbar('Elige una sala')+`<div class="layout"><section class="panel room-list">${state.rooms.slice(roomPage*4,roomPage*4+4).map(room=>`<a class="room-entry" href="./?room=${encodeURIComponent(room.id)}" data-room="${escape(room.id)}"><strong>${escape(room.name)}</strong><small>${room.count}/${config.maxPlayers} jugadores · ${room.phase==='lobby'?'En espera':'Partida iniciada'}</small></a>`).join('')||'<p>Todavía no hay salas.</p>'}<div class="pagination">${button('room-prev','<span class="ui-icon" data-icon="back" aria-hidden="true"></span>','aria-label="Página anterior" '+(roomPage===0?'disabled':''))}<span>${roomPage+1}/${Math.max(1,Math.ceil(state.rooms.length/4))}</span>${button('room-next','<span class="ui-icon" data-icon="forward" aria-hidden="true"></span>','aria-label="Página siguiente" '+((roomPage+1)*4>=state.rooms.length?'disabled':''))}</div></section><form id="room-form" class="panel"><button>Crear sala</button></form></div>`;
  }else if(view==='choose'||state.role==='guest'&&view!=='recover'){
    const controls=`<div class="room-controls"><span data-room-count>${state.room.count}/${config.maxPlayers} jugadores</span>${button('close-room','Cerrar sala')}</div>`;
    html=toolbar('Elige tu pantalla',controls,'device-toolbar')+`<div class="roles"><button data-role="tv"><img src="./assets/illustrations/tv.webp" alt="Mesa de dominó en la televisión"><strong>Televisión</strong><span>La mesa de todos</span></button><button data-role="player"><img src="./assets/illustrations/player.webp" alt="Fichas de dominó en un móvil"><strong>Jugador</strong><span>Tu mano, tu próxima jugada</span></button><button data-role="host"><img src="./assets/illustrations/host.webp" alt=""><strong>Jugador anfitrión</strong><span>Juega y controla la partida</span></button></div>`;
  }else if(view==='recover'){
    html=toolbar('Elige tu jugador')+`<div class="scroll players">${state.players.filter(player=>player.ready&&!player.bot).map(player=>`<button data-claim="${escape(player.id)}">${image(player.avatar)}<strong>${escape(player.name)}</strong><small>${player.online?'Conectado':'Desconectado'}</small></button>`).join('')||'<p>No hay jugadores que recuperar.</p>'}</div>`;
  }else if(state.role==='player'&&state.phase==='lobby'&&(!state.me.ready||editing)){
    profileId=state.me.id;
    html=toolbar('¿Cómo te llamas?')+`<form id="profile"><label>Tu nombre<input id="player-name" value="${escape(name)}" minlength="3" maxlength="40" required autocomplete="nickname"></label><h2>Elige tu avatar</h2><div class="avatars scroll">${config.avatars.map((_,index)=>`<button type="button" data-avatar="${index}" aria-label="Avatar ${index+1}" aria-pressed="${index===avatar}">${image(index)}</button>`).join('')}</div><button>Confirmar y esperar</button></form>`;
  }else if(state.role==='tv'&&state.phase==='lobby'){
    const ready=state.players.filter(player=>!player.bot&&player.ready&&player.online).length;
    html=toolbar('Esperando a los jugadores')+`<div class="layout"><section class="panel roster">${lobbyRoster()}</section><section class="panel rules"><h2>Reglas</h2><p>7 fichas por participante, hasta 8 contando bots. Con 5–8: dos juegos de fichas. Si empiezas solo sin añadir bots tendrás un rival automático.</p><div id="bot-settings"></div><label class="effects-option"><input id="effects" type="checkbox" ${state.settings.effects?'checked':''}><span>Modelos 3D y animaciones<small>Desactívalos si la TV va lenta. Tu móvil conserva las fichas 3D.</small></span></label>${button('start','Empezar partida',ready<config.minPlayers?'disabled':'')}${config.rooms?button('close-room','Cerrar sala'):''}</section></div>`;
  }else if(state.role==='player'&&state.phase==='lobby'){
    html=toolbar('¡Todo listo!')+`<section class="waiting panel"><img class="waiting-art" src="./assets/illustrations/player.webp" alt="">${image(state.me.avatar)}<h2>${escape(state.me.name)}</h2><p>La partida empieza desde la televisión.</p>${button('edit','Cambiar nombre o avatar')}</section>`;
  }else{
    html=toolbar('Preparando la mesa')+'<p>Esperando el estado de la partida…</p>';
  }
  app.innerHTML=html;
  const settingsHost=app.querySelector('#bot-settings');
  if(settingsHost){botSettings=createBotSettings(settingsHost,{action,maxPlayers:config.maxPlayers});botSettings.update(state);botSettings.setOnline(online);}
  bind();restoreFocus(app,focus);fitViewport();
}
function bind(){
  app.querySelector('[data-role="tv"]')?.addEventListener('click',()=>identify({role:'tv'}));
  bindPlayerDevices();
  app.querySelector('#room-form')?.addEventListener('submit',async event=>{
    event.preventDefault();try{const result=await net.request('create-room',{});await selectRoom(result.roomId);}catch(error){toast(error);}
  });
  app.querySelector('#player-name')?.addEventListener('input',event=>name=event.target.value);
  app.querySelectorAll('[data-avatar]').forEach(node=>node.onclick=()=>{
    document.querySelector('#player-name')?.blur();avatar=Number(node.dataset.avatar);
    for(const item of app.querySelectorAll('[data-avatar]'))item.setAttribute('aria-pressed',String(Number(item.dataset.avatar)===avatar));
  });
  app.querySelector('#profile')?.addEventListener('submit',async event=>{
    event.preventDefault();name=name.normalize('NFKC').trim().replace(/\s+/gu,' ');app.querySelector('#player-name').value=name;
    if([...name].length<3||[...name].length>40){toast('El nombre debe tener entre 3 y 40 caracteres.');return;}
    if(await action('profile',{name,avatar})){editing=false;render();}
  });
  app.querySelector('#effects')?.addEventListener('change',event=>action('settings',{effects:event.target.checked}));
  app.querySelectorAll('[data-action]').forEach(node=>node.onclick=async()=>{
    const type=node.dataset.action;
    if(type==='back')return back();if(type==='reload')return location.reload();
    if(type==='room-prev'||type==='room-next'){roomPage+=type==='room-prev'?-1:1;render();return;}
    if(type==='edit'){editing=true;profileId=null;render();return;}
    if(type==='start'&&!await confirmStart())return;
    if(['cancel','reset','close-room'].includes(type)&&!await confirmAction(type))return;
    await action(type);
  });
}
window.addEventListener('pagehide',()=>{dialogs.close();releasePlayerOrientation();gameplay?.dispose();botSettings?.dispose();net.stop();});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});

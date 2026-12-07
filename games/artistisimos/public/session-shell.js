import {createPlayerDeviceSelection,installHostViewControl} from '/shared/host-view.js';
import {config} from './game-config.js';
import {createConnection} from './connection.js';
import {createDialogs} from './dialogs.js';
import {createViews,escape} from './views.js';
import {createGameView} from './game-view.js';
import {createGameSettings} from './game-settings.js';
import {installViewportLayout} from './viewport.js';
import {createCardScroller} from './auto-scroll.js';
import {requestPlayerOrientation,releasePlayerOrientation,restorePlayerFullscreen,rotateFullscreenPlayer} from './orientation.js';
import {installRemoteNavigation,captureFocus,restoreFocus} from '/shared/remote-navigation.js';
import {installCenterNavigation} from '/shared/center-navigation.js';
import {installFullscreenControl} from '/shared/fullscreen-control.js';
import {connectionUrl} from '/shared/connection-url.js';
import {createGameAudio} from './game-audio.js';

const app=document.querySelector('#app'),notice=document.querySelector('#notice'),fullscreen=document.querySelector('#fullscreen');
const rotate=document.querySelector('#rotate-screen');
const standalone=matchMedia('(display-mode: standalone), (display-mode: fullscreen)');
const dialogs=createDialogs(document.querySelector('#dialogs')),views=createViews(config),fit=installViewportLayout(app),scroller=createCardScroller();
const sound=createGameAudio(document.querySelector('#sound-toggle'));
const matchNavigation=document.querySelector('#match-navigation'),matchRoom=document.querySelector('#match-room'),matchTvControls=document.querySelector('#match-tv-controls');
document.querySelector('#match-back').onclick=back;
document.querySelector('#match-recover').onclick=recoverHelp;
document.querySelector('#match-cancel').onclick=async ()=>{if(await confirmAction('cancel'))await action('cancel');};
let state,online=false,view='choose',revoked=false,name='',avatar=0,profileId,playerIdentity,editing=false,roomPage=0,orientationMode=null,toastTimer;
let screenKey,gameView,settingsView;
document.title=config.title+' · Game Center';document.querySelector('#game-title').textContent=config.title;
const playing=()=>state?.phase==='playing'&&view==='session'&&!revoked;
installCenterNavigation({isPlaying:playing,confirmLeave:async leave=>{
  if(await dialogs.ask({kind:'exit',title:'¿Salir al GameCenter?',body:'<p>Aún estás en una partida. ¿Seguro que quieres salir? La partida seguirá con los demás y podrás recuperar tu jugador al volver.</p>',confirm:'Salir al GameCenter'}))leave();
}});
function toast(error){notice.textContent=error?.message||String(error);clearTimeout(toastTimer);toastTimer=setTimeout(()=>notice.textContent='',6000);}
const fullscreenControl=installFullscreenControl(fullscreen,{
  isPlayer:()=>state?.role==='player'&&view==='session'&&!revoked,
  restore:mode=>{app.querySelector('.guess-form input:focus')?.blur();return restorePlayerFullscreen(mode);},orientation:currentOrientation,
  onChange:()=>{orient();fit();},notify:toast,
});
function updateRotateButton(){
  const immersive=Boolean(document.fullscreenElement||navigator.standalone===true||standalone.matches);
  rotate.hidden=!(immersive&&state?.role==='player'&&playing());
}
rotate.onclick=async ()=>{
  rotate.disabled=true;
  try{
    app.querySelector('.guess-form input:focus')?.blur();
    if(!await rotateFullscreenPlayer())toast('Este navegador requiere girar el dispositivo manualmente.');
    fit();
  }finally{rotate.disabled=false;}
};
document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement&&!standalone.matches&&navigator.standalone!==true&&playing())releasePlayerOrientation();
  updateRotateButton();
});
standalone.addEventListener('change',updateRotateButton);
const updateHostView=installHostViewControl(mode=>action('switch-host-view',{mode}));
const bindPlayerDevices=createPlayerDeviceSelection({
  app,identify,token:()=>net.token(state.room.id),inLobby:()=>state.phase==='lobby',
  recover:()=>navigate('recover'),onSelect:()=>{if(state.phase==='lobby')void fullscreenControl.enter('portrait');},
});
const net=createConnection({
  onState(next){
    const previous=state;state=next;
    if(previous&&next.role!==previous.role&&next.host)dialogs.close();
    if(previous?.phase==='playing'&&next.phase==='results'&&next.roundId===previous.roundId&&next.result?.winners.length&&(next.role==='tv'||next.me?.playing)){
      sound(next.role==='tv'||next.result.winners.includes(next.me.id)?'victory':'defeat');
    }
    if(previous&&(next.room?.id!==previous.room?.id||next.phase!==previous.phase&&!['takeover','exit'].includes(dialogs.kind)))dialogs.close();
    if(next.me&&next.me.id!==playerIdentity){playerIdentity=next.me.id;name=next.me.name;avatar=next.me.avatar;}
    if(!previous&&(next.role==='player'||next.host)){view='session';history.replaceState({view,roomId:next.room?.id},'',location.href);}
    if(previous&&previous.role!=='guest'&&next.role==='guest'){view='choose';editing=false;}
    if(!next.room){view='choose';const url=new URL(location.href);url.searchParams.delete('room');history.replaceState({view},'',url);}
    render();
  },
  onDrawing(event){gameView?.apply(event);},
  onStatus(value){online=value;gameView?.setOnline(value);document.querySelector('#connection').textContent=value?'En directo':'Reconectando…';document.body.classList.toggle('offline',!value);renderConnection();},
  onError:toast,onRevoked(){revoked=true;dialogs.close();render();},
});
history.replaceState({view,roomId:new URL(location.href).searchParams.get('room')},'',location.href);
installRemoteNavigation({preferred:()=>app.querySelector('[data-role="tv"],button,input'),onBack:()=>{back();return true;}});
function currentOrientation(){return state?.phase==='playing'?'any':config.orientation;}
function orient(){
  const desired=state?.role==='player'&&view==='session'&&!revoked?currentOrientation():null;
  if(desired!==orientationMode){orientationMode=desired;if(desired&&desired!=='any')requestPlayerOrientation(desired);else releasePlayerOrientation();}
  fullscreenControl.update();
  updateRotateButton();
}
function renderConnection(){
  updateHostView(state,view==='session'&&!revoked,online);
  document.querySelector('#network-block')?.remove();
  if(!online&&state&&!revoked){const block=document.createElement('div');block.id='network-block';block.setAttribute('role','status');block.innerHTML='<p>Reconectando… Espera un momento.</p>';document.body.append(block);}
  if(dialogs.active)dialogs.update();
}
async function identify(payload){
  try{await net.hello({...payload,roomId:state?.room?.id||payload.roomId});editing=false;navigate('session');return true;}
  catch(error){
    const roomId=state?.room?.id;
    if(error.code==='CONFIRM_TAKEOVER'&&await dialogs.ask({kind:'takeover',title:'¿Eres tú?',body:'<p>Ese jugador sigue conectado. Recuperarás su partida y se cerrará la otra pantalla.</p>',confirm:'Recuperar jugador',valid:()=>online&&state?.room?.id===roomId&&state.players.some(player=>player.id===payload.claimPlayerId&&player.ready)}))return identify({...payload,force:true});
    if(error.code==='SESSION_EXPIRED')net.clearToken(state?.room?.id);toast(error);return false;
  }
}
function navigate(next){view=next;history.pushState({view,roomId:state.room?.id||null},'',location.href);render();}
async function selectRoom(roomId){
  try{await net.hello({role:'guest',roomId});const url=new URL(location.href);url.searchParams.set('room',roomId);history.pushState({view:'choose',roomId},'',url);view='choose';render();}catch(error){toast(error);}
}
async function back(){
  if(gameView?.dismissSuccess())return;
  if(dialogs.active){dialogs.close();return;}
  if(revoked){location.reload();return;}
  if(!state?.room||view==='choose'){
    if(config.rooms&&state?.room){await net.hello({role:'guest',roomId:null}).catch(toast);return;}
    location.href='/';return;
  }
  if(state.role==='tv'&&state.phase==='results'){if(await confirmAction('reset'))await action('reset');return;}
  if(playing()&&!await dialogs.ask({title:'¿Cambiar de pantalla?',body:'<p>La partida seguirá con los demás. Podrás elegir tu jugador para recuperarla.</p>',confirm:'Volver a selección'}))return;
  await net.hello({role:'guest',roomId:state.room.id}).catch(toast);navigate('choose');
}
window.addEventListener('popstate',async event=>{
  if(!state)return;dialogs.close();view=event.state?.view==='recover'?'recover':'choose';editing=false;
  await net.hello({role:'guest',roomId:config.rooms?(event.state?.roomId||null):'main'}).catch(toast);render();
});
async function action(type,payload={}){try{await net.request(type,{...payload,roundId:state.roundId});return true;}catch(error){toast(error);return false;}}
function confirmAction(type){
  const roundId=state.roundId,roomId=state.room?.id;
  return dialogs.ask({title:type==='close-room'?'¿Cerrar la sala?':type==='reset'?'¿Volver a selección?':'¿Cancelar la partida?',body:'<p>Se borrarán los jugadores y los resultados de esta sesión.</p>',confirm:type==='close-room'?'Cerrar sala':type==='reset'?'Volver a selección':'Cancelar partida',valid:()=>online&&(state?.role==='tv'||type==='close-room'&&state?.role==='guest')&&state.roundId===roundId&&state.room?.id===roomId});
}
function confirmStart(){
  const roundId=state.roundId,ready=()=>state.players.filter(player=>player.ready).length;
  const reservation=()=>state.players.some(player=>player.ready&&!player.online)?'<p>Las personas sin conexión conservan su plaza.</p>':'';
  return dialogs.ask({kind:'start',title:'¿Empezamos?',body:()=>`<p>Hay <strong>${ready()} jugador${ready()===1?'':'es'}</strong> preparado${ready()===1?'':'s'}. ¿Estamos todos?</p>${reservation()}`,confirm:'Empezar partida',valid:()=>online&&state.role==='tv'&&state.phase==='lobby'&&state.roundId===roundId&&views.canStart(state)});
}
async function recoverHelp(){
  const roomId=state.room?.id;let network={};
  try{const response=await fetch('/api/connection',{cache:'no-store'});if(response.ok)network=await response.json();}catch{}
  const base=connectionUrl(location.href,network),url=base?new URL(location.pathname+location.search,base).href:null;
  if(!playing()||state.room?.id!==roomId)return;
  const entry=url?`abre <a href="${escape(url)}">${escape(url)}</a>`:'abre GameCenter mediante el código QR del catálogo y elige este juego';
  await dialogs.ask({title:'Reconectar un jugador',body:`<p>En el dispositivo del jugador, ${entry}.${config.rooms?` Entra en ${escape(state.room.name)}.`:''} Elige Jugador y toca su nombre para recuperar la partida.</p>`,confirm:'Entendido',cancel:false});
}
function screen(){
  if(revoked)return 'revoked';if(!state.room)return 'rooms';if(view==='recover')return 'recover';
  if(view==='choose'||state.role==='guest')return 'roles';
  if(state.role==='player'&&state.phase==='lobby'&&(!state.me.ready||editing))return 'profile';
  return state.phase==='lobby'?(state.role==='tv'?'lobby':'waiting'):state.phase;
}
function render(){
  orient();fit();dialogs.update();renderConnection();if(!state)return;
  const next=screen(),key=`${next}:${state.room?.id}:${state.roundId}:${state.role}:${state.me?.id||''}`;
  matchNavigation.hidden=next!=='playing';
  matchRoom.textContent=next==='playing'?state.room.name:'';
  matchTvControls.hidden=next!=='playing'||state.role!=='tv';
  document.body.classList.toggle('match-screen',next==='playing');
  if(next==='profile'&&screenKey===key&&profileId===state.me.id)return;
  if(next==='playing'&&screenKey===key){gameView.update(state);return;}
  if(next==='lobby'&&screenKey===key){
    scroller.stop();app.querySelector('.roster').innerHTML=views.lobbyRoster(state);
    app.querySelector('[data-action="start"]').disabled=!views.canStart(state);
    settingsView.update(state);scroller.mount(app);return;
  }
  if(next==='results'&&screenKey===key&&app.dataset.result===JSON.stringify([state.result,state.players]))return;
  if(next==='waiting'&&screenKey===key)return;
  if(next==='roles'&&screenKey===key){const count=app.querySelector('[data-room-count]');if(count)count.textContent=state.room.count+'/'+config.maxPlayers+' jugadores';return;}
  const focus=captureFocus(app);scroller.stop();gameView?.dispose();settingsView?.dispose();gameView=null;settingsView=null;profileId=null;screenKey=key;app.dataset.screen=next;
  if(next==='revoked')app.innerHTML='<h1>Tu jugador está en otro dispositivo</h1><p>Sus datos están a salvo.</p>'+views.button('reload','Volver a selección');
  else if(next==='rooms'){roomPage=Math.min(roomPage,Math.max(0,Math.ceil(state.rooms.length/4)-1));app.innerHTML=views.rooms(state,roomPage);}
  else if(next==='profile'){profileId=state.me.id;app.innerHTML=views.profile(state,name,avatar);}
  else app.innerHTML=views[next](state);
  if(next==='playing'){gameView=createGameView(app.querySelector('#game-view'),{action,sound});gameView.setOnline(online);gameView.update(state);}
  if(next==='lobby'){settingsView=createGameSettings(app.querySelector('#game-settings'),{action});settingsView.update(state);}
  if(next==='results')app.dataset.result=JSON.stringify([state.result,state.players]);
  bind();scroller.mount(app);
  if(!app.querySelector('.guess-form input:focus'))restoreFocus(app,focus);
  fit();
}
function bind(){
  app.querySelector('[data-role="tv"]')?.addEventListener('click',()=>identify({role:'tv'}));
  bindPlayerDevices();
  app.querySelectorAll('[data-room]').forEach(node=>node.onclick=event=>{event.preventDefault();selectRoom(node.dataset.room);});
  app.querySelector('#player-name')?.addEventListener('input',event=>name=event.target.value);
  app.querySelectorAll('[data-avatar]').forEach(node=>node.onclick=()=>{
    app.querySelector('#player-name').blur();avatar=Number(node.dataset.avatar);
    for(const item of app.querySelectorAll('[data-avatar]'))item.setAttribute('aria-pressed',String(Number(item.dataset.avatar)===avatar));
  });
  app.querySelector('#profile')?.addEventListener('submit',async event=>{
    event.preventDefault();name=name.normalize('NFKC').trim().replace(/\s+/gu,' ');app.querySelector('#player-name').value=name;
    if([...name].length<3||[...name].length>40){toast('El nombre debe tener entre 3 y 40 caracteres.');return;}
    if(await action('profile',{name,avatar})){editing=false;screenKey=null;render();}
  });
  app.querySelectorAll('[data-action]').forEach(node=>node.onclick=async()=>{
    const type=node.dataset.action;
    if(type==='back')return back();if(type==='reload')return location.reload();
    if(type==='room-prev'||type==='room-next'){roomPage+=type==='room-prev'?-1:1;render();return;}
    if(type==='create-room'){try{const result=await net.request(type,{});await selectRoom(result.roomId);}catch(error){toast(error);}return;}
    if(type==='edit'){editing=true;screenKey=null;render();return;}
    if(type==='recover-help'){await recoverHelp();return;}
    if(type==='start'&&!await confirmStart())return;
    if(['cancel','reset','close-room'].includes(type)&&!await confirmAction(type))return;
    await action(type);
  });
}
window.addEventListener('pagehide',()=>{scroller.stop();dialogs.close();releasePlayerOrientation();gameView?.dispose();settingsView?.dispose();net.stop();});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});

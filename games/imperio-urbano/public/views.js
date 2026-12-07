import {TOKEN_NAMES} from './tv-space.js';
export const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function createViews(config){
  const image=index=>`<img class="avatar" src="${escape(config.avatars[index]||config.avatars[0])}" alt="" width="64" height="64">`;
  const logo=(className,alt='')=>`<img class="${className}" src="./assets/logo.svg" alt="${alt}" width="580" height="210">`;
  const button=(action,label,extra='')=>`<button data-action="${action}" ${extra}>${label}</button>`;
  const readyHumans=state=>state.players.filter(player=>!player.bot&&player.ready).length;
  const canStart=state=>{
    const total=readyHumans(state)+state.settings.botCount;
    return state.players.some(player=>!player.bot&&player.ready&&player.online)&&total>=config.minPlayers&&total<=config.maxPlayers;
  };
  function card(player,{winner=false,select=false,showPiece=false}={}){
    const name=player.ready?player.name:'Eligiendo personaje…';
    const portrait=showPiece&&player.piece!==null?`<img class="avatar" src="./assets/city/tokens/${player.piece}.webp" alt="${TOKEN_NAMES[player.piece]}" width="64" height="64">`:image(player.avatar);
    return `<${select?'button':'article'} class="player-card ${winner?'winner-card':''}" ${select?`data-claim="${escape(player.id)}"`:''} title="${escape(name)}"><span class="win-counter" aria-label="${player.wins||0} ${player.wins===1?'victoria':'victorias'}"><span class="ui-icon" data-icon="star" aria-hidden="true"></span> ${player.wins||0}</span>${player.ready?portrait:'<span class="avatar pending" aria-hidden="true"><span class="ui-icon" data-icon="smile" aria-hidden="true"></span></span>'}<strong class="player-name">${escape(name)}</strong><small>${player.bot?'<span class="bot-label">Bot</span>':player.ready?(player.online?'Conectado':'Sin conexión'):'Preparándose'}</small>${player.score?`<span>${player.score} ${player.score===1?'punto':'puntos'}</span>`:''}</${select?'button':'article'}>`;
  }
  const cards=(players,options={})=>players.map(player=>card(player,options)).join('');
  const toolbar=(title,state,extra='',modifier='')=>`<div class="toolbar${modifier?' '+modifier:''}">${button('back','<span class="ui-icon" data-icon="back" aria-hidden="true"></span> <span class="back-label">Volver</span>','class="device-back" aria-label="Volver"')}<h1>${title}</h1>${config.rooms&&state.room?`<span class="room-label">${escape(state.room.name)}</span>`:''}${extra}</div>`;
  function rooms(state,page){
    const pages=Math.max(1,Math.ceil(state.rooms.length/4));
    return toolbar('Elige una sala',state)+`<div class="harbour-entry"><div class="harbour-art">${logo('harbour-logo','Imperio Urbano')}</div><section class="harbour-rooms"><h2>Salas de juego</h2><div class="harbour-list">${state.rooms.slice(page*4,page*4+4).map(room=>`<a class="room-entry" href="./?room=${encodeURIComponent(room.id)}" data-room="${escape(room.id)}"><strong>${escape(room.name)}</strong><small>${room.count}/${config.maxPlayers} jugadores · ${room.phase==='lobby'?'En espera':room.phase==='playing'?'En partida':'Resultados'}</small><span class="ui-icon room-arrow" data-icon="forward" aria-hidden="true"></span></a>`).join('')}</div>${pages>1?`<div class="pagination">${button('room-prev','<span class="ui-icon" data-icon="back" aria-hidden="true"></span>','aria-label="Página anterior" '+(page===0?'disabled':''))}<span>${page+1}/${pages}</span>${button('room-next','<span class="ui-icon" data-icon="forward" aria-hidden="true"></span>','aria-label="Página siguiente" '+(page===pages-1?'disabled':''))}</div>`:''}${button('create-room','Crear sala')}</section></div>`;
  }
  function roleCard(role,imageName,title,description){
    return `<button class="device-card" data-role="${role}"><img src="./assets/identidad/${imageName}.webp" alt="" width="960" height="640"><span class="device-caption"><strong>${title}</strong><span>${description}</span></span><span class="device-arrow" aria-hidden="true"><span class="ui-icon" data-icon="forward" aria-hidden="true"></span></span></button>`;
  }
  function roles(state){
    const description=state.phase==='lobby'?'Juega desde tu móvil':'Recupera tu partida';
    const controls=`<div class="room-controls"><span data-room-count>${state.room.count}/${config.maxPlayers} jugadores</span>${button('close-room','Cerrar sala')}</div>`;
    return toolbar('Elige tu pantalla',state,controls,'device-toolbar')+`<section class="role-screen"><div class="role-heading">${logo('device-logo','Imperio Urbano')}</div><div class="roles">${roleCard('tv','television','Televisión','Muestra la ciudad para todos')}${roleCard('player','jugador','Jugador',description)}${roleCard('host','anfitrion','Jugador anfitrión','Juega y controla la partida')}</div></section>`;
  }
  function recover(state){return toolbar('Elige tu jugador',state)+`<section class="scroll players recovery" aria-label="Jugadores disponibles">${cards(state.players.filter(player=>player.ready&&player.playing&&!player.bot),{select:true})||'<p>No hay jugadores disponibles para recuperar.</p>'}</section>`;}
  function profile(state,name,avatar){return toolbar('Tu nombre y tu avatar',state)+`<form id="profile" class="panel"><label>Nombre <small>3–40 caracteres. El nombre es único.</small><input id="player-name" value="${escape(name)}" minlength="3" maxlength="40" required autocomplete="nickname"></label><section class="avatar-section"><h2>Elige tu avatar</h2><div class="avatars">${config.avatars.map((_,index)=>`<button type="button" data-avatar="${index}" aria-label="Avatar ${index+1}" aria-pressed="${index===avatar}">${image(index)}</button>`).join('')}</div></section><button type="submit">Confirmar jugador ✓</button></form>`;}
  function lobbyRoster(state){
    const ready=readyHumans(state);
    const bots=state.lobbyBots;
    const roster=[...state.players,...bots];
    return `<h2>Jugadores <span class="player-count">${roster.length}</span><small>${ready} ${ready===1?'persona preparada':'personas preparadas'}${bots.length?' · '+bots.length+(bots.length===1?' bot':' bots'):''}</small></h2><div class="players scroll" data-auto-scroll="lobby">${cards(roster,{showPiece:true})||'<div class="empty"><h3>Falta el equipo</h3><p>Abrid el juego en cada dispositivo y elegid Jugador.</p></div>'}</div>`;
  }
  function lobby(state){
    return toolbar('¿Estamos todos?',state)+`<div class="layout"><section class="roster">${lobbyRoster(state)}</section><section class="panel rules"><h2>Preparar partida</h2><div id="game-settings"></div><label class="effects-option"><input id="effects" type="checkbox" ${state.settings.effects?'checked':''}><span>Modelos 3D y animaciones<small>Desactívalos si la TV va despacio.</small></span></label>${button('start','Empezar partida',canStart(state)?'':'disabled')}${config.rooms?button('close-room','Cerrar sala'):''}</section></div>`;
  }
  function waiting(state){
    const pieces=TOKEN_NAMES.map((name,index)=>`<button type="button" data-piece="${index}" aria-pressed="false"><img src="./assets/city/tokens/${index}.webp" alt="" width="64" height="64"><span>${name}</span><small></small></button>`).join('');
    return toolbar('Elige tu personaje',state)+`<section class="waiting piece-waiting">
      <section class="piece-panel">
        <p>Reserva la ficha con la que recorrerás la ciudad.</p>
        <div class="piece-options">${pieces}</div>
        <button type="button" data-piece="" aria-pressed="false">Asignación automática</button>
        <p class="piece-status" role="status"></p>
      </section>
      <aside class="piece-profile">${card(state.me)}<p>La partida empieza desde la televisión.</p>${button('edit','Cambiar perfil')}</aside>
    </section>`;
  }
  function playing(state){return toolbar('Imperio Urbano',state,state.role==='tv'?button('recover-help','Reconectar jugador')+button('cancel','Cancelar partida'):'')+'<section id="game-view" class="game-view"></section>';}
  function results(state){
    const winners=state.result?.winners||[],participating=state.me?.playing,won=winners.includes(state.me?.id),tie=winners.length>1;
    const isTV=state.role==='tv';
    const outcome=!winners.length?'neutral':tie&&(won||isTV)?'tie':won||isTV?'winner':participating?'loser':'neutral';
    const title={winner:isTV?'Victoria en la ciudad':'¡Ganaste!',loser:'Derrota',tie:'¡Empate!',neutral:'Partida terminada'}[outcome];
    const shown=state.players.filter(player=>player.playing);
    const names=shown.filter(p=>winners.includes(p.id)).map(p=>escape(p.name)).join(' y ');
    const artwork={winner:'identidad/victoria.webp',loser:'identidad/derrota.webp',tie:'identidad/victoria.webp',neutral:'puerto.webp'}[outcome];
    return `<section class="results-heading ${outcome}">
      <img class="result-art" src="./assets/${artwork}" alt="" width="960" height="640">
      <div class="result-copy"><span>${escape(state.room?.name)}</span><h1>${title}</h1>${names?`<p>${tie?'Empate entre ':outcome==='winner'&&!isTV?'':'Victoria de '}${names}</p>`:''}</div>
    </section><section class="results-roster"><h2>Resultados <span class="player-count">${shown.length}</span></h2><div class="players scroll result-players" ${isTV?'data-auto-scroll="results"':''}>${shown.map(player=>card(player,{winner:winners.includes(player.id)})).join('')}</div></section><div class="results-actions">${isTV?button('restart','Otra partida',canStart(state)?'':'disabled')+button('cancel','Cancelar'):'<p>La televisión prepara la revancha.</p>'}</div>`;
  }
  return {image,button,toolbar,rooms,roles,recover,profile,lobbyRoster,lobby,waiting,playing,results,readyHumans,canStart};
}

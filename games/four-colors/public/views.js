export const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function createViews(config){
  const image=index=>`<img class="avatar" src="${escape(config.avatars[index]||config.avatars[0])}" alt="" width="64" height="64">`;
  const button=(action,label,extra='')=>`<button data-action="${action}" ${extra}>${label}</button>`;
  function card(player,{winner=false,select=false,statistics}={}){
    const name=player.ready?player.name:'Eligiendo personaje…';
    const summary=statistics?`<div class="fc-result-card-stats"><span>Máximo en mano: <b>${escape(statistics.maxHandSize)}</b></span><span>Cartas recibidas: <b>${escape(statistics.cardsReceived)}</b></span></div>`:'';
    return `<${select?'button':'article'} class="player-card ${winner?'winner-card':''}" ${select?`data-claim="${escape(player.id)}"`:''} title="${escape(name)}"><span class="win-counter" aria-label="${player.wins||0} victorias"><span class="ui-icon" data-icon="star" aria-hidden="true"></span> ${player.wins||0}</span>${player.ready?image(player.avatar):'<span class="avatar pending" aria-hidden="true"><span class="ui-icon" data-icon="smile" aria-hidden="true"></span></span>'}<strong class="player-name">${escape(name)}</strong><small>${player.bot?'Bot':player.ready?(player.online?'Conectado':'Sin conexión'):'Preparándose'}</small>${player.score?`<span>${player.score} puntos</span>`:''}${summary}</${select?'button':'article'}>`;
  }
  const cards=(players,options={})=>players.map(player=>card(player,options)).join('');
  const toolbar=(title,state,extra='',modifier='')=>`<div class="toolbar${modifier?' '+modifier:''}">${button('back','<span class="ui-icon" data-icon="back" aria-hidden="true"></span> <span class="back-label">Volver</span>','class="device-back" aria-label="Volver"')}<h1>${title}</h1>${config.rooms&&state.room?`<span class="room-label">${escape(state.room.name)}</span>`:''}${extra}</div>`;
  function rooms(state,page){
    const pages=Math.max(1,Math.ceil(state.rooms.length/4));
    return toolbar('Elige una sala',state)+`<div class="layout"><section class="panel room-list">${state.rooms.slice(page*4,page*4+4).map(room=>`<a class="room-entry" href="./?room=${encodeURIComponent(room.id)}" data-room="${escape(room.id)}"><strong>${escape(room.name)}</strong><small>${room.count}/${config.maxPlayers} jugadores · ${room.phase==='lobby'?'En espera':'Partida iniciada'}</small></a>`).join('')}<div class="pagination">${button('room-prev','<span class="ui-icon" data-icon="back" aria-hidden="true"></span>','aria-label="Página anterior" '+(page===0?'disabled':''))}<span>${page+1}/${pages}</span>${button('room-next','<span class="ui-icon" data-icon="forward" aria-hidden="true"></span>','aria-label="Página siguiente" '+(page===pages-1?'disabled':''))}</div></section><section class="panel create-room">${button('create-room','Crear sala')}</section></div>`;
  }
  function roles(state){
    const controls=`<div class="room-controls"><span data-room-count>${state.room.count}/${config.maxPlayers} jugadores</span>${button('close-room','Cerrar sala')}</div>`;
    return toolbar('Elige tu pantalla',state,controls,'device-toolbar')+`<section class="role-screen"><div class="role-heading"><h2>Cada pantalla tiene su papel.</h2><p>Una televisión para compartir. Un dispositivo por jugador.</p></div><div class="roles"><button data-role="tv"><img src="./assets/tv.svg" alt=""><strong>Televisión</strong><span>La pantalla de todos</span></button><button data-role="player"><img src="./assets/player.svg" alt=""><strong>Jugador</strong><span>${state.phase==='lobby'?'Tu nombre, tu personaje y tu partida':'Recupera tu jugador y continúa la partida'}</span></button><button data-role="host"><img src="./assets/host.webp" alt=""><strong>Jugador anfitrión</strong><span>Juega y controla la partida</span></button></div></section>`;
  }
  function recover(state){return toolbar('Elige tu jugador',state)+`<section class="scroll players recovery" aria-label="Jugadores disponibles">${cards(state.players.filter(player=>player.ready&&!player.bot),{select:true})||'<p>No hay jugadores disponibles para recuperar.</p>'}</section>`;}
  function profile(state,name,avatar){return toolbar('Tu nombre y tu personaje',state)+`<form id="profile" class="panel"><label>Nombre <small>3–40 caracteres. El nombre es único.</small><input id="player-name" value="${escape(name)}" minlength="3" maxlength="40" required autocomplete="nickname"></label><section class="avatar-section"><h2>Elige tu personaje</h2><div class="avatars">${config.avatars.map((_,index)=>`<button type="button" data-avatar="${index}" aria-label="Avatar ${index+1}" aria-pressed="${index===avatar}">${image(index)}</button>`).join('')}</div></section><button type="submit">Confirmar jugador ✓</button></form>`;}
  function lobbyRoster(state){
    const ready=state.players.filter(player=>player.ready).length;
    return `<h2>Jugadores <span class="player-count">${state.players.length}</span><small>${ready}/${config.maxPlayers} preparados</small></h2><div class="players scroll" data-auto-scroll="lobby">${cards(state.players)||'<div class="empty"><h3>Falta el equipo</h3><p>Abrid el juego en cada dispositivo y elegid Jugador.</p></div>'}</div>`;
  }
  const canStart=state=>state.players.filter(player=>player.ready).length>=2&&state.players.some(player=>player.ready&&player.online&&!player.bot);
  function lobby(state){
    return toolbar('¿Estamos todos?',state)+`<div class="layout"><section class="roster">${lobbyRoster(state)}</section><section class="panel rules"><h2>Preparar partida</h2><div id="game-settings"></div><label class="effects-option"><input id="effects" type="checkbox" ${state.settings.effects?'checked':''}><span>Modelos 3D para la mesa<small>Desactívalos para usar imágenes 2D.</small></span></label>${button('start','Empezar partida',canStart(state)?'':'disabled')}${config.rooms?button('close-room','Cerrar sala'):''}</section></div>`;
  }
  function waiting(state){return toolbar('¡Todo listo!',state)+`<section class="waiting"><div>${card(state.me)}</div><div><h2>Ya estás en el equipo</h2><p>La partida empieza desde la televisión.</p>${button('edit','Cambiar personaje o nombre')}</div></section>`;}
  function playing(state){return toolbar('4 Colors',state,state.role==='tv'?button('recover-help','Reconectar jugador')+button('cancel','Cancelar partida'):'')+'<section id="game-view" class="game-view"></section>';}
  function results(state){
    const winners=state.result?.winners||[],participating=state.me?.playing,won=winners.includes(state.me?.id),tie=winners.length>1;
    const title=!winners.length?'Partida terminada':state.role==='tv'?(tie?'¡Empate!':'¡Tenemos ganador!'):won?(tie?'¡Empate!':'¡Ganaste!'):participating?'Perdiste…':'Partida terminada';
    const outcome=!winners.length?'neutral':tie&&(won||state.role==='tv')?'tie':won||state.role==='tv'?'winner':participating?'loser':'neutral';
    const shown=state.players.filter(player=>player.playing);
    const stats=state.result?.matchStats;
    const summary=stats?`<dl class="fc-result-match-stats" aria-label="Resumen de la partida"><div><dt>Cartas jugadas</dt><dd data-result-stat="cardsPlayed">${escape(stats.cardsPlayed)}</dd></div><div><dt>Mazo rehecho</dt><dd data-result-stat="recycleCount">${escape(stats.recycleCount)}</dd></div></dl>`:'';
    return `<section class="results-heading ${outcome}"><span>Una buena partida merece otra</span><h1>${title}</h1><p>${tie?'Los jugadores empatados están destacados.':'Gracias por compartir la partida.'}</p>${summary}</section><section class="results-roster"><h2>Resultados <span class="player-count">${shown.length}</span></h2><div class="players scroll result-players" ${state.role==='tv'?'data-auto-scroll="results"':''}>${shown.map(player=>card(player,{winner:winners.includes(player.id),statistics:state.result?.handStats?.[player.id]})).join('')}</div></section><div class="results-actions">${state.role==='tv'?button('restart','Otra partida')+button('cancel','Cancelar'):'<p>La televisión prepara la revancha o vuelve a selección para todos.</p>'}</div>`;
  }
  return {image,button,toolbar,rooms,roles,recover,profile,lobbyRoster,lobby,canStart,waiting,playing,results};
}

export function playerCard(player,{escape,image,points,detail,compactDetail,winner=false}={}){
  const name=player.ready===false?'Eligiendo personaje…':player.name;
  const status=detail??(player.bot?'Bot':player.ready===false?'Preparándose':player.online?'Conectado':'Sin conexión');
  return `<article class="player-card ${winner?'winner-card':''}" aria-label="${escape(name)}" title="${escape(name)}"><span class="win-counter" aria-label="${player.wins||0} victorias">★ ${player.wins||0}</span>${player.ready===false?'<span class="avatar pending" aria-hidden="true">☺</span>':image(player.avatar)}<strong class="player-name" title="${escape(name)}">${escape(name)}</strong><small class="player-status" title="${escape(compactDetail??status)}"><span class="card-detail">${escape(status)}</span>${compactDetail?`<span class="card-compact-detail">${escape(compactDetail)}</span>`:''}</small>${points===undefined?'':`<span class="player-points">${points} puntos</span>`}</article>`;
}

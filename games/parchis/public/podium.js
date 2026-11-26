export function podiumPlace(game,playerId,now){
  const index=game.rankings.indexOf(playerId),event=game.finishEvents?.find(event=>event.playerId===playerId);
  return index>=0&&(!event||now>=event.startedAt)?index+1:null;
}

export function medalMarkup(place,{x,y,width=56,height=68}={}){
  if(!Number.isInteger(place)||place<1)return '';
  const [metal,edge]=place===1?['#ffd65d','#a86918']:place===2?['#dfe8f0','#697d92']:place===3?['#eaa56d','#985428']:['#9ed6c8','#396e66'];
  return `<svg class="podium-medal" data-place="${place}" viewBox="0 0 64 78" width="${width}" height="${height}" ${x===undefined?'':`x="${x}" y="${y}"`} role="img" aria-label="Puesto ${place}"><path d="M14 39 7 73l15-7 9 10 7-35m12-2 7 34-15-7-9 10-7-35" fill="#bd464a" stroke="#74343e" stroke-width="2"/><circle cx="32" cy="29" r="26" fill="${metal}" stroke="${edge}" stroke-width="3"/><circle cx="32" cy="29" r="20" fill="none" stroke="${edge}" stroke-width="1.5"/><path d="M15 20a20 20 0 0 1 19-11" fill="none" stroke="#fff9" stroke-width="4" stroke-linecap="round"/><text x="32" y="39" text-anchor="middle" fill="#263e47" font-family="sans-serif" font-size="29" font-weight="900">${place}</text></svg>`;
}

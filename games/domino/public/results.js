import {playerCard} from './player-cards.js';
export function resultsContent(state,{escape,image,button}){
  const {game}=state,result=game.result,tv=state.role==='tv',participating=Boolean(state.me?.playing),won=participating&&result.winners.includes(state.me.id);
  const winners=game.seats.filter(player=>result.winners.includes(player.id));
  const outcome=tv||won?'winner':participating?'loser':'spectator';
  const title=tv?'¡Dominó!':won?'¡Ganaste!':participating?'Perdiste…':'Partida terminada';
  const description=winners.length>1?'¡La victoria se comparte! Estos son los ganadores.':result.reason==='blocked'?'El cierre de la mesa ya tiene ganador.':'El primer jugador sin fichas ya tiene nombre.';
  const cards=winners.map(player=>playerCard({...player,ready:true,online:player.bot||state.players.some(item=>item.id===player.id&&item.online)},
    {escape,image,winner:true,points:game.scores[player.id],detail:`En mano: ${result.totals.find(item=>item.id===player.id)?.pips??0} puntos`,compactDetail:`${result.totals.find(item=>item.id===player.id)?.pips??0} en mano · ${game.scores[player.id]} pts`})).join('');
  return `<div class="results-heading ${outcome}" data-outcome="${outcome}"><span class="eyebrow">Una buena partida merece otra</span><h1>${title}</h1><p>${description}</p></div><section class="results-roster"><h2>Ganadores <span class="player-count">${winners.length}</span></h2><div class="players result-players">${cards}</div></section><div class="results-actions">${tv?button('restart','Otra partida')+button('cancel','Cancelar'):'<p>La televisión prepara la revancha o vuelve a selección para todos.</p>'}</div>`;
}

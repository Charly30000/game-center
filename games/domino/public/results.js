import {playerCard} from './player-cards.js';
export function resultsContent(state,{escape,image,button}){
  const {game}=state,result=game.result,tv=state.role==='tv',participating=Boolean(state.me?.playing),won=participating&&result.winners.includes(state.me.id);
  const winners=game.seats.filter(player=>result.winners.includes(player.id));
  const tied=result.winners.length>1;
  const players=[...new Map([...state.players,...game.seats].map(player=>[player.id,player])).values()]
    .filter(player=>game.scores[player.id]>0||result.winners.includes(player.id))
    .sort((a,b)=>(game.scores[b.id]||0)-(game.scores[a.id]||0));
  const outcome=tied&&(tv||won)?'tie':tv||won?'winner':participating?'loser':'spectator';
  const title=tied&&(tv||won)?'¡Empate!':tv?'¡Dominó!':won?'¡Ganaste!':participating?'Perdiste…':'Partida terminada';
  const minimum=result.totals.find(item=>item.id===result.winners[0])?.pips??0;
  const description=tied?`La mesa se ha cerrado: ${winners.length} jugadores empatan con ${minimum} puntos en mano. Cada empatado suma ${result.points} punto${result.points===1?'':'s'}.`:result.reason==='blocked'?`Gana quien menos puntos tiene en mano: ${minimum}.`:'El primer jugador sin fichas ya tiene nombre.';
  const cards=players.map(player=>{
    const winner=result.winners.includes(player.id),points=game.scores[player.id]||0;
    const remaining=result.totals.find(item=>item.id===player.id)?.pips;
    const hand=remaining===undefined?'':` · ${remaining} en mano`;
    return playerCard({...player,ready:true,online:player.bot||state.players.some(item=>item.id===player.id&&item.online)},
    {escape,image,winner,points,detail:(winner?(tied?'Empate en esta partida':'Ganador de esta partida'):'Puntuación acumulada')+hand,compactDetail:`${winner?(tied?'Empate · ':'Ganador · '):''}${points} pts${hand}`});
  }).join('');
  return `<div class="results-heading ${outcome}" data-outcome="${outcome}"><span class="eyebrow">Una buena partida merece otra</span><h1>${title}</h1><p>${description}</p></div><section class="results-roster"><h2>Puntos acumulados <span class="player-count">${players.length}</span></h2><div class="players result-players">${cards}</div></section><div class="results-actions">${tv?button('restart','Otra partida')+button('cancel','Cancelar'):'<p>La televisión prepara la revancha o vuelve a selección para todos.</p>'}</div>`;
}

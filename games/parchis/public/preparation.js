import {seatNames} from './board-assets.js';
import {createPreparationBoard} from './preparation-board.js';
export function createPreparation(host,{action}){
  host.innerHTML='<div class="seat-preparation"><div class="seat-instructions"><h2>Elige tu casa</h2><p>Toca una casa libre o el centro para dejarla al azar.</p><label data-player-team-label>Tu equipo<select data-player-team></select></label></div><svg class="seat-board" viewBox="0 0 1000 1000" role="group" aria-label="Seleccionar casillero en el tablero"></svg><p class="seat-current" role="status"></p></div>';
  const board=createPreparationBoard(host.querySelector('svg'),{action}),select=host.querySelector('[data-player-team]');
  select.onchange=event=>action('choose-team',{team:Number(event.target.value)});
  return {update(state){
    board.update(state);host.querySelector('[data-player-team-label]').hidden=!state.settings.teams;
    if(select.options.length!==state.settings.board)select.innerHTML=Array.from({length:state.settings.board},(_,i)=>`<option value="${i+1}">Equipo ${i+1}</option>`).join('');
    select.value=String(state.me.team);
    host.querySelector('.seat-current').textContent=`${state.me.seat===null?'Centro: casa aleatoria al confirmar':'Tu casa: '+seatNames[state.me.seat]}. ${state.settings.teams?'Equipo '+state.me.team+'. ':''}La TV inicia la partida.`;
  },dispose(){board.dispose();host.replaceChildren();}};
}

// Incorporar aquí el tablero, controles y presentación de este videojuego.
// No contiene navegación, perfiles ni decisiones sobre ganadores.
export function createGameView(host,{action}){
  host.innerHTML='<div class="game-placeholder"><h2>Partida en curso</h2><p data-player-status></p></div>';
  return {
    update(state){host.querySelector('[data-player-status]').textContent=state.role==='tv'?'Los jugadores comparten esta pantalla.':state.me?.playing?'Estás participando en la partida.':'Estás viendo esta partida. Podrás jugar en la siguiente.';},
    dispose(){host.replaceChildren();},
  };
}

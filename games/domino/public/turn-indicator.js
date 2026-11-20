// Avisos locales: el servidor sigue siendo la única autoridad sobre el turno.
export function createTurnIndicator(banner,announcement){
  let previousTurn=null,timer;
  const title=banner.querySelector('strong'),detail=banner.querySelector('span');
  function dismiss(){clearTimeout(timer);if(!announcement.hidden)announcement.hidden=true;}
  return {
    update(state,online){
      const {game,me}=state,visible=state.role==='player'&&me?.playing&&!game.result;
      banner.hidden=!visible;
      if(!visible){dismiss();previousTurn=null;return;}
      const mine=game.turnId===me.id,current=game.seats.find(seat=>seat.id===game.turnId);
      const instruction=me.privateData?.canDraw?'Toca una ficha boca abajo para robar':me.privateData?.canPass?'Sin jugada: pulsa Pasar':'Arrastra una ficha al círculo amarillo';
      banner.dataset.turn=online?(mine?'mine':'waiting'):'offline';
      title.textContent=!online?'Reconectando…':mine?'¡Es tu turno!':'Espera tu turno';
      detail.textContent=!online?'Espera a recuperar la conexión':mine?instruction:game.drawingId?`${current.name} está robando`:`Ahora juega ${current.name}`;
      detail.title=detail.textContent;
      announcement.querySelector('span').textContent=instruction;
      if(!online){dismiss();return;}
      const key=JSON.stringify([game.id,me.id,game.turnId]);
      if(mine&&key!==previousTurn){
        dismiss();announcement.hidden=false;
        timer=setTimeout(()=>{announcement.hidden=true;},1800);
      }else if(!mine)dismiss();
      previousTurn=key;
    },
    dispose(){dismiss();},
  };
}

export function playDirection(){
  const heads=[22.5,112.5,202.5,292.5].map(angle=>`<g transform="rotate(${angle} 500 500)"><path class="direction-head-shadow" d="M440 0 L500 40 L440 80"/><path class="direction-head" d="M440 0 L500 40 L440 80"/></g>`).join('');
  return `<svg class="play-direction" viewBox="0 0 1000 1000" preserveAspectRatio="none" role="img" aria-label="Sentido de juego: horario"><circle class="direction-shadow" cx="500" cy="500" r="460"/><circle class="direction-line" cx="500" cy="500" r="460"/>${heads}</svg>`;
}

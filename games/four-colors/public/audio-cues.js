// Solo traduce transiciones aceptadas por el servidor; no decide acciones de juego.
export function fourColorsCues(previous,state){
  if(!['tv','player'].includes(state?.role)||!state.game||!['playing','results'].includes(state.phase))return [];
  const cues=[],player=state.role==='player',me=state.me?.id,game=state.game;
  if(player&&!state.me?.playing)return cues;
  const sameSession=previous?.room?.id===state.room?.id&&previous?.role===state.role&&previous?.me?.id===me;
  if(!sameSession)return cues;
  const sameRound=previous.roundId===state.roundId;
  const starting=state.phase==='playing'&&previous.phase!=='playing'&&(!sameRound||previous.phase==='lobby');
  if(starting)cues.push({kind:'start'});
  if(sameRound&&previous.game&&game.revision>previous.game.revision){
    const event=game.lastEvent,local=!player||event?.playerId===me;
    if(event?.kind==='play'&&local){
      cues.push({kind:['reverse','skip'].includes(event.card?.value)?event.card.value:'play'});
      if(event.card?.color==='wild')cues.push({kind:'color',delay:.12});
      if(event.pendingDraw>0)cues.push({kind:'penalty',delay:.22});
      if(game.counts[event.playerId]===1&&previous.game.counts[event.playerId]>1)cues.push({kind:'last',delay:.4});
    }else if(['draw','caught'].includes(event?.kind)&&local&&event.count>0)cues.push({kind:'draw'});
    else if(event?.kind==='pass'&&local)cues.push({kind:'pass'});
    if(!player&&game.recycleCount>previous.game.recycleCount)cues.push({kind:'shuffle',delay:.14});
    if(player&&game.turnId===me&&game.awaitingPass&&!previous.game.awaitingPass)cues.push({kind:'passRequired',delay:.35});
  }
  if(player&&state.phase==='playing'&&game.turnId===me&&(starting||(sameRound&&previous.game&&previous.game.turnId!==me)))cues.push({kind:'turn',delay:cues.length?.55:0});
  if(sameRound&&previous.phase==='playing'&&state.phase==='results'){
    const won=player?state.result?.winners?.includes(me):Boolean(state.result?.winners?.length);
    cues.push({kind:won?'victory':'finished',delay:cues.length?.65:0});
  }
  return cues;
}

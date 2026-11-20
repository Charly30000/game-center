export const SOUNDS={
  tv:{start:['dice-shake-1',.22],play:['card-place-1',.35],draw:['card-slide-1',.25],pass:['chip-lay-1',.25],victory:['victory-fanfare',.4],defeat:['jingles_PIZZI03',.35]},
  player:{turn:['maximize_001',.22],select:['chip-lay-1',.2],draw:['card-slide-1',.3],play:['chip-lay-1',.3],pass:['card-place-1',.2],victory:['confirmation_001',.4],defeat:['jingles_PIZZI03',.25],error:['error_001',.18]},
};
export function audioCues(previous,state){
  const game=state?.game,role=state?.role;
  if(!game||!SOUNDS[role])return [];
  if(game.result){
    if(role==='player'&&!state.me?.playing)return [];
    const won=role==='tv'?game.seats.some(seat=>!seat.bot&&game.result.winners.includes(seat.id)):game.result.winners.includes(state.me.id);
    return [won?'victory':'defeat'];
  }
  const same=previous?.game?.id===game.id,cues=[];
  if(role==='tv'&&!same)cues.push('start');
  if(same&&game.revision>previous.game.revision&&game.lastAction&&(role==='tv'||game.lastAction.playerId===state.me?.id))cues.push(game.lastAction.type);
  if(role==='player'&&state.me?.playing&&game.turnId===state.me.id&&(!same||previous.game.turnId!==game.turnId))cues.push('turn');
  return cues;
}

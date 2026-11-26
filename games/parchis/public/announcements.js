// Deduplicate public events, keeping the presentation separate from the game rules.
export function createAnnouncementQueue(){
  let round,turnKey,eventKey,finishKeys=new Set(),queue=[];
  return {dismissTurn(){queue=queue.filter(cue=>cue.kind!=='turn');},update(state,now){
    if(round!==state.roundId){round=state.roundId;turnKey=null;eventKey=null;finishKeys=new Set();queue=[];}
    const g=state.game,event=g.lastEvent;
    const tvHasRolled=state.role==='tv'&&(g.phase==='rolling'||g.phase==='move'||g.die&&g.die.startedAt>=g.turnStartedAt);
    if(tvHasRolled)queue=queue.filter(cue=>cue.kind!=='turn');
    if(event&&event.id!==eventKey&&now>=event.startedAt){
      eventKey=event.id;
      if(now<event.startedAt+event.duration&&(state.role==='tv'||event.playerId===state.me?.id||event.victims.includes(state.me?.id))){
        const player=g.players.find(p=>p.id===event.playerId);
        const victims=event.victims.map(id=>g.players.find(p=>p.id===id).name).join(' y ');
        queue.unshift({kind:'capture',title:event.count>1?'¡Fichas comidas!':'¡Ficha comida!',detail:`${player.name} ha comido ${event.count===1?'una ficha':event.count+' fichas'} a ${victims}`,expires:event.startedAt+event.duration});
      }
    }
    for(const finish of g.finishEvents||[])if(!finishKeys.has(finish.id)&&now>=finish.startedAt){
      finishKeys.add(finish.id);
      if(now<finish.startedAt+finish.duration){const player=g.players.find(p=>p.id===finish.playerId);queue.push({kind:'finish',place:finish.place,title:`¡${finish.place}.º puesto!`,detail:player.name,expires:finish.startedAt+finish.duration});}
    }
    if(!['ordering','rolling','finished'].includes(g.phase)&&now>=g.notBefore){
      const key=g.turnId+':'+g.turnStartedAt;
      if(key!==turnKey){
        turnKey=key;queue=queue.filter(cue=>cue.kind!=='turn');
        if(!tvHasRolled&&(state.role==='tv'||g.turnId===state.me?.id))queue.push({kind:'turn',title:state.role==='tv'?'¡Turno de '+g.players.find(p=>p.id===g.turnId).name+'!':'¡Es tu turno!',detail:'',expires:now+1700});
      }
    }
    queue=queue.filter(cue=>cue.expires>now);
    return queue[0]||null;
  }};
}

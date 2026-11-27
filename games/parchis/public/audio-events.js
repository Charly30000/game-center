// Sound timing follows public server events; it never decides game actions.
export const isGameAudioState=state=>Boolean(state?.game&&['tv','player'].includes(state.role)&&['playing','results'].includes(state.phase));
export function gameAudioEvents(state){
  if(!state?.game||!['tv','player'].includes(state.role)||state.phase!=='playing')return [];
  const g=state.game,events=[],tv=state.role==='tv',id=state.me?.id,owns=owner=>tv||owner===id;
  const add=(key,sound,at,volume=1,until)=>events.push({key,sound,at,volume,...(until?{expiresAt:until,alignEndAt:until}:{})});
  const order=g.orderRound;
  if(g.phase==='ordering'&&order)add(`order:${order.attempt}:${order.startedAt}`,'dice',order.startedAt,1,order.startedAt+(order.duration||1100));
  if(g.phase==='rolling'&&g.die)add(`die:${g.die.id}:${g.die.startedAt}`,'dice',g.die.startedAt,1,g.die.startedAt+g.die.duration);
  if(!['ordering','rolling','finished'].includes(g.phase)&&owns(g.turnId))add(`turn:${g.turnId}:${g.turnStartedAt}`,'turn',g.turnStartedAt);
  const movement=g.animation;
  if(movement)for(const [index,track] of movement.tracks.entries()){
    const piece=g.pieces.find(p=>p.id===track.pieceId);if(!piece)continue;
    const key=`move:${movement.id}:${movement.startedAt}:${index}`;
    if(track.motion==='direct')add(`${key}:home`,'home',movement.startedAt+track.offset);
    else{
      for(let i=0;i<track.path.length;i++)add(`${key}:step:${i}`,'step',movement.startedAt+track.offset+(i+.76)*movement.stepDuration,.65);
      if(track.to===state.settings.board*17+3)add(`${key}:goal`,'goal',movement.startedAt+track.offset+track.duration);
    }
  }
  const capture=g.lastEvent;
  if(capture)add(`capture:${capture.id}:${capture.startedAt}`,!tv&&capture.victims.includes(id)?'captured':'capture',capture.startedAt);
  return events;
}
export function createAudioTimeline(){
  let scope=null,room=null,role=null,phase=null;const seen=new Set();
  return {update(state,now,{baseline=false}={}){
    if(!state){phase=null;return [];}
    const nextScope=`${state.room?.id}:${state.roundId}`,initial=room!==state.room?.id||role!==state.role||scope===null;
    if(scope!==nextScope){seen.clear();phase=null;scope=nextScope;}
    baseline=baseline||initial;room=state.room?.id;role=state.role;
    const events=gameAudioEvents(state);
    if(!baseline&&isGameAudioState(state)&&phase==='playing'&&state.phase==='results'&&state.result?.winners.length){
      const participating=state.role==='tv'||state.me?.playing;
      if(participating)events.push({key:'result',sound:state.role==='tv'||state.result.winners.includes(state.me.id)?'victory':'defeat',at:now,volume:1});
    }
    phase=state.phase;
    const ready=[];
    for(const event of events){if(event.at>now||seen.has(event.key))continue;seen.add(event.key);const expiresAt=event.expiresAt??event.at+500;if(!baseline&&now<=expiresAt)ready.push({...event,expiresAt});}
    if(seen.size>2048){const keep=[...seen].slice(-1024);seen.clear();keep.forEach(key=>seen.add(key));}
    return ready.sort((a,b)=>a.at-b.at);
  }};
}

import {requireThat} from './errors.mjs';
export function rollStartingOrder(match,{die,seed,now}){
  const previous=match.orderRound,groups=previous?.groups||[{playerIds:match.players.map(p=>p.id),path:[]}],lastRolls=new Map(previous?.rolls.map(r=>[r.playerId,r])||[]),rolls=[],nextGroups=[];
  for(const group of groups){
    if(group.playerIds.length===1){nextGroups.push(group);rolls.push({...lastRolls.get(group.playerIds[0]),rolling:false});continue;}
    const current=group.playerIds.map(playerId=>({playerId,value:die(),seed:seed(),rolling:true,groupId:group.path.join('.')||'initial'}));
    rolls.push(...current);
    for(const value of [...new Set(current.map(r=>r.value))].sort((a,b)=>b-a))nextGroups.push({playerIds:current.filter(r=>r.value===value).map(r=>r.playerId),path:[...group.path,value]});
  }
  requireThat(rolls.every(r=>Number.isInteger(r.value)&&r.value>=1&&r.value<=6),'Dado de sorteo inválido.');
  match.orderRound={attempt:(previous?.attempt||0)+1,rolls,groups:nextGroups,unique:nextGroups.every(group=>group.playerIds.length===1),startedAt:now,duration:1200};
  match.phase='ordering';match.notBefore=now+1650;match.revision++;
}
export function settleStartingOrder(match,{die,seed,now}){
  if(now<match.notBefore)return false;
  if(!match.orderRound.unique){rollStartingOrder(match,{die,seed,now});return true;}
  const positions=new Map(match.orderRound.groups.flatMap(group=>group.playerIds).map((id,index)=>[id,index]));
  match.players.sort((a,b)=>positions.get(a.id)-positions.get(b.id));
  match.turn=0;match.phase='roll';match.turnStartedAt=now;match.deadline=now+900;match.revision++;
  return true;
}

const finished=(g,id)=>g.pieces.filter(p=>p.owner===id).every(p=>p.step===g.settings.board*17+3);

export function resolveFinish(g,now){
  const arrivals=g.players.filter(p=>finished(g,p.id)&&!g.rankings.includes(p.id));
  for(const player of arrivals){
    g.rankings.push(player.id);
    if(g.settings.finishLast){
      const event={id:`finish:${player.id}`,playerId:player.id,place:g.rankings.length,startedAt:now+g.animation.arrivalAt,duration:2400};
      g.finishEvents.push(event);g.notBefore=Math.max(g.notBefore,event.startedAt+event.duration);g.deadline=g.notBefore+850;
    }
  }
  const first=g.rankings[0],remaining=g.players.filter(p=>!finished(g,p.id));
  if(!first||!g.settings.finishFirst&&remaining.length>1)return null;
  if(g.settings.finishLast)for(const player of remaining)if(!g.rankings.includes(player.id))g.rankings.push(player.id);
  const individual=Object.fromEntries(g.players.map(p=>[p.id,g.settings.finishLast?g.players.length-g.rankings.indexOf(p.id)-1:Number(p.id===first)]));
  const teamScores=new Map();
  if(g.settings.teams)for(const player of g.players)teamScores.set(player.team,(teamScores.get(player.team)||0)+individual[player.id]);
  const scores=Object.fromEntries(g.players.map(p=>[p.id,g.settings.teams?teamScores.get(p.team):individual[p.id]]));
  const firstTeam=g.players.find(p=>p.id===first).team,highest=Math.max(...Object.values(scores));
  const winners=g.settings.teams?g.players.filter(p=>g.settings.finishFirst?p.team===firstTeam:scores[p.id]===highest).map(p=>p.id):[first];
  g.result={winners,scores};g.phase='finished';return g.result;
}

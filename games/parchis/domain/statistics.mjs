const position=p=>Math.max(0,p.step+1);
function statisticalRank(g,id){
  if(g.settings.teams&&!g.settings.finishFirst){
    const teams=[...new Set(g.players.map(p=>p.team))].map(team=>{
      const members=g.players.filter(p=>p.team===team),ids=members.map(p=>p.id),pieces=g.pieces.filter(p=>ids.includes(p.owner));
      return {team,finished:pieces.every(p=>p.step===g.settings.board*17+3),last:Math.max(...ids.map(id=>g.rankings.indexOf(id))),progress:pieces.reduce((n,p)=>n+position(p),0)/members.length};
    });
    const completed=teams.filter(t=>t.finished).sort((a,b)=>a.last-b.last);
    const order=g.result?[...completed,...teams.filter(t=>!t.finished).sort((a,b)=>b.progress-a.progress)]:completed;
    return order.findIndex(t=>t.team===g.players.find(p=>p.id===id).team);
  }
  const order=[...g.rankings];
  if(g.result)order.push(...g.players.filter(p=>!order.includes(p.id)).sort((a,b)=>g.pieces.filter(p=>p.owner===b.id).reduce((n,p)=>n+position(p),0)-g.pieces.filter(p=>p.owner===a.id).reduce((n,p)=>n+position(p),0)).map(p=>p.id));
  return order.indexOf(id);
}
export function statisticalScore(g,id){
  const player=g.players.find(p=>p.id===id),stats=g.stats[id],length=g.settings.board*17+4;
  const progress=g.pieces.filter(p=>p.owner===id).reduce((sum,p)=>sum+position(p),0);
  const enemies=g.players.filter(p=>p.id!==id&&(!g.settings.teams||p.team!==player.team));
  const remaining=enemies.reduce((sum,enemy)=>sum+g.settings.pieces*length-g.pieces.filter(p=>p.owner===enemy.id).reduce((n,p)=>n+position(p),0),0);
  const rank=statisticalRank(g,id),finishBonus=rank<0?0:Math.floor(5000/2**rank);
  return stats.captures*100+stats.goals*200-stats.lost*100+progress*10+remaining-stats.rolls*10+finishBonus;
}
export function recordCaptureChance(stats,winningOutcomes,outcomes){
  if(!winningOutcomes)return;
  stats.predictedCaptures+=winningOutcomes;stats.predictionOutcomes+=outcomes;stats.threatOpportunities++;
}

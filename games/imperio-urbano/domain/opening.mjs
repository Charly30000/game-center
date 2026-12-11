import {TOKEN_NAMES} from '../public/tokens.js';

const tokenSlots=TOKEN_NAMES.map((_,index)=>index);

export function assignTokens(entrants,randomIndex){
  const reserved=new Set(entrants.map(p=>p.token).filter(token=>tokenSlots.includes(token)));
  const used=new Set();
  const available=tokenSlots.filter(token=>!reserved.has(token));
  return entrants.map(player=>{
    if(reserved.has(player.token)&&!used.has(player.token)){
      used.add(player.token);
      return player.token;
    }
    const index=randomIndex(available.length);
    return available.splice(index,1)[0];
  });
}

export function shuffle(items,random){
  const copy=[...items];
  for(let i=copy.length-1;i>0;i--){
    const j=random(i+1);
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}

export function rollPair(random){
  return [1+random(6),1+random(6)];
}

export function drawOpeningOrder(players,random){
  const rounds=[],lottery=[];
  function rank(group,depth){
    if(group.length===1)return group;
    // Protege también las simulaciones con fuentes que pueden repetir indefinidamente.
    if(depth===12){
      const order=shuffle(group,random);
      lottery.push(order.map(p=>p.id));
      return order;
    }
    const scores=new Map();
    const round=rounds[depth]??(rounds[depth]=[]);
    for(const player of group){
      const dice=rollPair(random),total=dice[0]+dice[1];
      round.push({playerId:player.id,dice,total});
      if(!scores.has(total))scores.set(total,[]);
      scores.get(total).push(player);
    }
    return [...scores.keys()].sort((a,b)=>b-a).flatMap(total=>rank(scores.get(total),depth+1));
  }
  const ordered=rank(players,0);
  return {players:ordered,orderDraw:{rounds,order:ordered.map(p=>p.id),lottery}};
}

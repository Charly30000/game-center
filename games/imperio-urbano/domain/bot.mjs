import {BOARD,DISTRICTS,JAIL_FEE} from '../public/board-data.js';
import {buildUnit,districtPlan,propertyOptions,rent} from './economy.mjs';

export const MANAGEMENT_LIMIT=3;

// El bot recibe exclusivamente la misma vista pública y personal que un mando.
const action=(type,input={})=>({type,input});
const owned=(g,id,tile)=>tile.group===null?[]:DISTRICTS[tile.group].filter(t=>g.deeds[t.id].owner===id);
function appraisal(g,p,t) {
  const d=g.deeds[t.id];
  let value=t.price;
  if (t.group!==null) {
    const others=DISTRICTS[t.group].filter(i=>i.id!==t.id);
    const mine=others.filter(i=>g.deeds[i.id].owner===p.id).length;
    const near=others.some(i=>g.deeds[i.id].owner && others.every(j=>g.deeds[j.id].owner===g.deeds[i.id].owner));
    value+=t.price*(mine===others.length?1.45 : mine*.30);
    if (near && mine===0) value+=t.price*.2;
    // Los barrios naranja y rojo reciben tráfico recurrente desde la cárcel.
    if (t.group===3||t.group===4) value*=1.12;
  } else if(t.type==='station') {
    value*=1+.2*BOARD.filter(i=>i.type==='station'&&i.id!==t.id&&g.deeds[i.id].owner===p.id).length;
  }
  return Math.round(value-(d?.mortgaged ? t.mortgage+t.interest : 0));
}
function valueOf(g,p,side) {
  return side.cash+side.cards.length*45+side.tiles.reduce((v,id)=>v+appraisal(g,p,BOARD[id]),0);
}
const pack=(cash=0,tiles=[])=>({cash,tiles,cards:[]});
function propose(g,p,v,reserve,allowOffer) {
  if (v.offers.some(o=>o.from===p.id)) return null;
  const mine=v.tradeable[p.id]?.tiles??[];
  for (const targetId of v.targets) {
    const other=g.players.find(other=>other.id===targetId);
    const theirs=v.tradeable[targetId]?.tiles??[];
    for (const id of theirs) {
      const t=BOARD[id];
      if (t.group===null || owned(g,p.id,t).length!==DISTRICTS[t.group].length-1) continue;
      const swap=mine.find(k=>{
        const m=BOARD[k];
        return m.group!==null&&m.group!==t.group&&owned(g,other.id,m).length===DISTRICTS[m.group].length-1;
      });
      if (swap!==undefined) {
        const supplement=Math.max(0,Math.round((t.price-BOARD[swap].price)*1.2));
        const myFee=g.deeds[id].mortgaged?t.interest:0;
        const theirFee=g.deeds[swap].mortgaged?BOARD[swap].interest:0;
        const proposal={to:targetId,give:pack(supplement,[swap]),want:pack(0,[id])};
        if (supplement+myFee<=p.cash-reserve && other.cash+supplement>=theirFee && allowOffer(proposal))
          return action('offer',proposal);
      }
      const bid=Math.ceil(appraisal(g,other,t)*1.22/5)*5;
      const proposal={to:targetId,give:pack(bid),want:pack(0,[id])};
      if (bid<=p.cash-reserve && bid<=appraisal(g,p,t) && allowOffer(proposal)) return action('offer',proposal);
    }
  }
  return null;
}
function preferredBuild(g,p,tiles,reserve){
  const gain=id=>(BOARD[id].rents[g.deeds[id].level+1]-g.deeds[id].rent)/BOARD[id].buildCost;
  return tiles.filter(id=>p.cash-BOARD[id].buildCost>=reserve*.5).sort((a,b)=>gain(b)-gain(a))[0];
}

function chooseBuild(g,p,v,reserve,managementLeft){
  const first=preferredBuild(g,p,v.properties.build,reserve);
  if(first===undefined)return null;
  const individual=action('build',{tile:first});
  const district=DISTRICTS[BOARD[first].group];
  if(district.length>managementLeft)return individual;
  const plan=districtPlan(g,p,'build',first);
  if(plan?.developments.length!==district.length||p.cash+plan.amount<reserve*.5)return individual;

  // Solo agrupamos si la estrategia individual levantaría esta misma ronda de obras.
  const projected={...g,deeds:{...g.deeds},bank:{...g.bank}};
  const person={...p};
  const pending=new Set(district.map(tile=>tile.id));
  for(const id of pending)projected.deeds[id]={...g.deeds[id]};
  let next=first;
  while(pending.delete(next)){
    const tile=BOARD[next];
    person.cash+=buildUnit(projected,tile);
    projected.deeds[next].rent=rent(projected,tile);
    if(!pending.size)return action('build-district',{tile:first});
    next=preferredBuild(projected,person,propertyOptions(projected,person).build,reserve);
  }
  return individual;
}

export function decide(g,v,id,{managed=false,managementLeft=managed?0:MANAGEMENT_LIMIT,proposed=false,allowOffer=()=>true}={}) {
  const p=g.players.find(q=>q.id===id),can=type=>v.actions.includes(type);
  const reserve=[90,130,165][p.token%3]+Math.min(120,Math.floor(g.turn/6));
  const incoming=v.offers.find(o=>o.to===id);
  if(incoming&&can('accept')) {
    const received=valueOf(g,p,incoming.give),given=valueOf(g,p,incoming.want);
    return action(received>=given*.98?'accept':'reject',{offerId:incoming.id});
  }
  if(can('bid')) {
    const tile=BOARD[g.auction.tile],ceiling=Math.min(p.cash,Math.max(p.cash-reserve/2,0),appraisal(g,p,tile));
    const amount=Math.min(Math.floor(ceiling),g.auction.bid+Math.max(10,Math.floor(tile.price/5)));
    return amount>g.auction.bid?action('bid',{amount}):action('pass');
  }
  if(g.debt?.debtor===id) {
    if(can('use-card'))return action('use-card');
    if(can('pay-debt'))return action('pay-debt');
    if(v.insolvent) return action('bankrupt');
    const mortgage=[...v.properties.mortgage].sort((a,b)=>appraisal(g,p,BOARD[a])/BOARD[a].mortgage-appraisal(g,p,BOARD[b])/BOARD[b].mortgage);
    if(mortgage.length) return action('mortgage',{tile:mortgage[0]});
    const sell=[...v.properties.sell].sort((a,b)=>g.deeds[a].rent-g.deeds[b].rent);
    if(sell.length) return action('sell',{tile:sell[0]});
  }
  const canPropose=!proposed && can('offer') && g.turn>=4;
  if(g.turnId!==p.id)return null;
  if(can('buy')||can('decline')) {
    const tile=BOARD[p.position];
    const cushion=appraisal(g,p,tile)>tile.price*1.5 ? 0 : g.turn<25 ? 30 : reserve/2;
    return can('buy')&&p.cash-tile.price>=cushion ? action('buy') : action('decline');
  }
  if(managementLeft>0&&can('build')) {
    const build=chooseBuild(g,p,v,reserve,managementLeft);
    if(build)return build;
  }
  if(managementLeft>0&&can('redeem')) {
    const id=v.properties.redeem.find(id=>p.cash-BOARD[id].mortgage-BOARD[id].interest>=reserve*1.5);
    if(id!==undefined) return action('redeem',{tile:id});
  }
  if(canPropose) {
    const result=propose(g,p,v,reserve,allowOffer);
    if(result)return result;
  }
  if(can('use-card'))return action('use-card');
  if(can('pay-jail')&&g.turn<35&&p.cash>=reserve+JAIL_FEE)return action('pay-jail');
  if(can('roll'))return action('roll');
  if(can('end-turn'))return action('end-turn');
  return null;
}

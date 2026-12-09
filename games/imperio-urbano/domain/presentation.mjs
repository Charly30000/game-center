import {CARDS} from './cards.mjs';
import {ASSETS,districtPlan,held,netWorth,propertyOptions,redemptionPrice,rent,transferable} from './economy.mjs';
import {BOARD,JAIL_FEE} from '../public/board-data.js';
import {canNegotiate} from './trades.mjs';
import {isInsolvent,mayBid,mayEndTurn,owesJailFee} from './engine.mjs';
import {planFundingLiquidation} from './funding-liquidation.mjs';
export function publicView(s) {
  const {houses,hotels}=s.bank;
  const {passed,...auction}=s.auction??{};
  const events=s.events.map(event=>{
    if(event.type!=='trade-open'&&event.type!=='trade-counter')return event;
    const {give,want,fees,tradeKind,...summary}=event;
    return summary;
  });
  return {revision:s.revision,turn:s.turn,turnId:s.turnId,phase:s.phase,tradeWindow:s.phase==='end'?s.tradeWindow:null,dice:s.dice,winner:s.winner,
    rollWindow:s.phase==='roll'?{id:s.tradeWindow,extra:s.doubles>0}:null,
    bank:{houses,hotels},auction:s.auction?auction:null,debt:s.debt,events,orderDraw:s.orderDraw,
    deeds:Object.fromEntries(ASSETS.map(t=>{
      const {owner,level,mortgaged}=s.deeds[t.id];
      const holder=mortgaged?s.players.find(p=>p.id===owner):null;
      return [t.id,{owner,level,mortgaged,rent:rent(s,t),redeemCost:holder?redemptionPrice(s,holder,t):null}];
    })),
    players:s.players.map(p => ({id:p.id,name:p.name,avatar:p.avatar,bot:p.bot,token:p.token,position:p.position,cash:p.cash,
      jailed:p.jailed,attempts:p.attempts,bankrupt:p.bankrupt,cardCount:p.cards.length,worth:netWorth(s,p)}))};
}
export function personalView(s,p) {
  const properties=propertyOptions(s,p),actions=Object.keys(properties).filter(k=>properties[k].length);
  const districtWorks={};
  const debtQuotes={};
  if(!p.bot&&(properties.sell.length||properties.mortgage.length)){
    for(const priority of properties.sell.length?['sell','mortgage']:['mortgage']){
      const plan=planFundingLiquidation(s,p,priority);
      if(plan)debtQuotes[priority]=plan.quote;
    }
    if(Object.keys(debtQuotes).length)actions.push('auto-liquidate');
  }
  if(!p.bot)for(const type of ['build','sell'])if(properties[type].length){
    for(const tile of held(s,p.id).filter(t=>t.group!==null)){
      const plan=districtPlan(s,p,type,tile.id);
      if(plan)(districtWorks[tile.id]??={})[type]={amount:plan.amount,developments:plan.developments};
    }
  }
  const participants=s.players.filter(o=>canNegotiate(s,p,o)).map(o=>o.id);
  const offers=s.offers.filter(o=>(o.from===p.id&&participants.includes(o.to))||(o.to===p.id&&participants.includes(o.from)))
    .map(({id,from,to,give,want})=>({id,from,to,give,want}));
  const incoming=offers.filter(o=>o.to===p.id);
  const targets=s.turnId===p.id?participants:[];
  if (!p.bankrupt&&s.phase!=='finished') {
    if (p.id===s.turnId) {
      if (s.phase==='roll') {
        actions.push('roll');
        if (p.jailed&&p.cash>=JAIL_FEE) actions.push('pay-jail');
        if (p.jailed&&p.cards.length) actions.push('use-card');
      } else if (s.phase==='purchase') {
        actions.push('decline');if(p.cash>=BOARD[p.position].price)actions.push('buy');
      }
      if (mayEndTurn(s,p)) actions.push('end-turn');
    }
    if (mayBid(s,p.id)) actions.push('pass','bid');
    if(s.debt?.debtor===p.id){
      if(p.cash>=s.debt.amount)actions.push('pay-debt');
      if(owesJailFee(s,p)&&p.cards.length)actions.push('use-card');
    }
    actions.push('bankrupt');
    if (targets.length) actions.push('offer');
    if (offers.some(o=>o.from===p.id)) actions.push('cancel-offer');
    if (incoming.length) actions.push('accept','reject','counter-offer');
  }
  const tradeable={};
  const reachable=new Set([...targets,...incoming.map(o=>o.from)]);
  if(reachable.size)for(const q of s.players)if(q===p||reachable.has(q.id)){
    tradeable[q.id]={tiles:held(s,q.id).filter(t=>transferable(s,t)).map(t=>t.id),cards:[...q.cards]};
  }
  return {actions,properties,districtWorks,debtQuotes,targets,offers,tradeable,insolvent:isInsolvent(s,p),cards:p.cards.map(id=>({id,name:CARDS[id].name})),ledger:p.ledger};
}

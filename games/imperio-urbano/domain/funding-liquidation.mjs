import {BOARD,JAIL_FEE} from '../public/board-data.js';
import {buildingSaleValue,held,propertyOptions,sellBuilding} from './economy.mjs';

function cheapest(ids,value){
  return ids.map(id=>BOARD[id]).sort((a,b)=>value(a)-value(b)||a.id-b.id)[0];
}

function fundingTarget(s,p){
  if(s.phase==='debt')return s.debt?.debtor===p.id?{purpose:'debt',required:s.debt.amount}:null;
  if(s.turnId!==p.id)return null;
  if(s.phase==='purchase'){
    const tile=BOARD[p.position];
    if(tile?.price&&!s.deeds[tile.id].owner)return {purpose:'purchase',tile:tile.id,required:tile.price};
  }
  if(p.jailed&&['roll','end'].includes(s.phase))return {purpose:'jail',required:JAIL_FEE};
  return null;
}

export function planFundingLiquidation(s,p,priority){
  if(p.bankrupt)return null;
  if(priority!=='sell'&&priority!=='mortgage')return null;
  const target=fundingTarget(s,p);
  if(!target||p.cash>=target.required)return null;

  const titles=held(s,p.id);
  const projected={...s,bank:{...s.bank},deeds:{...s.deeds}};
  for(const tile of titles)projected.deeds[tile.id]={...s.deeds[tile.id]};
  const person={...p};
  const mortgaged=[];
  while(person.cash<target.required){
    const options=propertyOptions(projected,person);
    const type=options[priority].length?priority:priority==='sell'?'mortgage':'sell';
    const next=cheapest(options[type],type==='sell'?tile=>buildingSaleValue(projected,tile):tile=>tile.mortgage);
    if(!next)break;
    if(type==='sell')person.cash+=sellBuilding(projected,next);
    else {
      Object.assign(projected.deeds[next.id],{mortgaged:true,interestPaidAt:0});
      mortgaged.push({tile:next.id,amount:next.mortgage});
      person.cash+=next.mortgage;
    }
  }
  const sold=titles.filter(tile=>s.deeds[tile.id].level!==projected.deeds[tile.id].level).map(tile=>{
    const from=s.deeds[tile.id].level,to=projected.deeds[tile.id].level;
    return {tile:tile.id,from,to,amount:tile.buildCost*(from-to)/2};
  });
  const gained=person.cash-p.cash;
  if(!gained)return null;
  const {houses,hotels}=projected.bank;
  return {quote:{...target,sold,mortgaged,gained,cashAfter:person.cash},houses,hotels};
}

import {BOARD,DISTRICTS} from '../public/board-data.js';
export const ASSETS = BOARD.filter(tile => tile.price);
export const deedOf = (s,tile) => s.deeds[tile.id];
export const held = (s,id) => ASSETS.filter(tile => deedOf(s,tile).owner === id);
const resaleValue = (tile,level) => tile.buildCost*level/2;
export function rent(s,tile) {
  const deed = deedOf(s,tile);
  if (!deed?.owner || deed.mortgaged) return 0;
  if (tile.type !== 'street') {
    const count = ASSETS.filter(t => t.type === tile.type && deedOf(s,t).owner === deed.owner).length;
    return tile.rents[count-1];
  }
  if (deed.level) return tile.rents[deed.level];
  return tile.rents[0] * (DISTRICTS[tile.group].every(t => deedOf(s,t).owner === deed.owner) ? 2 : 1);
}
export const interest = tile => tile.interest;
export function redemptionPrice(s,p,t) {
  const paid=deedOf(s,t).interestPaidAt;
  return t.mortgage+(paid && paid>=p.lastDecision ? 0 : interest(t));
}
export function netWorth(s,p) {
  return p.cash + held(s,p.id).reduce((sum,t) => sum+(deedOf(s,t).mortgaged ? t.price-t.mortgage : t.price)+t.buildCost*deedOf(s,t).level,0);
}
export function liquidity(s,p) {
  return p.cash + held(s,p.id).reduce((sum,t) => sum+(deedOf(s,t).mortgaged ? 0 : t.mortgage)+resaleValue(t,deedOf(s,t).level),0);
}
export function transferable(s,tile) {
  return tile.group === null || DISTRICTS[tile.group].every(t => !deedOf(s,t).level);
}
export function mayManage(s,p) {
  return !p.bankrupt && (['roll','end'].includes(s.phase) || (s.phase === 'debt' && s.debt.debtor === p.id)
    || (s.phase==='purchase' && s.turnId===p.id));
}
export function propertyOptions(s,p) {
  const options = {build:[],sell:[],mortgage:[],redeem:[]};
  if (!mayManage(s,p)) return options;
  for (const t of held(s,p.id)) {
    const d = deedOf(s,t);
    if (d.mortgaged) {
      if (['roll','end'].includes(s.phase) && p.cash >= redemptionPrice(s,p,t)) options.redeem.push(t.id);
      continue;
    }
    if (transferable(s,t)) options.mortgage.push(t.id);
    if (t.group === null) continue;
    const group = DISTRICTS[t.group].map(tile => deedOf(s,tile));
    if (d.level && group.every(item => item.level <= d.level)) options.sell.push(t.id);
    if (!['roll','end'].includes(s.phase) || !group.every(item => item.owner === p.id && !item.mortgaged && item.level >= d.level)) continue;
    if (d.level < 5 && p.cash >= t.buildCost && (d.level === 4 ? s.bank.hotels : s.bank.houses) > 0) options.build.push(t.id);
  }
  return options;
}
export function liquidateBuildings(s,tiles) {
  let credit=0;
  for (const tile of tiles) {
    const deed=deedOf(s,tile);
    credit+=resaleValue(tile,deed.level);
    if (deed.level===5) s.bank.hotels++;
    else s.bank.houses+=deed.level;
    deed.level=0;
  }
  return credit;
}

function needsDistrictSale(s,tile) {
  return deedOf(s,tile).level===5&&s.bank.houses<4;
}

export function buildingSaleValue(s,tile) {
  if(needsDistrictSale(s,tile))return DISTRICTS[tile.group].reduce((sum,street)=>sum+resaleValue(street,deedOf(s,street).level),0);
  return resaleValue(tile,1);
}

export function sellBuilding(s,t) {
  const d=deedOf(s,t);
  // Al faltar casas de cambio se liquida el grupo completo a mitad de coste.
  if(needsDistrictSale(s,t))return liquidateBuildings(s,DISTRICTS[t.group]);
  if (d.level === 5) {s.bank.hotels++; s.bank.houses-=4;}
  else s.bank.houses++;
  d.level--;
  return resaleValue(t,1);
}

export function buildUnit(s,t) {
  const deed=deedOf(s,t);
  if(deed.level===4){s.bank.houses+=4;s.bank.hotels--;}
  else s.bank.houses--;
  deed.level++;
  return -t.buildCost;
}

export function districtPlan(s,p,type,id) {
  const selected=BOARD[id],deed=s.deeds[id];
  const group=DISTRICTS[selected?.group];
  if(!group||deed.owner!==p.id||!mayManage(s,p)||!group.every(t=>s.deeds[t.id].owner===p.id))return null;
  const building=type==='build';
  const level=deed.level+(building?1:-1);
  if(level<0||level>5)return null;
  const needsWork=t=>building?projected.deeds[t.id].level<level:projected.deeds[t.id].level>level;
  const projected={...s,bank:{...s.bank},deeds:{...s.deeds}};
  for(const t of group)projected.deeds[t.id]={...s.deeds[t.id]};
  const person={...p};
  while(group.some(needsWork)){
    const permitted=propertyOptions(projected,person)[type];
    const next=group.find(t=>needsWork(t)&&permitted.includes(t.id));
    if(!next)return null;
    person.cash+=building?buildUnit(projected,next):sellBuilding(projected,next);
  }
  const developments=group.map(t=>({tile:t.id,from:s.deeds[t.id].level,to:projected.deeds[t.id].level}))
    .filter(change=>change.from!==change.to);
  if(developments.length<2)return null;
  return {amount:person.cash-p.cash,developments,houses:projected.bank.houses,hotels:projected.bank.hotels};
}

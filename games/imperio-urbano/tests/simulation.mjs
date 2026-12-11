import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {ASSETS} from '../domain/economy.mjs';
import {DECKS} from '../domain/cards.mjs';
import {createMatch} from '../domain/engine.mjs';
import {autoStep} from '../domain/game.mjs';
import {DISTRICTS} from '../public/board-data.js';

export function seeded(seed) {
  let n=seed>>>0;
  return max=>{
    n=(n+0x6d2b79f5)>>>0;
    let t=Math.imul(n^(n>>>15),1|n);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return Math.floor(((t^(t>>>14))>>>0)/4294967296*max);
  };
}
const deckIds=Object.values(DECKS).flat().map(c=>c.id);
export function invariants(s) {
  let houses=s.bank.houses,hotels=s.bank.hotels,cash=s.bank.flow;
  const cards=new Set(Object.values(s.decks).flat());
  assert(houses>=0 && hotels>=0);
  for (const p of s.players) {
    assert(Number.isSafeInteger(p.cash)&&p.cash>=0);
    assert(Number.isInteger(p.position)&&p.position>=0&&p.position<40);
    assert(!p.jailed || p.position===10);
    cash+=p.cash;
    for (const id of p.cards) {assert(!cards.has(id));cards.add(id);}
    assert(!p.bankrupt || (!p.cash&&!p.cards.length));
  }
  assert.equal(cards.size,deckIds.length);
  assert.equal(s.players.reduce((n,p)=>n+p.cards.length,0)+s.decks.chance.length+s.decks.chest.length,32);
  assert.equal(cash,0);
  for (const t of ASSETS) {
    const d=s.deeds[t.id];
    assert(d.owner===null || s.players.some(p=>p.id===d.owner&&!p.bankrupt));
    assert(d.level>=0 && d.level<=5 && Number.isInteger(d.level));
    if (d.level===5)hotels++;else houses+=d.level;
    if(d.level) assert(DISTRICTS[t.group].every(t=>s.deeds[t.id].owner===d.owner&&!s.deeds[t.id].mortgaged && Math.abs(s.deeds[t.id].level-d.level)<=1));
  }
  assert.equal(houses,32);assert.equal(hotels,12);
  if (s.phase==='debt') {
    assert(s.debt.amount>0);
    assert.equal(s.debt,s.payments[0]);
    assert(s.players.some(p=>p.id===s.debt.debtor&&!p.bankrupt));
  }
  if (s.phase==='auction'){
    assert(s.auction&&s.deeds[s.auction.tile].owner===null);
    const bidder=s.players.find(p=>p.id===s.auction.turnId);
    assert(bidder&&!bidder.bankrupt&&bidder.cash>s.auction.bid&&bidder.id!==s.auction.leader);
    assert(s.auction.eligible.includes(bidder.id)&&!s.auction.passed.includes(bidder.id));
  }
  if(s.phase==='finished')assert.equal(s.players.filter(p=>!p.bankrupt).length,1);
  else if (!s.auction && !s.debt)assert(!s.players.find(p=>p.id===s.turnId).bankrupt);
}
export function simulate(seed,count,maxActions=12000) {
  const ids=Array.from({length:count},(_,i)=>'s'+i);
  const random=seeded(seed);
  const s=createMatch(ids.map((id,i)=>({id,name:'Distrito '+i,bot:true})),{random,randomTokenIndex:random});
  const memory={};
  for(let i=0;i<maxActions && !s.winner;i++) {
    try {assert(autoStep(s,memory,ids),'Ningún actor avanza');invariants(s);}
    catch(error){throw Error('Semilla '+seed+', plazas '+count+', turno '+s.turn+', acción '+i+', fase '+s.phase+': '+error.message,{cause:error});}
  }
  return {seed,count,turns:s.turn,actions:s.revision,winner:s.winner};
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const total=Number(process.argv[2]??100),first=Number(process.argv[3]??1),limit=Number(process.argv[4]??12000);
  assert(Number.isInteger(total)&&total>0&&Number.isInteger(first)&&Number.isInteger(limit)&&limit>0);
  const start=performance.now(),summary={total,first,finished:0,actions:0,maxTurns:0,byPlayers:{},capSeeds:[]};
  for(let seed=first;seed<first+total;seed++) {
    const n=2+((seed-1)%7);
    const r=simulate(seed,n,limit);
    summary.actions+=r.actions;summary.maxTurns=Math.max(summary.maxTurns,r.turns);
    summary.byPlayers[n]=(summary.byPlayers[n]??0)+1;
    if (r.winner) summary.finished++;else summary.capSeeds.push(seed);
  }
  console.log(JSON.stringify({...summary,seconds:Math.round((performance.now()-start)/100)/10}));
}

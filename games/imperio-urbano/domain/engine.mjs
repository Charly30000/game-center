import {randomInt} from 'node:crypto';
import {BOARD,DISTRICTS,JAIL_FEE} from '../public/board-data.js';
import {CARDS,DECKS,cardInstruction} from './cards.mjs';
import {ASSETS,buildUnit,deedOf,districtPlan,held,interest,liquidateBuildings,liquidity,propertyOptions,redemptionPrice,rent,sellBuilding} from './economy.mjs';
import {GameError,requireThat} from './errors.mjs';
import {playerById,record,transfer} from './records.mjs';
import {offer,expireOffers,respond} from './trades.mjs';
import {planFundingLiquidation} from './funding-liquidation.mjs';
import {assignTokens,drawOpeningOrder,rollPair,shuffle} from './opening.mjs';

export function createMatch(entrants,{random=randomInt,randomTokenIndex=randomInt}={}) {
  requireThat(entrants.length >= 2 && entrants.length <= 8 && new Set(entrants.map(p=>p.id)).size === entrants.length,'Se necesitan de dos a ocho plazas distintas.');
  const tokens=assignTokens(entrants,randomTokenIndex);
  const participants=entrants.map(({id,name,avatar=0,bot=false},i)=>({
    id,name,avatar,bot,token:tokens[i],position:0,cash:1500,jailed:false,attempts:0,bankrupt:false,cards:[],lastDecision:0,
    ledger:[{seq:0,amount:1500,text:'Capital inicial'}],
  }));
  const {players,orderDraw}=drawOpeningOrder(participants,random);
  const s={players,random,orderDraw,turn:1,turnId:players[0].id,tradeWindow:1,doubles:0,dice:null,phase:'roll',revision:0,seq:0,events:[],
    deeds:Object.fromEntries(ASSETS.map(t=>[t.id,{owner:null,level:0,mortgaged:false}])),
    bank:{houses:32,hotels:12,flow:-1500*players.length},decks:{},offers:[],nextOffer:1,rejectedTrades:new Map(),
    payments:[],debt:null,resumeMove:null,auction:null,auctionQueue:[],winner:null};
  for (const [key,cards] of Object.entries(DECKS)) s.decks[key]=shuffle(cards.map(c=>c.id),random);
  record(s,'order','Sorteo del Puerto: '+players[0].name+' abre el turno.',{actor:s.turnId});
  record(s,'start','La ciudad abre sus puertas. Empieza '+players[0].name+'.',{actor:s.turnId});
  return s;
}
function queueBill(s,p,creditor,amount,label,source,tile) {
  if (amount>0) s.payments.push({debtor:p.id,creditor,amount,label,source,tile});
}
function jail(s,p) {
  const from=p.position;
  p.position=10;p.jailed=true;p.attempts=0;s.doubles=0;s.phase='end';
  record(s,'jail',p.name+' ingresa en la Casa de Guardia.',{actor:p.id,from,to:10,tile:10});
}
function walk(s,p,steps,{collectStart=true,special}={}) {
  const from=p.position,to=(from+steps+40)%40;
  p.position=to;
  const move=record(s,'move',p.name+' llega a '+BOARD[to].name+'.',{actor:p.id,from,to,tile:to,steps});
  if (collectStart&&from+steps>=40)
    transfer(s,null,p,200,'Paso por la Puerta del Alba',{source:'start',tile:0,moveSeq:move.seq});
  land(s,p,special);
}
function draw(s,p,deck) {
  const stack=s.decks[deck],id=stack.shift(),c=CARDS[id];
  record(s,'card',c.name+'.',{actor:p.id,tile:p.position,card:id,cardEffect:c.effect,deck,cardName:c.name,instruction:cardInstruction(deck,c)});
  if (c.effect === 'keep') {p.cards.push(id);return;}
  stack.push(id);
  switch(c.effect) {
    case 'goto': return walk(s,p,(c.value-p.position+40)%40,{collectStart:c.collectStart});
    case 'back': return walk(s,p,-c.value,{collectStart:c.collectStart});
    case 'jail': return jail(s,p);
    case 'station': case 'utility': {
      let n=1;
      while(BOARD[(p.position+n)%40].type!==c.effect) n++;
      return walk(s,p,n,{collectStart:c.collectStart,special:c.effect});
    }
    case 'cash':
      if (c.value>0) transfer(s,null,p,c.value,c.name,{source:'card',tile:p.position});
      else queueBill(s,p,null,-c.value,c.name,'card',p.position);
      break;
    case 'repair': {
      const cost=held(s,p.id).reduce((sum,t)=>{const level=deedOf(s,t).level;return sum+(level===5 ? c.value[1] : level*c.value[0]);},0);
      queueBill(s,p,null,cost,c.name,'card',p.position);break;
    }
    case 'take-each': case 'give-each':
      for (const other of s.players) if (other.id!==p.id&&!other.bankrupt) {
        if (c.effect==='take-each') queueBill(s,other,p.id,c.value,c.name,'card',p.position);
        else queueBill(s,p,other.id,c.value,c.name,'card',p.position);
      }
      break;
  }
}
function pair(s) {return rollPair(s.random);}
function land(s,p,special) {
  const tile=BOARD[p.position];
  if (tile.price) {
    const d=deedOf(s,tile);
    if (!d.owner) {s.phase='purchase';return;}
    if (d.owner===p.id||d.mortgaged) return;
    let amount=rent(s,tile);
    if (tile.type==='utility') {
      const dice=special ? pair(s) : s.dice;
      if (special) record(s,'utility-roll','Lectura del contador: '+dice.join(' + ')+'.',{actor:p.id,dice,tile:p.position});
      amount=(special ? 10 : amount)*(dice[0]+dice[1]);
    } else if (special==='station') amount*=2;
    queueBill(s,p,d.owner,amount,'Alquiler de '+tile.name,'rent',tile.id);
  } else if (tile.type==='chance'||tile.type==='chest') draw(s,p,tile.type);
  else if (tile.type==='tax') queueBill(s,p,null,tile.tax,tile.name,'tax',tile.id);
  else if (tile.type==='go-jail') jail(s,p);
}
function roll(s,p) {
  s.dice=pair(s);const [a,b]=s.dice;
  record(s,'roll',p.name+' lanza '+a+' y '+b+'.',{actor:p.id,dice:[a,b],tile:p.position});
  s.phase='end';
  if (p.jailed) {
    s.doubles=0;
    if (a!==b && ++p.attempts<3) return;
    if (a!==b) {
      queueBill(s,p,null,JAIL_FEE,'Salida obligatoria de la Casa de Guardia','jail',10);
      s.resumeMove={id:p.id,steps:a+b};return;
    }
    p.jailed=false;p.attempts=0;
  } else {
    s.doubles=a===b ? s.doubles+1 : 0;
    if (s.doubles===3) return jail(s,p);
  }
  walk(s,p,a+b);
}
export function mayEndTurn(s,p) {
  return s.turnId===p.id&&s.phase==='end';
}
function turn(s) {
  expireOffers(s,s.turnId,true);s.tradeWindow++;
  let index=s.players.findIndex(p=>p.id===s.turnId);
  do {index=(index+1)%s.players.length;} while(s.players[index].bankrupt);
  s.doubles=0;s.turn++;
  s.turnId=s.players[index].id;s.phase='roll';
  record(s,'turn','Turno de '+s.players[index].name+'.',{actor:s.turnId});
}
function startAuction(s,id) {
  s.phase='auction';
  s.auction={tile:id,bid:0,leader:null,turnId:s.turnId,passed:[],eligible:[]};
  record(s,'auction','Se subasta '+BOARD[id].name+'.',{tile:id});
}
export function mayBid(s,id) {
  return s.phase==='auction'&&s.auction?.turnId===id;
}
function resolveAuction(s) {
  const a=s.auction;
  if (!a) return;
  a.eligible=s.players.filter(p=>!p.bankrupt&&!a.passed.includes(p.id)&&(p.id===a.leader||p.cash>a.bid)).map(p=>p.id);
  const start=s.players.findIndex(p=>p.id===a.turnId);
  const ordered=[...s.players.slice(start),...s.players.slice(0,start)];
  const next=ordered.find(p=>p.id!==a.leader&&a.eligible.includes(p.id));
  if(next){a.turnId=next.id;return;}
  if (a.leader) purchase(s,playerById(s,a.leader),a.tile,a.bid,{auction:true});
  else record(s,'auction','La subasta queda desierta.',{tile:a.tile});
  s.auction=null;s.phase='end';
}
function purchase(s,p,id,amount,{auction=false}={}) {
  const t=BOARD[id];
  transfer(s,p,null,amount,'Compra de '+t.name,{source:'buy',tile:id});
  const verb=auction?' gana la subasta de ':' adquiere ';
  record(s,'buy',p.name+verb+t.name+' por '+amount+' ¤.',{actor:p.id,tile:id,amount,...(auction?{auction:true}:{})});
  s.deeds[id].owner=p.id;s.phase='end';
}
function payBill(s,bill){
  const {debtor,creditor,amount,label,source,tile}=bill;
  transfer(s,playerById(s,debtor),playerById(s,creditor),amount,label,{source,tile});
}
export function owesJailFee(s,p){
  return s.phase==='debt'&&s.debt?.source==='jail'&&s.debt.debtor===p.id;
}
export function isInsolvent(s,p){
  return s.debt?.debtor===p.id&&liquidity(s,p)<s.debt.amount&&!(owesJailFee(s,p)&&p.cards.length);
}
function releaseFromJail(s,p){
  p.jailed=false;p.attempts=0;
  record(s,'release',p.name+' sale de la Casa de Guardia.',{actor:p.id,tile:10});
}
function removeDebt(s){
  s.payments.shift();
  s.debt=null;
}
function settle(s) {
  if(s.debt)return;
  while(s.payments.length) {
    const bill=s.payments[0],debtor=playerById(s,bill.debtor),creditor=playerById(s,bill.creditor);
    if (debtor.bankrupt || creditor?.bankrupt) {s.payments.shift();continue;}
    if (debtor.cash<bill.amount||bill.source==='jail') {s.debt=bill;s.phase='debt';return;}
    payBill(s,bill);
    s.payments.shift();
  }
  if (s.phase==='debt') s.phase='end';
  if (s.resumeMove) {
    const move=s.resumeMove,p=playerById(s,move.id);s.resumeMove=null;
    if (!p.bankrupt) {releaseFromJail(s,p);walk(s,p,move.steps);if (s.payments.length) return settle(s);}
  }
  do {
    if (!s.auction && s.auctionQueue.length && s.phase==='end') startAuction(s,s.auctionQueue.shift());
    resolveAuction(s);
  } while(!s.auction && s.auctionQueue.length && s.phase==='end');
  if(s.phase==='end'){
    const active=playerById(s,s.turnId);
    if(active.bankrupt)turn(s);
    else if(s.doubles&&!active.jailed){
      s.tradeWindow++;
      s.phase='roll';
      record(s,'turn','Tirada adicional de '+active.name+'.',{actor:active.id,extra:true});
    }
  }
}
function eliminate(s,p) {
  const creditor=playerById(s,s.debt?.debtor===p.id?s.debt.creditor:null);
  const estates=held(s,p.id);
  const developments=estates.filter(t=>deedOf(s,t).level).map(t=>({tile:t.id,from:deedOf(s,t).level,to:0}));
  const proceeds=liquidateBuildings(s,estates);
  const liquidation=creditor?{creditor:creditor.id,tiles:estates.map(t=>t.id),cards:p.cards.map(id=>CARDS[id].name),cash:p.cash,proceeds}:null;
  record(s,'bankrupt',p.name+' se declara en bancarrota.',{actor:p.id,developments,...(liquidation?{liquidation}:{})});
  let fees=0;
  for (const t of estates) {
    const d=deedOf(s,t);
    d.owner=creditor?.id??null;
    if (!creditor) {
      d.mortgaged=false;d.interestPaidAt=0;
      s.auctionQueue.push(t.id);
    }
    else if (d.mortgaged) {fees+=interest(t);d.interestPaidAt=s.revision+1;}
  }
  for (const id of p.cards) {
    if (creditor) creditor.cards.push(id);
    else s.decks[id.split('-')[0]].push(id);
  }
  p.cards=[];
  transfer(s,p,creditor,p.cash,'Liquidación de '+p.name,{source:'bankrupt'});
  if(creditor)transfer(s,null,creditor,proceeds,'Venta de casas y hoteles de '+p.name,{source:'bankrupt'});
  p.bankrupt=true;p.jailed=false;
  if(creditor)queueBill(s,creditor,null,fees,'Interés de hipotecas recibidas','mortgage');
  if(s.debt?.debtor===p.id||s.debt?.creditor===p.id){removeDebt(s);s.phase='end';}
  if(s.auction){
    const auction=s.auction;
    if(auction.leader===p.id){auction.leader=null;auction.bid=0;}
  }else if(!s.debt&&s.turnId===p.id){
    s.phase='end';
  }
  const live=s.players.filter(item=>!item.bankrupt);
  if (live.length===1) {
    s.winner=live[0].id;s.phase='finished';s.auction=null;s.offers=[];s.payments=[];s.resumeMove=null;s.auctionQueue=[];
    record(s,'win',live[0].name+' conquista la ciudad.',{actor:live[0].id});
  }
}
function manage(s,p,type,id) {
  requireThat(propertyOptions(s,p)[type].includes(id),'Operación inmobiliaria no disponible.');
  const t=BOARD[id],d=deedOf(s,t);
  const before=type==='build'||type==='sell'
    ? DISTRICTS[t.group].map(t=>({tile:t.id,from:s.deeds[t.id].level}))
    : [];
  let amount,label;
  if (type==='build') {
    amount=buildUnit(s,t);label=d.level===5?'Construcción de hotel':'Construcción de casa';
  } else if (type==='sell') {amount=sellBuilding(s,t);label='Venta de construcciones';}
  else if (type==='mortgage') {d.mortgaged=true;d.interestPaidAt=0;amount=t.mortgage;label='Hipoteca';}
  else {amount=-redemptionPrice(s,p,t);d.mortgaged=false;d.interestPaidAt=0;label='Cancelación de hipoteca';}
  const developments=before.map(change=>({...change,to:s.deeds[change.tile].level})).filter(change=>change.from!==change.to);
  const reason=label+' en '+t.name;
  transfer(s,amount<0?p:null,amount>0?p:null,Math.abs(amount),reason,{source:type,tile:id});
  record(s,type,reason+'.',{actor:p.id,tile:id,amount,...(developments.length?{developments}:{})});
}
function manageDistrict(s,p,type,id){
  const plan=districtPlan(s,p,type,id);
  requireThat(plan,'La operación de barrio ha dejado de estar disponible.');
  for(const change of plan.developments)s.deeds[change.tile].level=change.to;
  Object.assign(s.bank,{houses:plan.houses,hotels:plan.hotels});
  const reason=type==='build'?'Construcción conjunta en el barrio':'Venta conjunta de construcciones';
  transfer(s,type==='build'?p:null,type==='sell'?p:null,Math.abs(plan.amount),reason,{source:type,tile:id});
  record(s,type,reason+'.',{actor:p.id,tile:id,amount:plan.amount,developments:plan.developments});
}
function liquidateForFunds(s,p,priority){
  const plan=planFundingLiquidation(s,p,priority);
  requireThat(plan,'La liquidación automática no está disponible.');
  const {quote,houses,hotels}=plan;
  requireThat(quote.cashAfter>=quote.required,quote.purpose==='debt'?'Tus bienes no cubren la deuda.':'Tus bienes no cubren el importe pendiente.');
  for(const {tile,to} of quote.sold)s.deeds[tile].level=to;
  for(const {tile} of quote.mortgaged)Object.assign(s.deeds[tile],{mortgaged:true,interestPaidAt:0});
  Object.assign(s.bank,{houses,hotels});
  const purpose=quote.purpose==='purchase'?'comprar '+BOARD[quote.tile].name:quote.purpose==='jail'?'pagar la fianza':'pagar una deuda';
  transfer(s,null,p,quote.gained,'Liquidación automática para '+purpose,{source:'auto-liquidate'});
  record(s,'auto-liquidate',p.name+' reúne fondos para '+purpose+'.',{actor:p.id,debtLiquidation:quote});
}
export function perform(s,actor,type,input={}, {automated=false}={}) {
  const p=playerById(s,actor);
  requireThat(p&&!p.bankrupt&&s.phase!=='finished','Ya no puedes actuar en esta partida.');
  if (['roll','buy','decline','end-turn','pay-jail','use-card'].includes(type)) {
    requireThat(p.id===s.turnId,'Es el turno de otra persona.');
    if (type==='roll') {requireThat(s.phase==='roll','No se pueden lanzar los dados ahora.');roll(s,p);}
    else if (type==='buy'||type==='decline') {
      requireThat(s.phase==='purchase','No hay una compra pendiente.');
      const tile=BOARD[p.position];
      if (type==='buy') {requireThat(p.cash>=tile.price,'Saldo insuficiente.');purchase(s,p,tile.id,tile.price);}
      else startAuction(s,tile.id);
    } else if (type==='end-turn') {requireThat(mayEndTurn(s,p),'Quedan acciones por resolver.');turn(s);}
    else {
      const mandatory=owesJailFee(s,p);
      requireThat(p.jailed&&(s.phase==='roll'||type==='use-card'&&mandatory),'No puedes salir de la Casa de Guardia ahora.');
      if (type==='pay-jail') {
        requireThat(p.cash>=JAIL_FEE,`Se necesitan ${JAIL_FEE} para salir.`);
        transfer(s,p,null,JAIL_FEE,'Salida de la Casa de Guardia',{source:'jail',tile:10});
      }else{
        const id=input.cardId??p.cards[0];
        requireThat(id&&p.cards.includes(id),'No tienes ese salvoconducto.');
        p.cards.splice(p.cards.indexOf(id),1);s.decks[id.split('-')[0]].push(id);
      }
      if(mandatory)removeDebt(s);
      else releaseFromJail(s,p);
    }
  } else if (type==='bid'||type==='pass') {
    const a=s.auction;
    requireThat(mayBid(s,actor),'Es el turno de puja de otra persona.','NOT_AUCTION_TURN');
    if (type==='pass') a.passed.push(actor);
    else {
      const amount=input.amount;
      requireThat(Number.isSafeInteger(amount)&&amount>a.bid&&amount<=p.cash,'La puja debe superar la anterior y estar cubierta.');
      a.bid=amount;a.leader=actor;record(s,'bid',p.name+' ofrece '+amount+'.',{actor,tile:a.tile,amount});
    }
    a.turnId=s.players[(s.players.indexOf(p)+1)%s.players.length].id;
  } else if (['build','sell','mortgage','redeem'].includes(type)) manage(s,p,type,input.tile);
  else if(type==='build-district'||type==='sell-district')manageDistrict(s,p,type.split('-')[0],input.tile);
  else if(type==='auto-liquidate')liquidateForFunds(s,p,input.priority);
  else if(type==='pay-debt'){
    requireThat(s.phase==='debt'&&s.debt.debtor===actor,'No tienes un pago pendiente.');
    requireThat(p.cash>=s.debt.amount,'Aún no tienes saldo suficiente.');
    payBill(s,s.debt);
    removeDebt(s);
  }
  else if (type==='bankrupt') {
    requireThat(!automated||isInsolvent(s,p),'Aún puedes resolver el pago.');
    eliminate(s,p);
  } else if (type==='offer') offer(s,p,input,{automated:automated||p.bot});
  else if (['accept','reject','cancel-offer'].includes(type)) respond(s,p,type,input);
  else throw new GameError('Acción desconocida.');
  if (s.phase!=='finished') settle(s);
  expireOffers(s,actor);s.revision++;
  if(type!=='redeem')p.lastDecision=s.revision;
}

import {BOARD} from '../public/board-data.js';
import {requireThat} from './errors.mjs';
import {deedOf,interest,transferable} from './economy.mjs';
import {playerById,record,transfer} from './records.mjs';

export function canNegotiate(s,a,b) {
  return a && b && a.id !== b.id && !a.bankrupt && !b.bankrupt &&
    s.phase==='end' && (a.id===s.turnId || b.id===s.turnId);
}
function side(input={}) {
  requireThat(input && typeof input === 'object' && !Array.isArray(input),'Paquete de intercambio inválido.');
  const {cash=0,tiles=[],cards=[]}=input;
  requireThat(Number.isSafeInteger(cash) && cash >= 0,'Importe inválido.');
  requireThat(Array.isArray(tiles) && tiles.length <= 28 && tiles.every(id=>Number.isInteger(id)&&BOARD[id]?.price) &&
    new Set(tiles).size === tiles.length,'Propiedades inválidas.');
  requireThat(Array.isArray(cards) && cards.length <= 2 && cards.every(id=>['chance-pass','chest-pass'].includes(id)) &&
    new Set(cards).size === cards.length,'Cartas inválidas.');
  return {cash,tiles:[...tiles],cards:[...cards]};
}
function tradeKey(give,want){
  const onlyCash=!(give.tiles.length||give.cards.length||want.tiles.length||want.cards.length);
  return JSON.stringify([give,want].map(({cash,tiles,cards})=>[
    onlyCash?cash:0,[...tiles].sort((a,b)=>a-b),[...cards].sort(),
  ]));
}
const rejectionKey=(from,to)=>from+'|'+to;

export function canRepeatBotOffer(s,from,{to,give,want}){
  const rejection=s.rejectedTrades.get(rejectionKey(from,to));
  return !rejection||(s.turn>=rejection.until&&!rejection.deals.has(tradeKey(give,want)));
}

function noteBotRejection(s,offer){
  if(!offer.automated)return;
  const key=rejectionKey(offer.from,offer.to);
  const rejection=s.rejectedTrades.get(key)||{deals:new Set()};
  const participantCount=s.players.filter(p=>!p.bankrupt).length;
  rejection.until=s.turn+2*participantCount;
  rejection.deals.add(tradeKey(offer.give,offer.want));
  s.rejectedTrades.set(key,rejection);
}
function canDeliver(s,p,pack) {
  return !p.bankrupt && p.cash >= pack.cash && pack.tiles.every(id => s.deeds[id]?.owner === p.id && transferable(s,BOARD[id])) &&
    pack.cards.every(id => p.cards.includes(id));
}
const fees=(s,pack)=>pack.tiles.reduce((sum,id)=>sum+(s.deeds[id].mortgaged ? interest(BOARD[id]) : 0),0);
function terms(s,{give,want}){
  const types=[];
  if(give.cash||want.cash)types.push('cash');
  if(give.tiles.length||want.tiles.length)types.push('properties');
  if(give.cards.length||want.cards.length)types.push('cards');
  return {give,want,fees:{from:fees(s,want),to:fees(s,give)},tradeKind:types.length===1?types[0]:'mixed'};
}
export function remainsValid(s,o) {
  const a=playerById(s,o.from),b=playerById(s,o.to);
  return canNegotiate(s,a,b) && canDeliver(s,a,o.give) && canDeliver(s,b,o.want) &&
    a.cash-o.give.cash+o.want.cash >= fees(s,o.want) && b.cash-o.want.cash+o.give.cash >= fees(s,o.give);
}
function tradeEvent(s,type,o,actor,conditions) {
  const fromName=playerById(s,o.from).name,toName=playerById(s,o.to).name;
  const message={
    'trade-open':fromName+' propone un trato a '+toName+'.',
    'trade-counter':fromName+' presenta una contraoferta a '+toName+'.',
    'trade-reject':toName+' rechaza la propuesta de '+fromName+'.',
    'trade-cancel':fromName+' retira su propuesta a '+toName+'.',
    'trade-expire':'Caduca el trato entre '+fromName+' y '+toName+'.',
    trade:fromName+' y '+toName+' cierran un intercambio.',
  };
  return {type,text:message[type],actor,fromPlayer:o.from,toPlayer:o.to,fromName,toName,...conditions};
}
function announce(s,type,o,actor,conditions) {
  const {text,...fields}=tradeEvent(s,type,o,actor,conditions);
  return record(s,type,text,fields);
}

export const tvPendingTrades=s=>s.offers.map(offer=>({
  ...tradeEvent(s,offer.openedType,offer,offer.from,terms(s,offer)),
  seq:offer.openedSeq,
}));
export function expireOffers(s,actor,all=false) {
  s.offers=s.offers.filter(o=>{
    if (!all && remainsValid(s,o)) return true;
    announce(s,'trade-expire',o,actor);
    return false;
  });
}
export function offer(s,p,input,{automated=false}={}) {
  const other=playerById(s,input.to);
  requireThat(canNegotiate(s,p,other),'No se puede negociar con ese participante ahora.');
  const replaced=s.offers.find(o=>o.id===input.replace);
  if(input.replace===undefined)requireThat(p.id===s.turnId,'Solo el titular del turno puede abrir un trato.');
  else requireThat(replaced && replaced.from===other.id && replaced.to===p.id,'La oferta ya ha cambiado.');
  const give=side(input.give),want=side(input.want);
  requireThat(give.cash+want.cash || give.tiles.length+want.tiles.length || give.cards.length+want.cards.length,'La propuesta está vacía.');
  const next={id:'of-'+s.nextOffer,from:p.id,to:other.id,give,want,automated};
  requireThat(remainsValid(s,next),'Los bienes o fondos de la propuesta no están disponibles.');
  if(automated)requireThat(canRepeatBotOffer(s,p.id,next),'Este rival ya rechazó esa propuesta.');
  requireThat(!s.offers.some(o=>o.from === p.id && o.to === other.id),'Ya hay una propuesta pendiente para ese jugador.');
  if (replaced) s.offers=s.offers.filter(o=>o!==replaced);
  s.offers.push(next);s.nextOffer++;
  next.openedType=replaced?'trade-counter':'trade-open';
  next.openedSeq=announce(s,next.openedType,next,p.id,terms(s,next)).seq;
}
export function respond(s,p,type,input) {
  const o=s.offers.find(item=>item.id === input.offerId);
  requireThat(o && (type === 'cancel-offer' ? o.from : o.to) === p.id,'Esa propuesta ya no está disponible.');
  const a=playerById(s,o.from),b=playerById(s,o.to);
  requireThat(canNegotiate(s,a,b),'La mesa de tratos se abre al final del turno de un participante en la oferta.');
  if (type === 'accept') {
    requireThat(remainsValid(s,o),'La propuesta ya no puede completarse.');
    const trade=terms(s,o);
    const {from:feeA,to:feeB}=trade.fees;
    transfer(s,a,b,o.give.cash,'Créditos del intercambio',{source:'trade'});
    transfer(s,b,a,o.want.cash,'Créditos del intercambio',{source:'trade'});
    transfer(s,a,null,feeA,'Interés de hipotecas recibidas',{source:'trade'});
    transfer(s,b,null,feeB,'Interés de hipotecas recibidas',{source:'trade'});
    for (const [from,to,pack] of [[a,b,o.give],[b,a,o.want]]) {
      for (const id of pack.tiles) {
        const deed=deedOf(s,BOARD[id]);
        deed.owner=to.id;deed.interestPaidAt=deed.mortgaged?s.revision+1:0;
      }
      for (const id of pack.cards) {from.cards.splice(from.cards.indexOf(id),1);to.cards.push(id);}
    }
    announce(s,'trade',o,p.id,trade);
  } else {
    if(type==='reject')noteBotRejection(s,o);
    announce(s,type==='reject'?'trade-reject':'trade-cancel',o,p.id);
  }
  s.offers=s.offers.filter(item=>item!==o);
}

import {BOARD} from './board-data.js';
import {money,playerById} from './mobile-format.js';
import {actionArtwork,actionTitles} from './action-artwork.js';
import {titleCard} from './title-cards.js';
import {exchange} from './chronicle.js';
import {auctionWinnerCard} from './auction-presentation.js';

const propertyActions=new Set(['build','sell','mortgage','redeem']);

export function activityText(event,game){
  if(event.type==='transfer')return `${event.text} ${event.reason}`;
  const actor=playerById(game,event.actor);
  if(actor&&event.type==='bid')return `${actor.name} ofrece ${money(event.amount)} por ${BOARD[event.tile].name}.`;
  if(actor&&event.type==='buy')return `${actor.name} ${event.auction?'gana la subasta de':'adquiere'} ${BOARD[event.tile].name} por ${money(event.amount)}.`;
  if(actor&&propertyActions.has(event.type))return `${actor.name} · ${event.text}`;
  return event.text;
}

export function noticeTitle(event){
  if(event.type==='transfer')return event.payer?'Pago a la banca':'Cobro de la banca';
  if(event.auction)return 'Subasta adjudicada';
  if(event.type==='auto-liquidate'&&(event.debtLiquidation?.purpose??'debt')==='debt')return 'Liquidación automática de deuda';
  return actionTitles[event.type];
}

export function renderActionNotice(event,game,dialogTitle){
  const article=document.createElement('article');
  article.className='iu-action-card';
  const img=document.createElement('img');
  img.alt='';
  img.src=actionArtwork(event.type==='transfer'?(event.payer?'payment':'cash'):event.auction?'auction':event.type,event.tile);
  const heading=document.createElement('h4');
  const copy=document.createElement('div');
  const text=document.createElement('p');
  heading.textContent=event.type==='card'?event.cardName:noticeTitle(event);
  heading.hidden=heading.textContent===dialogTitle;
  text.textContent=activityText(event,game);
  if(event.type==='transfer'){
    text.textContent=event.text;
    const reason=document.createElement('strong');
    reason.textContent=event.reason;
    copy.append(heading,text,reason);
  }else if(event.type==='card'){
    const deck=document.createElement('small');
    deck.textContent=event.deck==='chest'?'Caja del Barrio':'Noticias de la Ciudad';
    const actor=document.createElement('strong');
    actor.textContent=playerById(game,event.actor)?.name;
    text.textContent=event.instruction;
    copy.append(deck,heading,text,actor);
  }else if(event.auction){
    const property=document.createElement('div');
    property.innerHTML=titleCard(game,BOARD[event.tile],{compact:false});
    copy.append(heading);
    copy.insertAdjacentHTML('beforeend',auctionWinnerCard(game,event));
    article.append(property,copy);
    return article;
  }else{
    copy.append(heading,text);
    if(propertyActions.has(event.type)&&Number.isFinite(event.amount)){
      const amount=document.createElement('strong');
      amount.textContent=money(Math.abs(event.amount));
      copy.append(amount);
    }
  }
  article.append(img,copy);
  if(event.give&&event.want)article.append(exchange(event,game,{cards:true}));
  return article;
}

import {randomInt} from 'node:crypto';

export const COLORS=Object.freeze(['red','yellow','green','blue']);
export function createDeck(){
  const deck=[];
  const add=(color,value)=>deck.push({id:`c${deck.length}`,color,value,face:`${color}-${value}`});
  for(const color of COLORS){
    add(color,'0');
    for(const value of ['1','2','3','4','5','6','7','8','9','skip','reverse','draw2']){add(color,value);add(color,value);}
  }
  for(let i=0;i<4;i++){add('wild','wild');add('wild','draw4');}
  return deck;
}
export function shuffle(cards,integer=randomInt){
  for(let i=cards.length-1;i>0;i--){const j=integer(i+1);[cards[i],cards[j]]=[cards[j],cards[i]];}
  return cards;
}
export const cardPoints=card=>card.color==='wild'?50:['skip','reverse','draw2'].includes(card.value)?20:Number(card.value);
export const penalty=card=>card.value==='draw2'?2:card.value==='draw4'?4:0;

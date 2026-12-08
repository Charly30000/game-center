import {BOARD} from './board-data.js';
import {titleCard} from './title-cards.js';

function el(tag,text){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  return node;
}
function terms(bundle,{includeTitles=true}={}){
  const parts=[];
  if(bundle.cash)parts.push(bundle.cash.toLocaleString('es-ES')+' ¤');
  if(includeTitles)for(const tile of bundle.tiles)parts.push(BOARD[tile].name);
  for(const card of bundle.cards)parts.push(card==='chance-pass'?'Salvoconducto de Noticias':'Salvoconducto del Barrio');
  return parts.join(' · ')||(bundle.tiles.length?'':'Sin contraprestación');
}
export function exchange(event,game,{cards=false}={}){
  const box=el('div');box.className='iu-tv-exchange';
  for(const [name,side,fee] of [[event.fromName,event.give,event.fees?.from],[event.toName,event.want,event.fees?.to]]){
    const line=el('div');
    const summary=terms(side,{includeTitles:!cards});
    line.append(el('b',name+' entrega'));
    if(summary)line.append(el('span',summary));
    if(cards&&side.tiles.length){
      const titles=el('div');titles.className='iu-trade-assets';
      titles.innerHTML=side.tiles.map(id=>titleCard(game,BOARD[id],{compact:true})).join('');
      line.append(titles);
    }
    box.append(line);
    if(fee)line.append(el('small','Paga '+fee.toLocaleString('es-ES')+' ¤ de intereses a la banca'));
  }
  return box;
}
export function mountChronicle(aside){
  const history=el('section'),list=el('ol');
  history.className='iu-chronicle';history.append(el('h3','Actividad de la mesa'),list);
  aside.insertBefore(history,aside.querySelector('.iu-tv-dice'));
  let signature='';
  return {
    update(game){
      const records=game.events.filter(e=>e.type!=='move'||!game.events.some(x=>x.seq===e.seq+1&&x.tile===e.tile));
      const recent=records.slice(-10).reverse();
      const nextSignature=recent.map(event=>event.seq).join(',');
      if(nextSignature===signature)return;
      signature=nextSignature;
      list.replaceChildren(...recent.map(event=>{
        const row=el('li',event.text);
        if(event.type.startsWith('trade'))row.className='iu-deal-line';
        if(event.give&&event.want)row.append(exchange(event,game));
        return row;
      }));
    },
    dispose(){history.remove();},
  };
}

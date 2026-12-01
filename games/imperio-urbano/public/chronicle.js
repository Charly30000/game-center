import {BOARD} from './board-data.js';
import {actionArtwork} from './tv-presentation.js';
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
const dealTitles={ 'trade-open':'Propuesta de trato','trade-counter':'Contraoferta','trade-reject':'Trato rechazado','trade-cancel':'Propuesta retirada','trade-expire':'Propuesta caducada',trade:'Trato cerrado' };
const dealKinds={cash:'Créditos',properties:'Propiedades',cards:'Salvoconductos',mixed:'Intercambio mixto'};
function exchange(event,game,{cards=false}={}){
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
export function mountChronicle(aside,stage){
  const history=el('section'),list=el('ol'),card=el('article');
  history.className='iu-chronicle';history.append(el('h3','Actividad de la mesa'),list);
  aside.insertBefore(history,aside.querySelector('.iu-tv-dice'));
  card.className='iu-deal-announcement';card.hidden=true;card.setAttribute('role','status');stage.append(card);
  let lastSeq=-1,timer;
  function hide(){clearTimeout(timer);card.hidden=true;}
  return {
    update(game,effects){
      const seq=game.events.at(-1)?.seq;
      if(seq==null||seq===lastSeq)return;
      const fresh=game.events.filter(e=>e.seq>lastSeq);
      const records=game.events.filter(e=>e.type!=='move'||!game.events.some(x=>x.seq===e.seq+1&&x.tile===e.tile));
      list.replaceChildren(...records.slice(-10).reverse().map(event=>{
        const row=el('li',event.text);
        if(dealTitles[event.type])row.className='iu-deal-line';
        if(event.type==='trade'&&event.give)row.append(exchange(event,game));
        return row;
      }));
      const news=lastSeq===-1?game.pendingTrades?.at(-1):fresh.findLast(e=>dealTitles[e.type]);
      if(news){
        const pending=news.type==='trade-open'||news.type==='trade-counter';
        hide();
        const header=el('div');header.className='iu-deal-header';
        const art=el('img');art.src=actionArtwork(news.type);art.alt='';
        const title=el('div');title.append(el('small',dealKinds[news.tradeKind]||'Mesa de negociación'),el('h3',dealTitles[news.type]));
        header.append(art,title);
        card.replaceChildren(header,el('p',news.text));
        if(news.give&&news.want)card.append(exchange(news,game,{cards:true}));
        card.hidden=false;
        if(effects&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
          card.animate([{opacity:0,transform:'translateY(15px) scale(.96)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'});
        }
        if(!pending)timer=setTimeout(hide,news.type==='trade'?6500:3300);
      }
      lastSeq=seq;
    },
    dispose(){hide();card.remove();history.remove();},
  };
}

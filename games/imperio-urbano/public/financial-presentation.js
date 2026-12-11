import {BOARD} from './board-data.js';
import {TOKEN_COLORS} from './tokens.js';
import {frameOfMotion,isMortgageMotion,TRANSFER_SETTLED} from './motion-timeline.js';
import {serverNow} from './server-clock.js';
import {titleCard} from './title-cards.js';
import {noticeTitle,renderActionNotice} from './action-notices.js';
import {debtSummary} from './debt-summary.js';

const money=new Intl.NumberFormat('es-ES');
const clamp=value=>Math.min(1,Math.max(0,value));
const DELTA_MS=1100;
const pricedActions=new Set(['buy','build','sell','mortgage','redeem']);

function coversBankTransfer(action,transfer){
  if(action.tile!==transfer.tile)return false;
  if(pricedActions.has(transfer.source))return action.type===transfer.source;
  return transfer.source==='card'&&action.type==='card'&&action.cardEffect==='cash'&&action.actor===transfer.actor;
}

function node(tag,className,text){
  const element=document.createElement(tag);
  if(className)element.className=className;
  if(text!==undefined)element.textContent=text;
  return element;
}

function playerPortrait(person,role){
  const holder=node('div','iu-transfer-player');
  holder.style.setProperty('--token-color',TOKEN_COLORS[person.token]);
  const img=node('img');
  img.src='./assets/city/tokens/'+person.token+'.webp';img.alt='';
  holder.append(img,node('strong',null,person.name),node('small',null,role));
  return holder;
}

function transferRow(transfer,players){
  const row=node('article','iu-transfer-row');
  const origin=playerPortrait(players.get(transfer.payer),transfer.liquidation?'Entrega':'Paga');
  const destination=playerPortrait(players.get(transfer.recipient),'Recibe');
  const middle=node('div','iu-transfer-middle');
  if(transfer.amount){
    const route=node('div','iu-transfer-route');
    route.setAttribute('aria-hidden','true');
    route.append(node('span','iu-transfer-coin','¤'));
    middle.append(node('b',null,money.format(transfer.amount)+' ¤'),route);
  }else middle.append(node('span','iu-transfer-arrow','→'));
  row.append(origin,middle,destination);
  if(transfer.reason)row.append(node('p','iu-transfer-reason',transfer.reason));
  return row;
}

function liquidationDetails(game,{liquidation,developments}){
  const {cash,proceeds,tiles,cards}=liquidation;
  const details=node('div','iu-liquidation-details');
  const amounts=node('dl');
  if(cash)amounts.append(node('dt',null,'Efectivo del deudor'),node('dd',null,money.format(cash)+' ¤'));
  if(proceeds){
    const houses=developments.reduce((total,change)=>total+(change.from===5?0:change.from),0);
    const hotels=developments.filter(change=>change.from===5).length;
    const buildings=[houses&&`${houses} ${houses===1?'casa':'casas'}`,hotels&&`${hotels} ${hotels===1?'hotel':'hoteles'}`].filter(Boolean).join(' y ');
    amounts.append(node('dt',null,'La banca abona por '+buildings),node('dd',null,money.format(proceeds)+' ¤'));
  }
  if(amounts.childElementCount)details.append(amounts);
  if(cards.length){
    const list=node('ul','iu-liquidation-cards');
    list.append(...cards.map(name=>node('li',null,name)));
    details.append(node('h4',null,'Cartas para salir de la Casa de Guardia'),list);
  }
  if(tiles.length){
    const titles=node('div','iu-deed-grid iu-liquidation-titles');
    titles.innerHTML=tiles.map(id=>titleCard(game,BOARD[id])).join('');
    details.append(node('h4',null,'Títulos transferidos'),titles);
  }
  if(!details.childElementCount)details.append(node('p',null,'No hay bienes para entregar.'));
  return details;
}

export function mountFinancialPresentation({stage,rows,compact=false,sceneVisible=()=>false,openDialog=dialog=>dialog.showModal()}){
  const panel=node('dialog','iu-transfer-dialog');
  const title=node('h3');
  title.id='iu-announcement-heading';
  const close=node('button','iu-transfer-close','Cerrar');
  close.type='button';
  const header=node('header');
  header.append(title,close);
  const payments=node('div','iu-transfer-list');
  payments.tabIndex=0;
  panel.append(header,payments);
  panel.setAttribute('aria-labelledby',title.id);
  panel.classList.toggle('is-compact',compact);
  stage.append(panel);

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const events=new Map(),badges=new Map();
  let game,players=new Map(),modalRows=new Map(),modalKey='',modalMode,skippedCrossing,canSkip=false,timer=0,frame=0,disposed=false;

  function presentation(now){
    const motion=frameOfMotion(game.motion,now);
    const clip=motion?.clip;
    if(!motion?.waiting&&clip?.announcements?.length){
      const announced=new Set(clip.announcements);
      const actions=game.events.filter(event=>announced.has(event.seq)&&event.type!=='transfer');
      const debt=actions.find(event=>event.debtLiquidation);
      const publicActions=actions.filter(event=>!event.liquidation&&!event.debtLiquidation);
      const transfers=(game.motion.transfers??[]).filter(event=>announced.has(event.seq)&&!['bankrupt','auto-liquidate'].includes(event.source));
      const direct=transfers.filter(event=>event.payer&&event.recipient);
      const bank=transfers.filter(event=>(!event.payer||!event.recipient)
        &&!publicActions.some(action=>coversBankTransfer(action,event)));
      const estate=clip.liquidation&&{...clip,payer:clip.actor,recipient:clip.liquidation.creditor,amount:clip.liquidation.cash+clip.liquidation.proceeds};
      const notices=[...publicActions,...bank];
      const featured=notices.find(event=>event.type==='card'||event.type==='trade'||event.auction);
      const work=sceneVisible()&&(isMortgageMotion(clip)||['build','sell'].includes(clip.type)&&clip.developments?.length);
      const label=estate?'Liquidación por bancarrota':debt?noticeTitle(debt):featured?noticeTitle(featured):notices.length===1&&!direct.length?noticeTitle(notices[0]):notices.length?'Acciones de la jugada':'Pago entre jugadores';
      return {key:`${clip.at}:${clip.seq}:${Boolean(work)}`,label,notices,direct:estate?[estate,...direct]:direct,estate,debt,mode:work?'work':'modal'};
    }
    const crossing=game.motion?.transfers.find(event=>event.source==='start'&&event.seq!==skippedCrossing&&now>=event.at&&now<event.at+event.duration);
    if(crossing)return {key:`start:${crossing.seq}`,label:noticeTitle(crossing),notices:[crossing],direct:[],crossing,mode:'crossing'};
    const pending=game.pendingTrades;
    if(!motion&&pending?.length)return {
      key:JSON.stringify(pending),
      label:pending.length===1?noticeTitle(pending[0]):'Tratos pendientes',
      notices:pending,direct:[],mode:'pending',
    };
    return null;
  }

  function dismiss(){
    if(!panel.open)return false;
    if(canSkip){skippedCrossing=canSkip.seq;paint();}
    return true;
  }
  close.addEventListener('click',dismiss);
  panel.addEventListener('cancel',event=>{event.preventDefault();dismiss();});

  function paintModal(view,now){
    if(!view){
      if(panel.open)panel.close();
      panel.removeAttribute('aria-modal');
      modalKey='';modalMode=null;canSkip=false;
      return;
    }
    if(view.key!==modalKey){
      const {mode}=view;
      if(panel.open&&mode!==modalMode)panel.close();
      modalMode=mode;
      modalKey=view.key;canSkip=view.crossing;
      title.textContent=view.label;
      panel.classList.toggle('is-liquidation',Boolean(view.estate||view.debt));
      panel.classList.toggle('is-crossing',Boolean(canSkip));
      panel.classList.toggle('is-works',mode==='work');
      panel.classList.toggle('is-pending',mode==='pending');
      if(mode!=='modal')panel.removeAttribute('aria-modal');
      else panel.setAttribute('aria-modal','true');
      close.hidden=!canSkip;
      modalRows=new Map(view.direct.map(event=>[event.seq,transferRow(event,players)]));
      const cards=view.notices.map(event=>renderActionNotice(event,game,view.label));
      if(view.estate)payments.replaceChildren(...modalRows.values(),liquidationDetails(game,view.estate),...cards);
      else if(view.debt){
        const details=node('div');
        details.innerHTML=debtSummary(game,view.debt.debtLiquidation);
        payments.replaceChildren(playerPortrait(players.get(view.debt.actor),'Reúne fondos'),details.firstElementChild);
      }
      else payments.replaceChildren(...cards,...modalRows.values());
      payments.scrollTop=0;
      if(!panel.open){
        if(mode!=='modal'){delete panel.dataset.hostDialog;panel.show();}
        else openDialog(panel);
      }
    }
    for(const event of view.direct){
      const row=modalRows.get(event.seq);
      const release=event.at+(event.settlesAt-event.at)*(.18/TRANSFER_SETTLED);
      const coin=row.querySelector('.iu-transfer-coin');
      if(coin){
        const travel=clamp((now-release)/Math.max(1,event.settlesAt-release));
        coin.style.left=(travel*100)+'%';
        coin.style.transform=`translate(-50%,${-17*Math.sin(travel*Math.PI)}px) rotateY(${travel*720}deg)`;
      }
      row.dataset.transferPhase=now>=event.settlesAt?'recibido':now>=release?'viaje':'salida';
    }
  }

  function paintBalances(now){
    const deltas=new Map();
    for(const {payer,recipient,amount,settlesAt} of events.values()){
      if(now<settlesAt||now>=settlesAt+DELTA_MS)continue;
      if(payer)deltas.set(payer,(deltas.get(payer)??0)-amount);
      if(recipient)deltas.set(recipient,(deltas.get(recipient)??0)+amount);
    }
    const anchors=new Map([...rows.querySelectorAll('[data-balance-id]')].map(anchor=>[anchor.dataset.balanceId,anchor]));
    for(const [id,badge] of badges){
      if(deltas.get(id)&&badge.parentNode===anchors.get(id))continue;
      badge.remove();badges.delete(id);
    }
    for(const [id,delta] of deltas){
      const anchor=anchors.get(id);
      if(!anchor||!delta)continue;
      const sign=delta>0?'+':'−';
      const text=sign+money.format(Math.abs(delta))+' ¤';
      let badge=badges.get(id);
      if(!badge){
        badge=node('span','iu-cash-delta',text);
        badges.set(id,badge);
        anchor.append(badge);
      }else if(badge.textContent!==text)badge.textContent=text;
      badge.dataset.direction=delta>0?'in':'out';
    }
  }

  function paint(){
    if(disposed)return;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    const now=serverNow();
    const next=[];
    const motion=frameOfMotion(game.motion,now);
    if(motion){
      const {at,duration}=motion.clip;
      next.push(motion.waiting?at:at+duration);
    }
    for(const [id,event] of events){
      const expiration=Math.max(event.at+event.duration,event.settlesAt+DELTA_MS);
      if(now>=expiration){events.delete(id);continue;}
      next.push(...[event.at,event.settlesAt,event.at+event.duration,expiration].filter(mark=>mark>now));
    }
    const view=presentation(now);
    paintModal(view,now);
    paintBalances(now);
    if(next.length)timer=setTimeout(paint,Math.max(1,Math.min(...next)-now+2));
    if(!reduced.matches&&view?.direct.some(event=>event.amount&&now<event.settlesAt))frame=requestAnimationFrame(paint);
  }

  return {
    update(next){
      game=next;
      players=new Map(game.players.map(person=>[person.id,person]));
      for(const event of game.motion?.transfers??[])events.set(event.seq,event);
      paint();
    },
    dismiss,
    dispose(){
      disposed=true;clearTimeout(timer);cancelAnimationFrame(frame);
      if(panel.open)panel.close();
      panel.remove();
      for(const badge of badges.values())badge.remove();
    },
  };
}

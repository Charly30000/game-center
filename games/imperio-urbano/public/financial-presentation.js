import {TOKEN_COLORS} from './board-data.js';
import {serverNow} from './server-clock.js';

const money=new Intl.NumberFormat('es-ES');
const clamp=value=>Math.min(1,Math.max(0,value));
const DELTA_MS=1100;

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
  const origin=playerPortrait(players.get(transfer.payer),'Paga');
  const destination=playerPortrait(players.get(transfer.recipient),'Recibe');
  const middle=node('div','iu-transfer-middle');
  const route=node('div','iu-transfer-route');
  route.setAttribute('aria-hidden','true');
  const coin=node('span','iu-transfer-coin','¤');
  route.append(coin);
  middle.append(node('b',null,money.format(transfer.amount)+' ¤'),route);
  row.append(origin,middle,destination,node('p','iu-transfer-reason',transfer.reason));
  return row;
}

export function mountFinancialPresentation({stage,rows,compact=false,playerId=()=>null}){
  const panel=node('section','iu-transfer-dialog');
  const title=node('h3',null,'Pago entre jugadores');
  const close=node('button','iu-transfer-close','Cerrar');
  close.type='button';
  const header=node('header');
  header.append(title);
  if(compact)header.append(close);
  const payments=node('div','iu-transfer-list');
  panel.append(header,payments);
  panel.hidden=true;
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-label','Pago entre jugadores');
  panel.classList.toggle('is-compact',compact);
  stage.append(panel);

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const events=new Map(),dismissed=new Set(),badges=new Map();
  let players=new Map(),modalRows=new Map(),modalKey='',timer=0,frame=0,disposed=false;

  function activePayments(now){
    const viewer=playerId();
    return [...events.values()].filter(event=>event.payer&&event.recipient
      && players.has(event.payer)&&players.has(event.recipient)
      && (!compact||event.payer===viewer||event.recipient===viewer)
      && !dismissed.has(event.seq)&&now>=event.at&&now<event.at+event.duration);
  }

  function dismiss(){
    if(panel.hidden)return false;
    for(const id of modalRows.keys())dismissed.add(id);
    panel.hidden=true;
    return true;
  }
  close.addEventListener('click',dismiss);
  if(compact)panel.addEventListener('click',event=>{if(event.target!==close)dismiss();});

  function paintModal(paymentsInView,now){
    const signature=paymentsInView.map(event=>event.seq).join(',');
    if(signature!==modalKey){
      modalKey=signature;
      modalRows=new Map(paymentsInView.map(event=>[event.seq,transferRow(event,players)]));
      payments.replaceChildren(...modalRows.values());
    }
    panel.hidden=!paymentsInView.length;
    for(const event of paymentsInView){
      const row=modalRows.get(event.seq);
      const release=event.at+event.duration*.18;
      const travel=clamp((now-release)/Math.max(1,event.settlesAt-release));
      const coin=row.querySelector('.iu-transfer-coin');
      coin.style.left=(travel*100)+'%';
      coin.style.transform=`translate(-50%,${-17*Math.sin(travel*Math.PI)}px) rotateY(${travel*720}deg)`;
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
    for(const [id,event] of events){
      const expiration=Math.max(event.at+event.duration,event.settlesAt+DELTA_MS);
      if(now>=expiration){events.delete(id);dismissed.delete(id);continue;}
      next.push(...[event.at,event.settlesAt,event.at+event.duration,expiration].filter(mark=>mark>now));
    }
    const visible=activePayments(now);
    paintModal(visible,now);
    paintBalances(now);
    if(next.length)timer=setTimeout(paint,Math.max(1,Math.min(...next)-now+2));
    if(!reduced.matches&&visible.some(event=>now<event.settlesAt))frame=requestAnimationFrame(paint);
  }

  return {
    update(game){
      players=new Map(game.players.map(person=>[person.id,person]));
      for(const event of game.motion?.transfers??[])events.set(event.seq,event);
      paint();
    },
    dismiss,
    dispose(){
      disposed=true;clearTimeout(timer);cancelAnimationFrame(frame);
      panel.remove();
      for(const badge of badges.values())badge.remove();
    },
  };
}

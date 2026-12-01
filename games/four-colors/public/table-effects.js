import {centerOf} from './table-layout.js';

// Todas las trayectorias son decorativas y se ejecutan tras la aceptación del servidor.
export function createTableEffects({host,asset}){
  const flash=document.createElement('div'),turn=document.createElement('div');
  flash.className='fc-spotlight';flash.hidden=true;flash.setAttribute('role','status');flash.setAttribute('aria-live','polite');
  turn.className='fc-turn-notice';turn.hidden=true;turn.setAttribute('role','status');host.append(flash,turn);
  const flights=new Set(),timers=new Set();let flashTimer,turnTimer,disposed=false,flightVersion=0;
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function later(callback,delay){const timer=setTimeout(()=>{timers.delete(timer);if(!disposed)callback();},delay);timers.add(timer);return timer;}
  function clearTimer(timer){clearTimeout(timer);timers.delete(timer);}
  function lastCardImage(lastCard){
    const picture=document.createElement('span');picture.className='fc-last-card-image';picture.setAttribute('aria-hidden','true');
    const card=document.createElement('img');card.src=asset('back');card.alt='';card.className='fc-last-card-back';
    const avatar=document.createElement('img');avatar.src=lastCard.avatar;avatar.alt='';avatar.className='fc-last-card-avatar';
    picture.append(card,avatar);return picture;
  }
  function message({kind,title,value,detail,color,colors,lastCard}){
    clearTimer(flashTimer);flash.replaceChildren();flash.hidden=false;flash.dataset.kind=kind;flash.dataset.color=color||'';
    const heading=document.createElement('span');heading.className='fc-spotlight-title';heading.textContent=title;flash.append(heading);
    const illustration=document.createElement('div');illustration.className=`fc-spotlight-symbol ${color?`color-${color}`:''}`;
    if(kind==='last-card')illustration.append(lastCardImage(lastCard));
    else if(kind==='color')illustration.innerHTML='<span aria-hidden="true">◆</span>';
    else if(kind==='draw'){
      for(let i=0;i<3;i++){const img=document.createElement('img');img.src=asset('back');img.alt='';img.style.setProperty('--fan',i-1);illustration.append(img);}
      const count=document.createElement('b');count.textContent=value;illustration.append(count);
    }else illustration.textContent=value;
    flash.append(illustration);
    const description=document.createElement('strong');description.textContent=detail;flash.append(description);
    if(color&&kind!=='color'){const chip=document.createElement('span');chip.className=`fc-selected-color color-${color}`;chip.textContent=`Color: ${colors[color]}`;flash.append(chip);}
    if(lastCard&&kind!=='last-card'){
      const notice=document.createElement('div');notice.className='fc-last-card-notice';notice.append(lastCardImage(lastCard));
      const text=document.createElement('span');text.textContent=`¡Última carta! · ${lastCard.name}`;notice.append(text);flash.append(notice);
    }
    flashTimer=later(()=>flash.hidden=true,1800);
  }
  function showTurn(active){
    clearTimer(turnTimer);turn.hidden=!active;if(!active)return;
    turn.innerHTML='<span class="ui-icon" data-icon="sparkle" aria-hidden="true"></span><strong>¡Es tu turno!</strong><small>Juega tu carta o toca el mazo para robar</small>';
    turnTimer=later(()=>turn.hidden=true,1800);
  }
  function fly(face,from,to,{delay=0,onDone,rotation=0}={}){
    if(disposed||document.hidden||reduced()||!from||!to){onDone?.();return;}
    const start=centerOf(from),end=centerOf(to),width=Math.max(32,Math.min(76,from.width)),height=width*1.5;
    const img=document.createElement('img');img.src=asset(face);img.alt='';img.className='fc-card-flight';img.setAttribute('aria-hidden','true');img.style.width=`${width}px`;img.style.height=`${height}px`;document.body.append(img);
    const scale=Math.max(.55,Math.min(2.8,to.width/width));
    const transform=(x,y,angle,size)=>`translate(${x-width/2}px,${y-height/2}px) rotate(${angle}deg) scale(${size})`;
    const animation=img.animate([{transform:transform(start.x,start.y,-12,.8),opacity:.8},{transform:transform((start.x+end.x)/2,(start.y+end.y)/2-40,12,1.1),opacity:1,offset:.5},{transform:transform(end.x,end.y,rotation,scale),opacity:1}],{duration:540,delay,easing:'cubic-bezier(.2,.7,.3,1)',fill:'both'});
    const entry={img,animation,onDone};flights.add(entry);
    const finish=()=>{if(!flights.delete(entry))return;img.remove();onDone?.();};animation.finished.then(finish,finish);
  }
  function play(card,from,to){
    const discard=host.querySelector('.fc-discard'),version=++flightVersion;discard.dataset.flying='true';
    fly(card.face,from,to,{rotation:(Number(card.id.slice(1))*13%23)-11,onDone(){if(version===flightVersion)delete discard.dataset.flying;}});
  }
  function draw(count,from,to){for(let i=0;i<Math.min(count,6);i++)fly('back',from,to,{delay:i*65,rotation:7-i*3});}
  function clear(){
    clearTimer(flashTimer);clearTimer(turnTimer);flash.hidden=true;turn.hidden=true;
    for(const entry of [...flights]){entry.animation.cancel();entry.img.remove();entry.onDone?.();flights.delete(entry);}
  }
  const visibility=()=>{if(document.hidden)clear();};document.addEventListener('visibilitychange',visibility);
  return {message,showTurn,play,draw,clear,dispose(){disposed=true;clear();for(const timer of timers)clearTimeout(timer);timers.clear();document.removeEventListener('visibilitychange',visibility);flash.remove();turn.remove();}};
}

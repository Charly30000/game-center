import {DICE_SETTLED,frameOfMotion} from './motion-timeline.js';
import {serverNow} from './server-clock.js';

const face='<span class="iu-die" aria-hidden="true">'+'<i></i>'.repeat(9)+'</span>';
export const diceFaces=face+face;

export function writeDice(container,values){
  if(!container.firstElementChild)container.innerHTML=diceFaces;
  for(const [index,die] of [...container.children].entries())die.dataset.value=values[index]??'';
}

export function mountMotionOverlay(host,{drawDice=()=>true,onPhaseChange=()=>{},dismissible=false}={}){
  const element=document.createElement('section');
  element.className='iu-motion-overlay';
  element.hidden=true;
  element.innerHTML=`<div class="iu-rolling-dice" hidden><strong></strong><div>${diceFaces}</div><output aria-live="polite"></output></div><div class="iu-city-card" role="dialog" aria-modal="false" aria-label="Carta de la ciudad" hidden><div><small></small><h3></h3><p></p><strong></strong></div></div>`;
  host.append(element);
  const dice=element.querySelector('.iu-rolling-dice'),card=element.querySelector('.iu-city-card');
  const facesNodes=dice.querySelectorAll('span'),output=dice.querySelector('output');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let game,raf,timer,last,cardSeq,dismissedSeq,displayedSeq,disposed=false;
  function dismiss(){
    if(!dismissible||element.hidden)return false;
    dismissedSeq=displayedSeq;paint();return true;
  }
  if(dismissible){element.classList.add('iu-tap-to-dismiss');element.onclick=dismiss;}
  function paint(){
    if(disposed)return;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    const motion=frameOfMotion(game?.motion,serverNow());
    const clip=motion?.waiting?null:motion?.clip;
    const resultReady=clip?.dice&&motion.progress>=DICE_SETTLED;
    const now=serverNow();
    const settled=game?.motion?.transfers?.filter(event=>event.settlesAt<=now).length??0;
    const key=[clip?.seq??(motion?'waiting':null),resultReady,settled].join('/');
    const changed=last!==key;
    displayedSeq=clip?.seq;
    const isDice=clip?.dice&&drawDice()&&displayedSeq!==dismissedSeq;
    const isCard=clip?.type==='card'&&displayedSeq!==dismissedSeq;
    element.hidden=!isDice&&!isCard;
    dice.hidden=!isDice;card.hidden=!isCard;
    if(isDice){
      facesNodes.forEach((face,index)=>{
        const spin=motion.progress*14+index*3;
        const value=resultReady?clip.dice[index]:1+Math.floor(spin)%6;
        face.dataset.value=reduced.matches&&!resultReady?'':String(value);
        face.style.transform=resultReady||reduced.matches?'none':`translateY(${-Math.abs(Math.sin(spin))*18}px) rotate(${Math.sin(spin+index)*25}deg)`;
      });
      const label=resultReady?clip.dice.join(' + ')+' = '+(clip.dice[0]+clip.dice[1]):'';
      if(output.textContent!==label)output.textContent=label;
      if(changed||dice.dataset.rollSeq!==String(clip.seq)){
        dice.dataset.rollSeq=clip.seq;
        dice.querySelector('strong').textContent=game.players.find(p=>p.id===clip.actor)?.name??'';
      }
    }
    if(isCard&&cardSeq!==clip.seq){
      cardSeq=clip.seq;
      card.querySelector('small').textContent=clip.deck==='chest'?'Caja del Barrio':'Noticias de la Ciudad';
      card.querySelector('h3').textContent=clip.cardName;
      card.querySelector('p').textContent=clip.instruction;
      card.querySelector('strong').textContent=game.players.find(p=>p.id===clip.actor)?.name??'';
    }
    if(changed){
      last=key;
      onPhaseChange(motion);
    }
    if(motion){
      const boundary=motion.waiting?motion.clip.at:
        clip.dice&&!resultReady?clip.at+clip.duration*DICE_SETTLED:clip.at+clip.duration;
      const next=Math.min(boundary,...(game.motion.transfers??[]).map(event=>event.settlesAt).filter(at=>at>now));
      timer=setTimeout(paint,Math.max(1,next-serverNow()+2));
      if(isDice&&!resultReady&&!reduced.matches)raf=requestAnimationFrame(paint);
    }
  }
  return {
    update(next){game=next;paint();},
    dismiss,
    dispose(){disposed=true;cancelAnimationFrame(raf);clearTimeout(timer);element.remove();},
  };
}

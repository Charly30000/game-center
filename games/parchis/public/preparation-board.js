import {boardLayout,colors} from './board-layout.js';
import {seatNames} from './board-assets.js';
import {boardSurface} from './board-surface.js';
import {config} from './game-config.js';
import {escape} from './views.js';
import {playerNameLabel,homeNameOptions} from './board-labels.js';
import {homeAvatarSize,createAvatarClip} from './board-avatars.js';

export function createPreparationBoard(svg,{action}={}){
  const avatarClip=createAvatarClip();
  let fingerprint;
  function choose(event){
    const target=event.target.closest('[data-choose-seat]');
    if(!action||!target||target.getAttribute('aria-disabled')==='true')return;
    action('choose-seat',{seat:target.dataset.chooseSeat==='center'?null:Number(target.dataset.chooseSeat)});
  }
  const keydown=event=>{if(['Enter',' '].includes(event.key)&&event.target.closest('[data-choose-seat]')){event.preventDefault();choose(event);}};
  svg.addEventListener('click',choose);svg.addEventListener('keydown',keydown);
  function avatar(p,x,y,size){return p.ready?`<image clip-path="url(#${avatarClip.id})" x="${x-size/2}" y="${y-size/2}" width="${size}" height="${size}" href="${escape(config.avatars[p.avatar]||config.avatars[0])}"/>`:`<circle cx="${x}" cy="${y}" r="${size/2}" fill="#fff8dd"/><text x="${x}" y="${y+10}" text-anchor="middle" class="seat-name">…</text>`;}
  function attributes(key,mine,disabled,label){return action?`data-choose-seat="${key}" role="button" tabindex="${disabled?-1:0}" aria-disabled="${disabled}" aria-pressed="${mine}" aria-label="${escape(label)}"`:'';}
  return {update(state){
    const next=JSON.stringify([state.settings.board,state.settings.theme,state.settings.counterclockwise,state.me?.id,state.players.map(({id,name,avatar,ready,seat})=>({id,name,avatar,ready,seat}))]);
    if(next===fingerprint)return;fingerprint=next;
    const layout=boardLayout(state.settings),focus=svg.querySelector(':focus')?.dataset.chooseSeat,center=state.players.filter(p=>p.seat===null),mine=state.me?.seat===null;
    const houses=layout.homes.map(h=>{
      const p=state.players.find(p=>p.seat===h.seat),own=Boolean(p&&state.me&&p.id===state.me.id),disabled=Boolean(p&&!own),size=homeAvatarSize(h);
      return `<g ${attributes(h.seat,own,disabled,`${seatNames[h.seat]}: ${p?p.name||'Reservado':'libre'}`)}><circle cx="${h.x}" cy="${h.y}" r="${h.radius+7}" class="seat-hit ${own?'chosen-seat':''}" stroke="${colors[h.seat]}"/>${p?avatar(p,h.x,h.y,size)+playerNameLabel(p.name||'Reservado',homeNameOptions(h,state.settings.board,own)):`<text x="${h.x}" y="${h.y+h.radius+20}" text-anchor="middle" class="seat-name">Libre</text>`}</g>`;
    }).join('');
    const waiting=center.map((p,i)=>{const col=i%3,row=Math.floor(i/3),x=400+col*100,y=460+row*124;return `<g data-center-player="${escape(p.id)}">${avatar(p,x,y,94)}${playerNameLabel(p.name||'Preparándose',{x,y:y+64,maxWidth:96,fontSize:20,active:p.id===state.me?.id})}</g>`;}).join('');
    svg.innerHTML=`${avatarClip.markup}${boardSurface(state.settings,layout)}${houses}<g ${attributes('center',mine,false,'Centro: casa aleatoria al confirmar')}><rect x="340" y="370" width="320" height="310" rx="30" class="seat-center-hit ${mine?'chosen-seat':''}"/><text x="500" y="403" text-anchor="middle" class="seat-name">Centro · aleatorio</text>${waiting||'<text x="500" y="510" text-anchor="middle" class="seat-name">Volver al centro</text>'}</g>`;
    if(focus!==undefined)svg.querySelector(`[data-choose-seat="${focus}"]`)?.focus({preventScroll:true});
  },dispose(){svg.removeEventListener('click',choose);svg.removeEventListener('keydown',keydown);svg.replaceChildren();}};
}



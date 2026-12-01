import {BOARD} from './board-data.js';
import {boardPoint} from './board-map.js';
import {easeMotion,frameOfMotion} from './motion-timeline.js';
import {serverNow} from './server-clock.js';

const storageKey='imperio-urbano.follow-piece';
const maxZoom=4;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const lerp=(from,to,t)=>from+(to-from)*t;
const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const tilePoint=id=>boardPoint(BOARD[id]).map(n=>n/100);

export function createMapCamera(host){
  const manual={zoom:1,x:.5,y:.5};
  const pointers=new Map(), listeners=new AbortController();
  const {signal}=listeners;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let viewport, board, game, playerId, frame, automatic=false, dragged=false, clickGuardUntil=0;
  const observer=new ResizeObserver(()=>paint());
  let follow=true;
  try{follow=localStorage.getItem(storageKey)!=='false';}catch{}

  function apply(view){
    if(!board||!viewport)return;
    const width=viewport.clientWidth, height=viewport.clientHeight;
    if(!width||!height)return;
    const zoom=view.zoom, size=width*zoom;
    const x=clamp(view.x,width/(2*size),1-width/(2*size));
    const y=clamp(view.y,Math.min(.5,height/(2*size)),Math.max(.5,1-height/(2*size)));
    const cssWidth=zoom*100+'%';
    if(board.style.width!==cssWidth)board.style.width=cssWidth;
    viewport.scrollLeft=x*size-width/2;
    viewport.scrollTop=y*size-height/2;
    const card=viewport.closest('.iu-map-card');
    const scale=card.querySelector('.iu-zoom output');
    const label=Number(zoom.toFixed(1)).toLocaleString('es-ES')+'×';
    if(scale.value!==label)scale.value=label;
    card.querySelector('[data-map-follow]').checked=follow;
    card.querySelector('[data-map-camera="out"]').disabled=automatic||manual.zoom<=1;
    card.querySelector('[data-map-camera="in"]').disabled=automatic||manual.zoom>=maxZoom;
    card.querySelector('[data-map-camera="center"]').disabled=automatic||manual.zoom<=1;
    card.querySelector('[data-map-camera="locate"]').disabled=automatic||!playerId;
    viewport.classList.toggle('iu-camera-following',automatic);
    viewport.classList.toggle('iu-camera-enlarged',zoom>1);
    if(view===manual)Object.assign(manual,{x,y});
  }

  function paint(){
    cancelAnimationFrame(frame);
    if(!viewport||document.hidden)return;
    const now=serverNow(),motion=frameOfMotion(game?.motion,now);
    automatic=Boolean(follow&&!reduced.matches&&motion?.from!==undefined);
    if(automatic){
      const {from,to,fraction,progress,clip}=motion;
      const a=tilePoint(from),b=tilePoint(to);
      const weight=easeMotion(Math.min(1,progress*clip.duration/320,(1-progress)*clip.duration/420));
      apply({
        zoom:lerp(manual.zoom,Math.max(2.2,manual.zoom),weight),
        x:lerp(manual.x,lerp(a[0],b[0],fraction),weight),
        y:lerp(manual.y,lerp(a[1],b[1],fraction),weight),
      });
    }else apply(manual);
    if(motion&&follow&&!reduced.matches)frame=requestAnimationFrame(paint);
  }

  function zoomAt(value,clientX,clientY){
    const target=clamp(value,1,maxZoom);
    if(!viewport||automatic||target===manual.zoom)return;
    const rect=viewport.getBoundingClientRect();
    const x=clientX-rect.left-viewport.clientWidth/2;
    const y=clientY-rect.top-viewport.clientHeight/2;
    const adjustment=(1/manual.zoom-1/target)/viewport.clientWidth;
    manual.x+=x*adjustment;
    manual.y+=y*adjustment;
    manual.zoom=target;
    apply(manual);
  }
  function pan(dx,dy){
    if(manual.zoom<=1)return;
    const size=viewport.clientWidth*manual.zoom;
    manual.x-=dx/size;
    manual.y-=dy/size;
    apply(manual);
  }
  function reset(){
    Object.assign(manual,{zoom:1,x:.5,y:.5});apply(manual);
  }
  function control(event){
    const action=event.target.closest('[data-map-camera]')?.dataset.mapCamera;
    if(!viewport||automatic||!action)return;
    if(action==='center'){reset();return;}
    if(action==='locate'){
      const player=game?.players.find(item=>item.id===playerId);
      if(player){
        const [x,y]=tilePoint(player.position);
        Object.assign(manual,{zoom:Math.max(2,manual.zoom),x,y});apply(manual);
      }
      return;
    }
    const rect=viewport.getBoundingClientRect();
    zoomAt(manual.zoom+(action==='in'?1:-1),rect.left+viewport.clientWidth/2,rect.top+viewport.clientHeight/2);
  }
  function down(event){
    if(automatic||!viewport?.contains(event.target)||event.button>0||pointers.size>=2)return;
    if(!pointers.size){dragged=false;clickGuardUntil=0;}
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY});
  }
  function move(event){
    const previous=pointers.get(event.pointerId);
    if(!previous||automatic||!viewport)return;
    const point={...previous,x:event.clientX,y:event.clientY};
    const before=[...pointers.values()];
    pointers.set(event.pointerId,point);
    if(pointers.size===2){
      const after=[...pointers.values()];
      const start=midpoint(...before),end=midpoint(...after);
      const span=distance(...before);
      if(span)zoomAt(manual.zoom*distance(...after)/span,start.x,start.y);
      pan(end.x-start.x,end.y-start.y);
    }else if(dragged||Math.hypot(point.x-point.startX,point.y-point.startY)>7){
      pan(point.x-previous.x,point.y-previous.y);
    }else return;
    if(!viewport.hasPointerCapture(event.pointerId))viewport.setPointerCapture(event.pointerId);
    dragged=true;clickGuardUntil=performance.now()+400;
    event.preventDefault();
  }
  function up(event){
    if(!pointers.delete(event.pointerId))return;
    if(dragged)clickGuardUntil=performance.now()+300;
  }
  function suppressClick(event){
    if(!event.detail||!viewport?.contains(event.target)||performance.now()>clickGuardUntil)return;
    clickGuardUntil=0;event.preventDefault();event.stopPropagation();
  }
  function wheel(event){
    if(!viewport?.contains(event.target))return;
    if(!automatic){
      const multiplier=event.deltaMode===1?16:event.deltaMode===2?viewport.clientHeight:1;
      zoomAt(manual.zoom*Math.exp(-event.deltaY*multiplier*.002),event.clientX,event.clientY);
    }
    event.preventDefault();
  }
  function key(event){
    if(automatic||event.target!==viewport)return;
    const directions={ArrowLeft:[36,0],ArrowRight:[-36,0],ArrowUp:[0,36],ArrowDown:[0,-36]};
    if(directions[event.key])pan(...directions[event.key]);
    else if(event.key==='Home'||event.key==='0')reset();
    else if(['+','=','-'].includes(event.key)){
      const rect=viewport.getBoundingClientRect();
      zoomAt(manual.zoom+(event.key==='-'?-.5:.5),rect.left+viewport.clientWidth/2,rect.top+viewport.clientHeight/2);
    }else return;
    event.preventDefault();event.stopPropagation();
  }
  function change(event){
    if(!event.target.matches('[data-map-follow]'))return;
    follow=event.target.checked;
    try{localStorage.setItem(storageKey,String(follow));}catch{}
    paint();
  }
  host.addEventListener('click',control,{signal});
  host.addEventListener('click',suppressClick,{capture:true,signal});
  host.addEventListener('pointerdown',down,{signal});
  host.addEventListener('pointermove',move,{signal});
  host.addEventListener('pointerup',up,{signal});
  host.addEventListener('pointercancel',up,{signal});
  host.addEventListener('wheel',wheel,{passive:false,signal});
  host.addEventListener('keydown',key,{signal});
  host.addEventListener('change',change,{signal});
  document.addEventListener('visibilitychange',paint,{signal});
  reduced.addEventListener('change',paint,{signal});

  return {
    get zoom(){return manual.zoom;},
    update(next,own){
      game=next;playerId=own;
      const current=host.querySelector('.iu-map-scroll');
      if(current!==viewport){
        observer.disconnect();pointers.clear();viewport=current;
        if(viewport)observer.observe(viewport);
      }
      board=viewport?.querySelector('.iu-map-surface');
      paint();
    },
    dispose(){listeners.abort();observer.disconnect();cancelAnimationFrame(frame);},
  };
}

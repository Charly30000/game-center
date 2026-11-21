import {insideRect} from './table-layout.js';

export function installCardDrag({host,track,table,onDrop,canDrag}){
  let gesture,hold,ghost,suppressUntil=0;
  function clear(){
    clearTimeout(hold);ghost?.remove();ghost=null;gesture=null;
    table.classList.remove('is-drop-target','is-drop-ready');host.classList.remove('is-dragging');
  }
  function start(){
    if(!gesture||gesture.scrolling||!canDrag(gesture.cardId))return;
    gesture.dragging=true;
    ghost=gesture.button.querySelector('img').cloneNode();ghost.className='fc-drag-ghost';ghost.removeAttribute('width');ghost.removeAttribute('height');ghost.setAttribute('aria-hidden','true');
    ghost.style.width=`${gesture.rect.width}px`;ghost.style.height=`${gesture.rect.height}px`;document.body.append(ghost);
    table.classList.add('is-drop-target');host.classList.add('is-dragging');moveGhost();
  }
  function moveGhost(){
    if(!ghost)return;
    ghost.style.left=`${gesture.x-gesture.rect.width/2}px`;ghost.style.top=`${gesture.y-gesture.rect.height/2}px`;
    table.classList.toggle('is-drop-ready',insideRect(gesture,table.getBoundingClientRect()));
  }
  function down(event){
    const button=event.target.closest('[data-card]');
    if(gesture||!button||button.disabled||event.button!==0||!event.isPrimary||!canDrag(button.dataset.card))return;
    suppressUntil=0;
    gesture={pointerId:event.pointerId,button,cardId:button.dataset.card,rect:button.getBoundingClientRect(),startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,scroll:track.parentElement.scrollLeft,touch:event.pointerType==='touch'};
    hold=setTimeout(start,200);
  }
  function move(event){
    if(!gesture||event.pointerId!==gesture.pointerId)return;
    gesture.x=event.clientX;gesture.y=event.clientY;
    const dx=gesture.x-gesture.startX,dy=gesture.y-gesture.startY;
    if(!gesture.dragging&&Math.hypot(dx,dy)>9){
      clearTimeout(hold);
      if(gesture.touch&&insideRect(gesture,table.getBoundingClientRect())){gesture.scrolling=false;start();}
      else if(gesture.touch&&(gesture.scrolling||Math.abs(dx)>Math.abs(dy)*1.5))gesture.scrolling=true;
      else start();
    }
    if(gesture.scrolling){event.preventDefault();track.parentElement.scrollLeft=gesture.scroll-dx;}
    if(gesture.dragging){event.preventDefault();moveGhost();}
  }
  function up(event){
    if(!gesture||event.pointerId!==gesture.pointerId)return;
    const current=gesture,moved=current.dragging||current.scrolling;
    const accepted=current.dragging&&insideRect({x:event.clientX,y:event.clientY},table.getBoundingClientRect())&&canDrag(current.cardId);
    if(moved){event.preventDefault();suppressUntil=performance.now()+700;}
    clear();if(accepted)onDrop(current.cardId,current.rect);
  }
  function cancel(event){if(!event||event.type==='blur'||gesture?.pointerId===event.pointerId){if(gesture?.dragging||gesture?.scrolling)suppressUntil=performance.now()+700;clear();}}
  function click(event){if(event.target.closest('[data-card]')&&performance.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation();}}
  function key(event){if(event.key==='Escape'&&gesture){event.preventDefault();event.stopImmediatePropagation();cancel();}}
  track.addEventListener('pointerdown',down);host.addEventListener('click',click,true);
  document.addEventListener('pointermove',move,{passive:false});document.addEventListener('pointerup',up);document.addEventListener('pointercancel',cancel);document.addEventListener('keydown',key,true);
  const visibility=()=>{if(document.hidden)cancel();};document.addEventListener('visibilitychange',visibility);window.addEventListener('blur',cancel);
  return {cancel:()=>cancel(),dispose(){clear();track.removeEventListener('pointerdown',down);host.removeEventListener('click',click,true);document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',cancel);document.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',cancel);}};
}

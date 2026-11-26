export function createBoardCamera(board,controls,dieAnchor){
  let enabled=false,zoom=1,x=500,y=500,moved=false,suppressClick=false,automaticView=null;
  const pointers=new Map(),clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  function apply(){
    const manualHalf=500/zoom;x=clamp(x,manualHalf,1000-manualHalf);y=clamp(y,manualHalf,1000-manualHalf);
    const view=automaticView||{zoom,x,y},size=1000/view.zoom,half=size/2,cx=clamp(view.x,half,1000-half),cy=clamp(view.y,half,1000-half);
    board.setAttribute('viewBox',`${cx-half} ${cy-half} ${size} ${size}`);board.dataset.cameraZoom=String(view.zoom);
    dieAnchor.style.left=`${(500-cx+half)/size*100}%`;dieAnchor.style.top=`${(500-cy+half)/size*100}%`;
    controls.querySelector('[data-camera="out"]').disabled=Boolean(automaticView)||zoom<=1;controls.querySelector('[data-camera="in"]').disabled=Boolean(automaticView)||zoom>=4;
    controls.querySelector('[data-camera="center"]').disabled=Boolean(automaticView)||zoom===1;
  }
  function zoomAt(value,clientX,clientY){
    const rect=board.getBoundingClientRect(),dx=(clientX-rect.left)/rect.width-.5,dy=(clientY-rect.top)/rect.height-.5,next=clamp(value,1,4);
    x+=dx*(1000/zoom-1000/next);y+=dy*(1000/zoom-1000/next);zoom=next;apply();
  }
  function pan(dx,dy){const rect=board.getBoundingClientRect();x-=dx*1000/zoom/rect.width;y-=dy*1000/zoom/rect.height;apply();}
  function reset(){zoom=1;x=y=500;apply();}
  function onControl(event){
    const action=event.target.closest('[data-camera]')?.dataset.camera;if(!enabled||automaticView||!action)return;
    if(action==='center')reset();else{const rect=board.getBoundingClientRect();zoomAt(zoom+(action==='in'?.5:-.5),rect.left+rect.width/2,rect.top+rect.height/2);}
  }
  function down(event){
    if(!enabled||automaticView||event.button>0)return;
    if(!pointers.size){moved=false;suppressClick=false;}
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY});
    if(pointers.size>1){moved=true;suppressClick=true;}
    event.target.setPointerCapture(event.pointerId);
  }
  function move(event){
    const previous=pointers.get(event.pointerId);if(!enabled||automaticView||!previous)return;
    const before=[...pointers.values()];pointers.set(event.pointerId,{...previous,x:event.clientX,y:event.clientY});
    const after=[...pointers.values()];
    if(after.length>=2){
      const distance=points=>Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y),center=points=>({x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2}),oldCenter=center(before),newCenter=center(after),oldDistance=distance(before);
      if(oldDistance>0)zoomAt(zoom*distance(after)/oldDistance,oldCenter.x,oldCenter.y);
      pan(newCenter.x-oldCenter.x,newCenter.y-oldCenter.y);moved=true;suppressClick=true;board.setPointerCapture(event.pointerId);event.preventDefault();
    }else if(moved||Math.hypot(event.clientX-previous.startX,event.clientY-previous.startY)>8){
      if(zoom>1)pan(event.clientX-previous.x,event.clientY-previous.y);moved=true;suppressClick=true;board.setPointerCapture(event.pointerId);event.preventDefault();
    }
  }
  const up=event=>{pointers.delete(event.pointerId);};
  const click=event=>{if(enabled&&suppressClick){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();}};
  function wheel(event){if(!enabled)return;event.preventDefault();if(automaticView)return;zoomAt(zoom*Math.exp(-event.deltaY*.002),event.clientX,event.clientY);}
  function key(event){
    if(!enabled||automaticView)return;
    const directions={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]};
    if(directions[event.key])pan(...directions[event.key]);else if(event.key==='Home'||event.key==='0')reset();else if(['+','=','-'].includes(event.key)){const rect=board.getBoundingClientRect();zoomAt(zoom+(event.key==='-'?-.5:.5),rect.left+rect.width/2,rect.top+rect.height/2);}else return;
    event.preventDefault();event.stopPropagation();
  }
  controls.addEventListener('click',onControl);board.addEventListener('pointerdown',down);board.addEventListener('pointermove',move);board.addEventListener('pointerup',up);board.addEventListener('pointercancel',up);board.addEventListener('click',click,true);board.addEventListener('wheel',wheel,{passive:false});board.addEventListener('keydown',key);
  return {setAutomaticView(view){automaticView=view;if(view)pointers.clear();board.classList.toggle('camera-following',Boolean(view));board.parentElement.classList.toggle('is-following',Boolean(view));apply();},setEnabled(value){if(value===enabled)return;enabled=value;controls.hidden=!enabled;board.classList.toggle('camera-enabled',enabled);if(enabled)board.setAttribute('tabindex','0');else{board.removeAttribute('tabindex');pointers.clear();reset();}apply();},dispose(){controls.removeEventListener('click',onControl);board.removeEventListener('pointerdown',down);board.removeEventListener('pointermove',move);board.removeEventListener('pointerup',up);board.removeEventListener('pointercancel',up);board.removeEventListener('click',click,true);board.removeEventListener('wheel',wheel);board.removeEventListener('keydown',key);pointers.clear();}};
}

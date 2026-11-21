// Amplía las cartas visibles; el espacio transparente del canvas no limita su tamaño.
export function installDiscardSize(host,{getSceneFootprint=()=>null}={}){
  const root=host.querySelector('.fc-game'),arena=host.querySelector('.fc-arena'),discard=host.querySelector('.fc-discard'),scene=host.querySelector('.fc-scene');
  let frame=0,disposed=false;
  const rect=node=>node.getBoundingClientRect();
  function update(){
    frame=0;if(disposed)return;
    discard.style.setProperty('--fc-discard-scale','1');
    discard.style.setProperty('--fc-discard-offset','0px');
    discard.style.setProperty('--fc-discard-offset-x','0px');
    if(root.classList.contains('fc-tv'))return;
    const box=rect(discard),area=rect(arena),origin={x:box.x+box.width/2,y:box.y+box.height/2};
    if(!box.width||!box.height)return;
    let content=getSceneFootprint()||rect(discard);
    if(!scene.hasAttribute('data-ready')){
      const cards=[...discard.querySelectorAll('.fc-pile img')].map(img=>{
        const box=rect(img),style=getComputedStyle(img),matrix=new DOMMatrixReadOnly(style.transform);
        const ratio=Math.min(parseFloat(style.width)/256,parseFloat(style.height)/384);
        const width=(Math.abs(matrix.a)*256+Math.abs(matrix.c)*384)*ratio,height=(Math.abs(matrix.b)*256+Math.abs(matrix.d)*384)*ratio;
        return {left:box.x+(box.width-width)/2-1,right:box.x+(box.width+width)/2+1,top:box.y+(box.height-height)/2-1,bottom:box.y+(box.height+height)/2+1};
      });
      if(cards.length)content={left:Math.min(...cards.map(card=>card.left)),right:Math.max(...cards.map(card=>card.right)),top:Math.min(...cards.map(card=>card.top)),bottom:Math.max(...cards.map(card=>card.bottom))};
    }
    const obstacles=[...host.querySelectorAll('.fc-seat,.fc-stock-counters,.fc-discard-count')].map(rect).filter(box=>box.width&&box.height);
    function fits(scale,offset=0,offsetX=0){
      const left=origin.x+(content.left-origin.x)*scale+offsetX,right=origin.x+(content.right-origin.x)*scale+offsetX;
      const top=origin.y+(content.top-origin.y)*scale+offset,bottom=origin.y+(content.bottom-origin.y)*scale+offset;
      return left>=area.left&&right<=area.right&&top>=area.top&&bottom<=area.bottom&&obstacles.every(other=>right<=other.left||left>=other.right||bottom<=other.top||top>=other.bottom);
    }
    const maxOffset=Math.min(36,area.height*.16),maxOffsetX=Math.min(24,area.width*.1),offsets=[0],horizontal=[0];
    for(let distance=4;distance<maxOffset;distance+=4)offsets.push(distance,-distance);
    offsets.push(maxOffset,-maxOffset);
    for(let distance=4;distance<maxOffsetX;distance+=4){if(distance<=16)horizontal.push(-distance);horizontal.push(distance);}
    horizontal.push(maxOffsetX);
    let bestScale=1,bestOffset=0,bestOffsetX=0;
    search:for(const offsetX of horizontal)for(const offset of offsets){
      if(!fits(1,offset,offsetX))continue;
      if(fits(1.25,offset,offsetX)){bestScale=1.25;bestOffset=offset;bestOffsetX=offsetX;break search;}
      let low=1,high=1.25;
      for(let i=0;i<12;i++){const candidate=(low+high)/2;if(fits(candidate,offset,offsetX))low=candidate;else high=candidate;}
      if(low>bestScale+.001){bestScale=low;bestOffset=offset;bestOffsetX=offsetX;}
    }
    discard.style.setProperty('--fc-discard-scale',bestScale.toFixed(4));
    discard.style.setProperty('--fc-discard-offset',`${bestOffset}px`);
    discard.style.setProperty('--fc-discard-offset-x',`${bestOffsetX}px`);
  }
  function schedule(){if(!disposed){cancelAnimationFrame(frame);frame=requestAnimationFrame(update);}}
  const resize=new ResizeObserver(schedule);resize.observe(arena);
  const loaded=new MutationObserver(schedule);loaded.observe(scene,{attributes:true,attributeFilter:['data-ready']});
  return {schedule,dispose(){disposed=true;cancelAnimationFrame(frame);resize.disconnect();loaded.disconnect();}};
}

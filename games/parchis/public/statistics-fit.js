// TV has no scrolling: reflow first, then fit every entry into the available panel.
export function createStatisticsFit(panel){
  let frame=null,disposed=false;
  function fit(){
    frame=null;if(disposed)return;
    const viewport=panel.querySelector('.statistics-content'),entries=viewport?.querySelector('.statistics-entries');
    if(!entries)return;
    const width=viewport.clientWidth,height=viewport.clientHeight;if(!width||!height)return;
    entries.style.transform='none';
    const fits=scale=>{entries.style.width=`${width/scale}px`;return entries.scrollWidth<=width/scale+1&&entries.getBoundingClientRect().height*scale<=height;};
    let scale=1;
    if(!fits(1)){
      let low=.01,high=1;
      for(let i=0;i<10;i++){const middle=(low+high)/2;if(fits(middle))low=middle;else high=middle;}
      scale=low;fits(scale);
    }
    entries.style.transform=`scale(${scale})`;viewport.dataset.fit='ready';viewport.dataset.scale=String(scale);
  }
  function schedule(){
    if(disposed)return;
    const viewport=panel.querySelector('.statistics-content');if(viewport)delete viewport.dataset.fit;
    if(frame===null)frame=requestAnimationFrame(fit);
  }
  const observer=new ResizeObserver(schedule);observer.observe(panel);
  document.fonts?.ready.then(schedule);
  return {schedule,dispose(){disposed=true;observer.disconnect();if(frame!==null)cancelAnimationFrame(frame);}};
}

// El perfil conserva las mismas proporciones y el mismo ajuste de Bingo.
export function installViewportLayout(app){
  let frame;
  function fit(){
    document.documentElement.style.setProperty('--visible-height',`${Math.floor(window.visualViewport?.height||innerHeight)}px`);
    const avatars=app.querySelector('.avatars');
    if(avatars){const style=getComputedStyle(avatars),columnGap=parseFloat(style.columnGap)||0,rowGap=parseFloat(style.rowGap)||0;
      const size=Math.floor(Math.min(88,(avatars.clientWidth-columnGap*4)/5,(avatars.clientHeight-rowGap*3)/4));
      avatars.style.setProperty('--avatar-size',`${Math.max(1,size)}px`);}
    for(const grid of app.querySelectorAll('.roster .players,.result-players')){
      if(!grid.clientWidth||!grid.clientHeight)continue;
      const count=grid.querySelectorAll('.player-card').length;if(!count)continue;
      const width=grid.clientWidth-8,height=grid.clientHeight-8,natural=grid.classList.contains('result-players')?158:136;
      let columns=Math.max(1,Math.floor((width+14)/159)),gap=14,rows=Math.ceil(count/columns),cardHeight=natural;
      if(rows*natural+(rows-1)*gap>height){gap=6;columns=Math.max(1,Math.floor((width+gap)/106));rows=Math.ceil(count/columns);cardHeight=Math.min(natural,Math.floor((height-(rows-1)*gap)/rows));}
      grid.dataset.compact=String(cardHeight<110);grid.style.gridTemplateColumns=`repeat(${columns},minmax(0,1fr))`;
      grid.style.gridAutoRows=`${Math.max(1,cardHeight)}px`;grid.style.gap=`${gap}px`;grid.style.setProperty('--card-height',`${Math.max(1,cardHeight)}px`);
    }
  }
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(fit);};
  const observer=new ResizeObserver(schedule);observer.observe(app);
  window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);document.fonts?.ready.then(schedule);
  return schedule;
}

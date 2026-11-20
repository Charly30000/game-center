export function installViewportLayout(app){
  let frame;
  function fit(){
    document.documentElement.style.setProperty('--visible-height',`${Math.floor(window.visualViewport?.height||innerHeight)}px`);
    const avatars=app.querySelector('.avatars');
    if(!avatars)return;
    const count=avatars.children.length,columns=Math.min(5,count),rows=Math.ceil(count/columns),style=getComputedStyle(avatars),gap=parseFloat(style.gap)||0;
    const size=Math.max(1,Math.floor(Math.min(88,(avatars.clientWidth-gap*(columns-1))/columns,(avatars.clientHeight-gap*(rows-1))/rows)));
    avatars.style.setProperty('--avatar-size',`${size}px`);avatars.style.setProperty('--avatar-columns',columns);avatars.style.setProperty('--avatar-rows',rows);
  }
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(fit);};
  const observer=new ResizeObserver(schedule);observer.observe(app);
  window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);document.fonts?.ready.then(schedule);
  return schedule;
}

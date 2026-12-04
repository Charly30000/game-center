export function installViewportLayout(app){
  let frame;
  let viewportHeight=0, viewportWidth=0;
  function fit(){
    const viewport=window.visualViewport;
    const height=Math.floor(viewport?.height||innerHeight);
    const width=Math.floor(viewport?.width||innerWidth);
    const entering=app.querySelector('.guess-form input:focus');
    if(width!==viewportWidth||!entering)viewportHeight=height;
    viewportWidth=width;
    const keyboard=Boolean(entering&&viewportHeight-height>85);
    document.documentElement.style.setProperty('--visible-height',`${height}px`);
    document.documentElement.style.setProperty('--visible-top',`${viewport?.offsetTop||0}px`);
    document.body.classList.toggle('keyboard-open',keyboard);
    document.body.classList.toggle('keyboard-short',keyboard&&height<195);
    const avatars=app.querySelector('.avatars');
    if(!avatars)return;
    const count=avatars.children.length,columns=Math.min(5,count),rows=Math.ceil(count/columns),style=getComputedStyle(avatars),gap=parseFloat(style.gap)||0;
    const size=Math.max(1,Math.floor(Math.min(88,(avatars.clientWidth-gap*(columns-1))/columns,(avatars.clientHeight-gap*(rows-1))/rows)));
    avatars.style.setProperty('--avatar-size',`${size}px`);avatars.style.setProperty('--avatar-columns',columns);avatars.style.setProperty('--avatar-rows',rows);
  }
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(fit);};
  const observer=new ResizeObserver(schedule);observer.observe(app);
  window.addEventListener('resize',schedule);
  window.visualViewport?.addEventListener('resize',schedule);
  window.visualViewport?.addEventListener('scroll',schedule);
  app.addEventListener('focusin',schedule);
  app.addEventListener('focusout',schedule);
  document.fonts?.ready.then(schedule);
  return schedule;
}

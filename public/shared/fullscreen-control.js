function immersive(){
  return Boolean(document.fullscreenElement||navigator.standalone===true||matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
}

function supportsFullscreen(){
  return typeof document.documentElement.requestFullscreen==='function'&&document.fullscreenEnabled!==false;
}

export function installFullscreenControl(button,{isPlayer,restore,orientation,onChange,notify}){
  function update(){
    const visible=isPlayer()&&supportsFullscreen()&&!immersive();
    button.hidden=!visible;
    return visible;
  }
  async function enter(mode=orientation()){
    if(immersive())return true;
    if(!supportsFullscreen())return false;
    try{return await restore(mode);}catch{return false;}
  }
  function changed(){
    onChange(update());
  }
  button.addEventListener('click',async ()=>{
    if(!update())return;
    if(!await enter())notify('El navegador no permite activar la pantalla completa. Puedes seguir jugando.');
    changed();
  });
  document.addEventListener('fullscreenchange',changed);
  return {update,enter};
}

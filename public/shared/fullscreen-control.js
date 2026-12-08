const displayMode = '(display-mode: standalone), (display-mode: fullscreen)';

function immersive(mode){
  return Boolean(document.fullscreenElement||navigator.standalone===true||mode.matches);
}

function supportsFullscreen(){
  return typeof document.documentElement.requestFullscreen==='function'&&document.fullscreenEnabled!==false;
}

export function installFullscreenControl(button,{isPlayer,restore,orientation,onChange,notify,rotation}){
  const display = matchMedia(displayMode);
  const rotationControl = rotation ? installRotationControl(button, {...rotation, onChange:changed, notify}) : null;
  const keepsOrientation = () => Boolean(rotation?.device?.()?.host && rotationControl.keepsOrientation());
  function update(){
    const player=isPlayer(), fullscreen=immersive(display), supported=supportsFullscreen();
    const visible=player&&supported&&!fullscreen;
    button.hidden=!visible;
    const device=rotation?.device?.();
    rotationControl?.update({active:player||device?.role==='tv', host:Boolean(device?.host), fullscreen, supported});
    return visible;
  }
  async function enter(mode=orientation()){
    if(immersive(display))return true;
    if(!supportsFullscreen())return false;
    try {
      if (!keepsOrientation()) return await restore(mode);
      await document.documentElement.requestFullscreen();
      return immersive(display);
    } catch { return false; }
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
  display.addEventListener('change',changed);
  return {update,enter,keepsOrientation};
}

function installRotationControl(fullscreenButton, {request, release, onChange, notify, beforeRotate}) {
  const button = document.createElement('button');
  button.id = 'rotate-screen';
  button.type = 'button';
  button.title = 'Girar pantalla';
  button.setAttribute('aria-label', button.title);
  button.innerHTML = '<span aria-hidden="true">↻</span>';
  button.hidden = true;
  fullscreenButton.after(button);

  let version = 0, locked = false, fullscreen = false, host = false, hostOrientation;
  function update({active, host:nextHost, fullscreen:nextFullscreen, supported}) {
    const restoreHost = active && nextFullscreen && (!fullscreen || button.hidden);
    const leavingFullscreen = fullscreen && !nextFullscreen;
    const leavingHost = host && !nextHost;
    fullscreen = nextFullscreen;
    host = nextHost;
    if (!host) hostOrientation = undefined;
    button.hidden = !(active && (fullscreen || supported));
    if ((button.hidden || leavingFullscreen || leavingHost) && (locked || button.disabled)) {
      version++;
      locked = false;
      button.disabled = false;
      release();
    }
    if (restoreHost && hostOrientation && !button.disabled) void rotate(hostOrientation);
  }
  async function rotate(mode, explicit = false) {
    const focus = explicit && document.activeElement === button;
    const attempt = ++version;
    button.disabled = true;
    let rotated = false;
    try {
      if (explicit) beforeRotate?.();
      if (!fullscreen) await document.documentElement.requestFullscreen();
      if (attempt === version) rotated = await request(mode, {manual:true});
    } catch { /* El aviso ofrece el giro físico. */ }
    if (attempt !== version) return;
    button.disabled = false;
    locked ||= rotated;
    if (rotated && host) hostOrientation = mode;
    if (focus) button.focus({preventScroll:true});
    if (!rotated && explicit) notify('Este navegador requiere girar el dispositivo manualmente.');
    onChange();
  }
  button.onclick = () => {
    if (button.hidden || button.disabled) return;
    const type = screen.orientation?.type;
    const landscape = type ? type.startsWith('landscape') : matchMedia('(orientation: landscape)').matches;
    void rotate(landscape ? 'portrait' : 'landscape', true);
  };
  return {update, keepsOrientation:()=>host && Boolean(hostOrientation || button.disabled)};
}

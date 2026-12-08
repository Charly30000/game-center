// La orientación cambia con la fase. Las peticiones anteriores se invalidan
// para que un reintento vertical no pueda sobrescribir el modo de partida.
let preferred = null, requestVersion = 0;

export function releasePlayerOrientation() {
  requestVersion++;
  preferred = null;
  try { screen.orientation?.unlock?.(); } catch { /* API no disponible. */ }
}

export async function requestPlayerOrientation(mode,{forceFullscreen = false, manual = false} = {}) {
  if (!['portrait','landscape','free'].includes(mode)) throw new Error('Orientación no válida.');
  const mobile = matchMedia('(pointer: coarse)').matches;
  if (!mobile && !forceFullscreen && !manual && mode!=='free') return false;
  const lock = screen.orientation?.lock;
  if (manual && !lock) return false;
  const previous = preferred;
  if (!manual && preferred && preferred !== mode) {
    try { screen.orientation?.unlock?.(); } catch { /* Se intentará el nuevo modo. */ }
  }
  preferred = mode;
  const version = ++requestVersion;
  const current = () => version === requestVersion;
  async function fullscreen() {
    if (!document.fullscreenElement) {
      if (!document.documentElement.requestFullscreen) return false;
      await document.documentElement.requestFullscreen();
    }
    return current();
  }
  try {
    // El botón debe invocar requestFullscreen directamente dentro del gesto.
    if (forceFullscreen && !await fullscreen()) return false;
    if (!current()) return false;
    if(!manual&&(mode==='free'||document.fullscreenElement)){
      preferred='free';try{screen.orientation?.unlock?.();}catch{/* Giro nativo sin API. */}
      return Boolean(document.fullscreenElement);
    }
    if ((!mobile && !manual) || !lock) return Boolean(document.fullscreenElement);
    await lock.call(screen.orientation,mode);
    if(!current()&&preferred==='free'){try{screen.orientation?.unlock?.();}catch{/* Petición anterior invalidada. */}}
    return current();
  } catch {
    if (manual && current()) preferred = previous;
    return false;
  }
}

export const requestPlayerPortrait = () => requestPlayerOrientation('portrait');

export async function restorePlayerFullscreen() {
  await requestPlayerOrientation('free',{forceFullscreen:true});
  return Boolean(document.fullscreenElement);
}

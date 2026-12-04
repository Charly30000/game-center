const volumes = new Map([
  ['turn', .32], ['hint', .27], ['solved', .4], ['reveal', .3], ['tick', .18],
  ['victory', .45], ['defeat', .45],
]);
const results = new Set(['victory', 'defeat']);

export function createGameAudio(button) {
  const key = 'artistisimos.sound';
  const buffers = new Map();
  const warmup = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
  let enabled = true;
  try { enabled = localStorage.getItem(key) !== 'off'; } catch { /* Preferencia en memoria. */ }
  let context;
  let master;
  let finalTrack;
  let audioRevision = 0;
  function load(name) {
    if (!buffers.has(name)) {
      buffers.set(name, fetch(`./assets/audio/${name}.wav`).then(response => {
        if (!response.ok) throw new Error('Audio no disponible');
        return response.arrayBuffer();
      }).then(data => context.decodeAudioData(data)).catch(() => {
        buffers.delete(name);
        return null;
      }));
    }
    return buffers.get(name);
  }
  function stopResult() {
    if (!finalTrack) return;
    finalTrack.stop();
    finalTrack = undefined;
  }
  function updateButton() {
    const label = enabled ? 'Silenciar sonidos' : 'Activar sonidos';
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', label);
    button.title = label;
    button.querySelector('.ui-icon').dataset.icon = enabled ? 'sound' : 'sound-off';
  }
  updateButton();
  const unlock = () => {
    if (!enabled) return;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!context) {
        context = new Audio();
        master = context.createGain();
        master.connect(context.destination);
      }
      context.resume().then(() => {
        if (context.state === 'running') for (const event of warmup) window.removeEventListener(event, unlock);
      }).catch(() => {});
      for (const name of volumes.keys()) void load(name);
    } catch { /* El juego sigue sin audio si el navegador lo impide. */ }
  };
  for (const event of warmup) window.addEventListener(event, unlock, {passive: true});
  button.onclick = () => {
    enabled = !enabled;
    audioRevision++;
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch { /* Preferencia en memoria. */ }
    if (master) master.gain.value = Number(enabled);
    if (enabled) unlock();
    else stopResult();
    updateButton();
  };
  return async name => {
    if (!enabled || context?.state !== 'running' || !volumes.has(name)) return;
    const result = results.has(name);
    if (result) audioRevision++;
    const revision = audioRevision;
    const expires = performance.now() + (result ? 2000 : 650);
    const buffer = await load(name);
    if (!buffer || revision !== audioRevision || context.state !== 'running' || performance.now() > expires || (!result && finalTrack)) return;
    if (result) stopResult();
    const source = context.createBufferSource();
    const level = context.createGain();
    level.gain.value = volumes.get(name);
    source.buffer = buffer;
    source.connect(level).connect(master);
    if (result) finalTrack = source;
    source.onended = () => {
      if (finalTrack === source) finalTrack = undefined;
      source.disconnect();
      level.disconnect();
    };
    source.start();
  };
}

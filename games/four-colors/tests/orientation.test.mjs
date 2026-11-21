import test from 'node:test';
import assert from 'node:assert/strict';
import {requestPlayerOrientation,releasePlayerOrientation,restorePlayerFullscreen} from '../public/orientation.js';
import {config} from '../public/game-config.js';

async function environment({coarse=true,rejectFullscreen=false,rejectLock=false}={},run){
  const previous={document:globalThis.document,screen:globalThis.screen,matchMedia:globalThis.matchMedia},calls=[];let fullscreen=false;
  globalThis.matchMedia=()=>({matches:coarse});
  globalThis.document={get fullscreenElement(){return fullscreen?{}:null;},documentElement:{async requestFullscreen(){calls.push('fullscreen');if(rejectFullscreen)throw Error('denied');fullscreen=true;}}};
  globalThis.screen={orientation:{unlock(){calls.push('unlock');},async lock(mode){calls.push(mode);if(rejectLock)throw Error('denied');}}};
  try{await run(calls);}finally{releasePlayerOrientation();for(const [key,value]of Object.entries(previous)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
}
test('preparación vertical y partida con la orientación configurada',()=>environment({},async calls=>{
  await requestPlayerOrientation('portrait');await requestPlayerOrientation(config.orientation);
  assert.equal(calls[0],'portrait');assert.equal(calls.at(-1),config.orientation);
}));
test('rechazar las APIs de pantalla completa y orientación no bloquea la interfaz',()=>environment({rejectLock:true,rejectFullscreen:true},async()=>{
  assert.equal(await requestPlayerOrientation(config.orientation),false);
  assert.equal(await restorePlayerFullscreen(config.orientation),false);
}));
test('escritorio no recibe petición automática pero el botón explícito permite pantalla completa',()=>environment({coarse:false},async calls=>{
  assert.equal(await requestPlayerOrientation(config.orientation),false);assert.deepEqual(calls,[]);
  assert.equal(await restorePlayerFullscreen(config.orientation),true);assert.deepEqual(calls,['fullscreen','unlock']);
}));

test('pantalla completa libera el giro y los cambios de fase no vuelven a bloquearlo',()=>environment({},async calls=>{
  assert.equal(await restorePlayerFullscreen('portrait'),true);await requestPlayerOrientation('landscape');await requestPlayerOrientation('portrait');
  assert.ok(calls.includes('fullscreen'));assert.ok(calls.includes('unlock'));assert.ok(!calls.includes('portrait')&&!calls.includes('landscape'));
}));

test('un bloqueo anterior que termina tarde no fija la orientación en pantalla completa',()=>environment({},async calls=>{
  let finish;screen.orientation.lock=mode=>{calls.push(mode);return new Promise(resolve=>finish=resolve);};
  const pending=requestPlayerOrientation('portrait');await restorePlayerFullscreen();finish();await pending;assert.equal(calls.at(-1),'unlock');
}));

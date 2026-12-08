import test from 'node:test';
import assert from 'node:assert/strict';
import {requestPlayerOrientation,releasePlayerOrientation,restorePlayerFullscreen} from '../public/orientation.js';
import {config} from '../public/game-config.js';

async function environment({coarse=true,rejectFullscreen=false,rejectLock=false}={},run){
  const previous={document:globalThis.document,screen:globalThis.screen,matchMedia:globalThis.matchMedia},calls=[];let fullscreen=false;
  globalThis.matchMedia=()=>({matches:coarse});
  globalThis.document={get fullscreenElement(){return fullscreen?{}:null;},documentElement:{async requestFullscreen(){calls.push('fullscreen');if(rejectFullscreen)throw Error('denied');fullscreen=true;}}};
  globalThis.screen={orientation:{type:'portrait-primary',unlock(){calls.push('unlock');},async lock(mode){calls.push(mode);if(rejectLock)throw Error('denied');this.type=`${mode}-primary`;}}};
  try{await run(calls);}finally{releasePlayerOrientation();for(const [key,value]of Object.entries(previous)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
}
test('preparación vertical y pantalla completa con giro libre durante la partida',()=>environment({},async calls=>{
  await requestPlayerOrientation(config.orientation);
  assert.equal(await restorePlayerFullscreen('any'),true);
  assert.deepEqual(calls,['portrait','unlock','fullscreen']);
}));
test('rechazar las APIs de pantalla completa y orientación no bloquea la interfaz',()=>environment({rejectLock:true,rejectFullscreen:true},async()=>{
  assert.equal(await requestPlayerOrientation(config.orientation),false);
  assert.equal(await restorePlayerFullscreen(config.orientation),false);
}));
test('escritorio no recibe petición automática pero el botón explícito permite pantalla completa',()=>environment({coarse:false},async calls=>{
  assert.equal(await requestPlayerOrientation(config.orientation),false);assert.deepEqual(calls,[]);
  assert.equal(await restorePlayerFullscreen(config.orientation),true);assert.deepEqual(calls,['fullscreen']);
}));
test('el botón de giro alterna horizontal y vertical durante la pantalla completa',()=>environment({},async calls=>{
  assert.equal(await restorePlayerFullscreen('any'),true);
  assert.equal(await requestPlayerOrientation('landscape',{manual:true}),true);
  assert.equal(await requestPlayerOrientation('portrait',{manual:true}),true);
  assert.deepEqual(calls,['unlock','fullscreen','landscape','portrait']);
}));
test('si el navegador rechaza la rotación, el dispositivo puede girarse manualmente',()=>environment({rejectLock:true},async()=>{
  assert.equal(await requestPlayerOrientation('landscape',{manual:true}),false);
}));

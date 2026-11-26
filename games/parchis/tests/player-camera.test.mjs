import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayerCameraSettings} from '../public/player-camera-settings.js';
import {createBoardCamera} from '../public/board-camera.js';

test('el seguimiento del jugador empieza activado y recuerda su elección local',()=>{
  const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)},settings=createPlayerCameraSettings(storage);
  assert.equal(settings.follow,true);settings.setFollow(false);assert.equal(settings.follow,false);assert.equal(createPlayerCameraSettings(storage).follow,false);
  settings.setFollow(true);assert.equal(createPlayerCameraSettings(storage).follow,true);
  const other=createPlayerCameraSettings({getItem:()=>null,setItem(){}});settings.setFollow(false);assert.equal(other.follow,true);
});
test('el check sigue funcionando si el navegador bloquea el almacenamiento',()=>{
  const settings=createPlayerCameraSettings({getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}});
  assert.equal(settings.follow,true);settings.setFollow(false);assert.equal(settings.follow,false);settings.setFollow(true);assert.equal(settings.follow,true);
});
function element(){
  const attributes=new Map(),classes=new Set(),events=new Map();
  return {attributes,classes,events,dataset:{},style:{},hidden:true,classList:{toggle(name,on){if(on)classes.add(name);else classes.delete(name);}},setAttribute:(name,value)=>attributes.set(name,value),removeAttribute:name=>attributes.delete(name),addEventListener:(name,callback)=>events.set(name,callback),removeEventListener:name=>events.delete(name),getBoundingClientRect:()=>({left:0,top:0,width:1000,height:1000})};
}
function camera(){
  const board=element(),controls=element(),anchor=element(),buttons=new Map(['in','out','center'].map(action=>[action,{disabled:false}]));
  board.parentElement=element();controls.querySelector=selector=>buttons.get(selector.match(/"(.*?)"/)[1]);
  const view=createBoardCamera(board,controls,anchor),press=action=>controls.events.get('click')({target:{closest:()=>({dataset:{camera:action}})}});
  return {board,controls,anchor,buttons,view,press};
}
test('el seguimiento temporal del jugador restaura su zoom manual al desactivarse o terminar',()=>{
  const {board,anchor,buttons,view,press}=camera();view.setEnabled(true);press('in');press('in');
  board.events.get('keydown')({key:'ArrowLeft',preventDefault(){},stopPropagation(){}});const manual=board.attributes.get('viewBox'),die={...anchor.style};
  view.setAutomaticView({x:100,y:700,zoom:2.35});assert.notEqual(board.attributes.get('viewBox'),manual);assert.equal(board.dataset.cameraZoom,'2.35');assert.ok(board.classes.has('camera-following'));assert.ok([...buttons.values()].every(b=>b.disabled));
  press('center');board.events.get('wheel')({deltaY:500,preventDefault(){}});view.setAutomaticView(null);
  assert.equal(board.attributes.get('viewBox'),manual);assert.deepEqual(anchor.style,die);assert.equal(board.classes.has('camera-following'),false);assert.equal(buttons.get('center').disabled,false);
  view.setAutomaticView({x:600,y:200,zoom:2.35});view.setAutomaticView(null);assert.equal(board.attributes.get('viewBox'),manual);
  press('center');assert.equal(board.attributes.get('viewBox'),'0 0 1000 1000');view.dispose();assert.equal(board.events.size,0);
});
test('TV conserva el seguimiento y vuelve al tablero completo sin controles manuales',()=>{
  const {board,controls,view}=camera();view.setAutomaticView({x:400,y:300,zoom:2.35});assert.equal(controls.hidden,true);assert.equal(board.dataset.cameraZoom,'2.35');view.setAutomaticView(null);assert.equal(board.attributes.get('viewBox'),'0 0 1000 1000');view.dispose();
});

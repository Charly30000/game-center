import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createDiscardStack} from './discard-stack.js';
import {frameCards} from './scene-framing.js';

export function createTableScene(host,{fitCards=false}={}){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-2,2,2,-2,.1,30),group=new THREE.Group();
  camera.position.set(1.1,8,4);camera.lookAt(0,0,0);scene.add(group,new THREE.HemisphereLight(0xffffff,0x6e719b,2));
  const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(2,8,4);scene.add(light);
  const loader=new GLTFLoader(),cache=new Map();let disposed=false,generation=0,lastKey='',frame=0,started=0,bounds;
  host.append(renderer.domElement);
  const load=face=>{if(!cache.has(face))cache.set(face,loader.loadAsync(new URL(`./assets/models/${face}.glb`,import.meta.url).href));return cache.get(face);};
  function draw(time=performance.now()){
    cancelAnimationFrame(frame);frame=0;if(disposed||document.hidden)return;
    const progress=Math.min(1,(time-started)/240);group.position.y=(1-progress)**3*(fitCards ? .18 : .65);
    renderer.render(scene,camera);if(progress<1)frame=requestAnimationFrame(draw);
  }
  function resize(){
    if(disposed)return;const {width,height}=host.getBoundingClientRect();if(!width||!height)return;
    renderer.setSize(width,height,false);const aspect=width/height,half=2.05;
    if(fitCards&&bounds)frameCards(camera,bounds,aspect);
    else{camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();}
    draw();
  }
  const observer=new ResizeObserver(resize);observer.observe(host);
  const visible=()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else draw();};document.addEventListener('visibilitychange',visible);
  const lost=event=>{event.preventDefault();delete host.dataset.ready;};renderer.domElement.addEventListener('webglcontextlost',lost);
  return {
    getFootprint(){
      if(!bounds||!host.hasAttribute('data-ready'))return null;
      const viewport=host.getBoundingClientRect();let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
      for(const lift of [0,fitCards ? .18 : 0])for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
        const point=new THREE.Vector3(x,y+lift,z).project(camera);
        const px=viewport.left+(point.x+1)*viewport.width/2,py=viewport.top+(1-point.y)*viewport.height/2;
        left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
      }
      return {left,right,top,bottom};
    },
    async update(game){
      const key=game.pile.map(card=>card.id).join(',');if(disposed||key===lastKey)return;lastKey=key;const version=++generation;
      delete host.dataset.ready;
      try{
        const models=await Promise.all(game.pile.map(card=>load(card.face)));
        if(disposed||version!==generation)return;
        const stack=createDiscardStack(models,game.pile);group.clear();group.position.y=0;group.add(stack);
        bounds=new THREE.Box3().setFromObject(stack);
        camera.lookAt(0,stack.userData.height/2,0);
        host.dataset.pile=key;host.dataset.ready='true';started=performance.now();resize();
      }catch{delete host.dataset.ready;}
    },
    dispose(){
      disposed=true;generation++;cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',visible);
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      for(const promise of cache.values())promise.then(model=>model.scene.traverse(node=>{node.geometry?.dispose();for(const material of Array.isArray(node.material)?node.material:node.material?[node.material]:[])material.dispose();})).catch(()=>{});
      cache.clear();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
    },
  };
}

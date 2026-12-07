import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {tableLayout,handLayout,TILE} from './table-layout.js';
import {fitBoard,rotatePoint,projectPoint,flightPoint,flightProgress} from './board-view.js';

const resources=new Map();
function acquireModel(name) {
  let resource=resources.get(name);
  if(!resource){
    resource={uses:0,model:new GLTFLoader().loadAsync(new URL(`./assets/models/${name}.glb`,import.meta.url).href)};
    resources.set(name,resource);
  }
  resource.uses++;
  return {
    model:resource.model,
    release(){
      if(--resource.uses)return;
      resources.delete(name);
      resource.model.then(({scene})=>{
        const disposable=new Set();
        scene.traverse(node=>{
          if(node.geometry)disposable.add(node.geometry);
          for(const material of [].concat(node.material||[])){
            disposable.add(material);
            for(const value of Object.values(material))if(value?.isTexture)disposable.add(value);
          }
        });
        for(const item of disposable)item.dispose();
      }).catch(()=>{});
    },
  };
}
export class DominoScene {
  constructor(host,{rack=false,interactive=true,showTable=true,onView=()=>{},onError=()=>{},onReady=()=>{}}={}) {
    this.host=host;this.rack=rack;this.interactive=interactive;this.showTable=showTable;this.onView=onView;this.data=[];this.pan=0;this.panZ=0;this.zoom=1;this.onError=onError;this.disposed=false;
    this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.domElement.setAttribute('aria-hidden','true');host.prepend(this.renderer.domElement);
    this.scene=new THREE.Scene();this.camera=new THREE.OrthographicCamera(-12,12,10,-10,.1,200);
    this.scene.add(new THREE.HemisphereLight(0xfff7df,0x24483c,2.5));
    const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(-6,15,8);this.scene.add(light);
    this.group=new THREE.Group();this.scene.add(this.group);
    this.observer=new ResizeObserver(()=>this.draw());this.observer.observe(host);
    this.visibility=()=>{if(document.hidden)cancelAnimationFrame(this.frame);else this.draw();};document.addEventListener('visibilitychange',this.visibility);
    this.renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();if(!this.disposed)onError(new Error('Se ha perdido el contexto 3D. Recarga para recuperarlo.'));});
    const tableModel=rack||!showTable?null:acquireModel('table'),tilesModel=acquireModel('tiles');
    this.models=[tilesModel,...(tableModel?[tableModel]:[])];
    Promise.all([tableModel?.model,tilesModel.model]).then(([table,tiles])=>{
      if(this.disposed)return;
      this.library=tiles.scene;
      if(table){this.table=table.scene.clone(true);this.scene.add(this.table);}
      this.update(this.data,this.options);
      onReady();
    }).catch(error=>{if(!this.disposed)onError(error);});
  }
  update(data,options={}){
    if(options.received&&options.received!==this.options?.received&&!matchMedia('(prefers-reduced-motion: reduce)').matches)this.received={id:options.received,at:performance.now()};
    if(options.flight&&options.flight.key!==this.flightKey){this.flightKey=options.flight.key;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)this.flight={...options.flight,at:performance.now()};}
    this.data=data;this.options=options;this.draw();
  }
  tile(tile) {
    const root=this.library.getObjectByName(`Tile_${Math.min(tile.a,tile.b)}_${Math.max(tile.a,tile.b)}`)?.clone(true);
    if(!root)throw new Error('No se ha encontrado el modelo de ficha.');
    root.position.set(0,0,0);return root;
  }
  draw() {
    if(this.disposed||document.hidden||!this.host.isConnected)return;
    const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;
    this.renderer.setSize(w,h,false);if(!this.library)return;
    this.group.clear();
    if(this.rack){
      const layout=this.options?.layout||handLayout(this.data.length,w,h);
      const unit=64,worldW=w/unit,worldH=h/unit;
      this.camera.left=-worldW/2;this.camera.right=worldW/2;this.camera.top=worldH/2;this.camera.bottom=-worldH/2;
      this.camera.up.set(0,0,-1);this.camera.position.set(0,20,0);this.camera.lookAt(0,0,0);
      this.data.forEach((tile,index)=>{
        const pose=layout.tiles[index];if(!pose||pose.x+pose.width/2<0||pose.x-pose.width/2>w)return;
        const obj=this.tile(tile),scale=pose.height/unit/TILE.length;
        obj.scale.set(scale,scale,scale*TILE.width/.84);obj.rotation.y=-Math.PI/2;
        if(tile.back)obj.rotation.x=Math.PI;
        obj.position.set((pose.x-w/2)/unit,0,(pose.y-h/2)/unit);
        if(tile.id===this.options?.selected)obj.position.y=.2;
        if(tile.id===this.received?.id){const progress=Math.min(1,(performance.now()-this.received.at)/650);obj.position.z-=(1-progress)*2;obj.position.y+=(1-progress)*1.2;obj.rotation.x=(1-progress)*-.6;}
        this.group.add(obj);
      });
    }else{
      const rotation=this.rotation??this.options?.rotation??0;
      this.view=fitBoard(this.data,w,h,{rotation,targets:this.options?.targets,maxUnit:this.showTable?105:65});
      if(this.interactive){this.view.unit*=this.zoom;this.view.centerX+=this.pan;this.view.centerZ+=this.panZ;}
      const worldW=w/this.view.unit,worldH=h/this.view.unit;
      Object.assign(this.camera,{left:-worldW/2,right:worldW/2,top:worldH/2,bottom:-worldH/2});
      this.camera.up.set(0,0,-1);this.camera.position.set(this.view.centerX,35,this.view.centerZ);this.camera.lookAt(this.view.centerX,0,this.view.centerZ);
      if(this.table)this.table.rotation.y=-rotation;
      const layout=tableLayout(this.data);
      layout.forEach((tile,index)=>{
        const center=rotatePoint(tile,rotation),moving=tile.id===this.flight?.tileId&&flightProgress(this.flight,performance.now())<1;
        const travel=moving?flightPoint(this.view,center,this.flight,performance.now()):null;
        const obj=this.tile(tile);obj.position.set(travel?.x??center.x,.015+(travel?.height||0),travel?.z??center.z);
        obj.scale.set(tile.scale,tile.scale,tile.scale*TILE.width/.84);
        obj.rotation.y=-tile.angle-rotation+(travel?(1-travel.progress)*.35:0);this.group.add(obj);
      });
    }
    this.camera.updateProjectionMatrix();this.renderer.render(this.scene,this.camera);
    this.onView();
    cancelAnimationFrame(this.frame);
    const flying=!this.rack&&flightProgress(this.flight,performance.now())<1;
    if(flying)this.host.dataset.placementAnimation=this.flight.key;else delete this.host.dataset.placementAnimation;
    if(flying||this.rack&&this.received&&performance.now()-this.received.at<650)this.frame=requestAnimationFrame(()=>this.draw());
    // Solo los marcadores son temporales; geometría y materiales GLB se comparten.
    for(const child of this.group.children)if(child.isLine||child.geometry?.type==='RingGeometry'){child.geometry.dispose();child.material.dispose();}
  }
  navigate(delta,vertical=0){if(!this.interactive)return;this.pan=THREE.MathUtils.clamp(this.pan+delta,-8,8);this.panZ=THREE.MathUtils.clamp(this.panZ+vertical,-7,7);this.zoom=Math.max(2,this.zoom);this.draw();}
  focusEnd(side){if(!this.interactive)return;const tiles=tableLayout(this.data),tile=side==='left'?tiles[0]:tiles.at(-1);if(tile){this.pan=tile.x;this.panZ=tile.z;this.zoom=2.5;this.draw();}}
  project(point){return this.view?projectPoint(this.view,point):null;}
  setRotation(value){if(!this.interactive)return;this.rotation=value;this.pan=0;this.panZ=0;this.zoom=1;this.draw();}
  reset(){this.pan=0;this.panZ=0;this.zoom=1;this.rotation=null;this.draw();}
  setZoom(value){if(!this.interactive)return;this.zoom=THREE.MathUtils.clamp(value,1,3);this.draw();}
  dispose(){
    if(this.disposed)return;
    this.disposed=true;cancelAnimationFrame(this.frame);this.observer.disconnect();
    document.removeEventListener('visibilitychange',this.visibility);
    this.scene.clear();this.group.clear();this.library=null;this.table=null;
    for(const model of this.models)model.release();
    this.models=[];
    this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();
  }
}

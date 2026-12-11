import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {BOARD} from './board-data.js';
import {TOKEN_MODELS} from './tokens.js';
import {GUARD_CENTER,GUARD_SLOTS,GUARD_TILE,MAP_WIDTH,guardVisitPosition,guardVisitRoute,plot} from './tv-space.js';
import {DICE_SETTLED,dicePresentation,easeMotion,frameOfMotion,isMortgageMotion,mortgageDrop,mortgageLaunch,positionsDuringMotion} from './motion-timeline.js';
import {serverNow} from './server-clock.js';
import {mortgageSigns,ownershipPlaques} from './tv-ownership.js';
import {createWorks} from './tv-works.js';

const lots=BOARD.map(plot);
const ease=t=>t*t*(3-2*t);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const vector=(xz,y=0)=>new THREE.Vector3(xz[0],y,xz[1]);
const focusTypes=new Set(['buy','auction','bid','build','sell','mortgage','redeem','trade','bankrupt','win']);
const up=new THREE.Vector3(0,1,0);
const faceNormals=[null,[0,1,0],[0,0,1],[1,0,0],[-1,0,0],[0,0,-1],[0,-1,0]];
const dieOrientations=faceNormals.map(n=>n&&new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...n),up));
const guardRoutes=new Map([GUARD_TILE-1,GUARD_TILE+1].map(neighbor=>[neighbor,Array.from({length:GUARD_SLOTS},(_,slot)=>{
  const points=[lots[neighbor].stop,...guardVisitRoute(neighbor,slot)].map(point=>vector(point,.065));
  const path=new THREE.CurvePath();
  for(let i=1;i<points.length;i++)path.add(new THREE.LineCurve3(points[i-1],points[i]));
  return path;
})]));

function guardSlot(player,players){
  return players.filter(peer=>peer.token<player.token).length;
}

function guardStop(slot){
  return new THREE.Vector3(GUARD_CENTER[0]+(slot%4-1.5)*.70,.155,GUARD_CENTER[1]+(Math.floor(slot/4)-.5)*.90);
}

function inGuard(player,motion,now){
  if(player.bankrupt)return false;
  if(!motion||now>=motion.until)return player.jailed;
  if(player.jailed){
    const entry=motion.clips.find(clip=>clip.actor===player.id&&clip.type==='jail');
    return !entry||now>=entry.at+entry.duration;
  }
  const departure=motion.clips.find(clip=>clip.actor===player.id&&clip.type==='move'&&clip.from===GUARD_TILE);
  return Boolean(motion.before?.some(p=>p.id===player.id&&p.jailed)&&(!departure||now<departure.at));
}

async function loadModel(name,loader,signal) {
  const response=await fetch(new URL('./assets/city/'+name+'.glb.gz',import.meta.url),{signal});
  if(!response.ok)throw new Error('Recurso de ciudad '+response.status);
  let bytes;
  if(typeof DecompressionStream==='function'&&response.body){
    bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }else{
    const {gunzipSync}=await import('three/addons/libs/fflate.module.js');
    const result=gunzipSync(new Uint8Array(await response.arrayBuffer()));
    bytes=result.buffer.slice(result.byteOffset,result.byteOffset+result.byteLength);
  }
  return (await loader.parseAsync(bytes,'')).scene;
}

function release(group, geometries, materials) {
  group?.traverse(obj=>{
    if(obj.geometry)geometries.add(obj.geometry);
    for(const material of [].concat(obj.material||[]))materials.add(material);
  });
}

function tokenStop(player, players, tileId) {
  if(tileId===GUARD_TILE)return vector(guardVisitPosition(guardSlot(player,players)),.065);
  const peers=players.filter(p=>p.position===tileId&&!p.bankrupt).sort((a,b)=>a.token-b.token);
  const index=peers.findIndex(p=>p.id===player.id);
  const {stop,along,inward}=lots[tileId];
  if(peers.length<=1||index<0)return vector(stop,.065);
  const lateral=(index%4-(Math.min(peers.length,4)-1)/2)*.68;
  const depth=peers.length>4?(Math.floor(index/4)-.5)*.44:0;
  return new THREE.Vector3(stop[0]+along[0]*lateral+inward[0]*depth,.065,stop[1]+along[1]*lateral+inward[1]*depth);
}

export async function createCity(host,{tokens,onLoss,onCue,isCancelled}) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label','Maqueta tridimensional de Imperio Urbano');
  canvas.setAttribute('role','img');
  host.append(canvas);
  const scene=new THREE.Scene();
  const world=new THREE.Group();
  scene.add(world);
  const camera=new THREE.OrthographicCamera(-20,20,15,-15,.1,220);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const portrait=window.matchMedia('(orientation: portrait)');
  const portraitOverview=MAP_WIDTH*(20+33)/Math.hypot(20,33);
  const sun=new THREE.DirectionalLight(0xffe6bf,2.55);
  sun.position.set(-17,32,19);
  scene.add(new THREE.HemisphereLight(0xfff4d5,0x91b8b4,1.85),sun);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:1,far:86});
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.bias=-.0005;
  sun.shadow.normalBias=.023;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const controller=new AbortController();
  let disposed=false, frame=0, lastTime=0, lastSeq=0, game, works, guardCell, mortgages, mode='director', cue=null, queue=[];
  let timedFrame=null,timedWorks=null,timedMortgage=null;
  let animated=null, span=portrait.matches?portraitOverview:38, width=1,height=1, quality=Math.min(devicePixelRatio||1,1.35),windowStart=0,windowFrames=0;
  const target=new THREE.Vector3(0,.15,0), eye=new THREE.Vector3(20,33,33);
  const desire={target:target.clone(),eye:eye.clone(),span};
  const models=new Map();
  const pieces=new Map();
  const dots=[],dice=[];
  const resources=new Set();
  const dotGeometry=new THREE.CircleGeometry(.64,24);
  const touchMaterial=new THREE.MeshBasicMaterial({color:0x224e50,transparent:true,opacity:.22,depthWrite:false});
  for(const res of [dotGeometry,touchMaterial])resources.add(res);
  const ownership=ownershipPlaques();
  world.add(ownership.mesh);
  const stageDice=new THREE.Group();
  // La Aduana deja libre el centro de su plaza, delante del pórtico.
  stageDice.position.set(0,.27,2.4);
  scene.add(stageDice);
  const trayBase=new THREE.Mesh(new THREE.CylinderGeometry(2.04,2.15,.18,48),
    new THREE.MeshStandardMaterial({color:0xb99352,roughness:.7}));
  const trayCloth=new THREE.Mesh(new THREE.CylinderGeometry(1.94,1.94,.035,48),
    new THREE.MeshStandardMaterial({color:0x295a56,roughness:.92}));
  trayCloth.position.y=.1;
  stageDice.add(trayBase,trayCloth);
  const spin=new THREE.Quaternion(),spinAngles=new THREE.Euler();
  // Un marco en la vía permite seguir la casilla aun cuando el edificio tapa parte de la ficha.
  const halo=new THREE.Mesh(new THREE.RingGeometry(.66,.76,36),new THREE.MeshBasicMaterial({color:0xffc65f,transparent:true,opacity:.86,depthWrite:false}));
  halo.rotation.x=-Math.PI/2;scene.add(halo);
  const resize=new ResizeObserver(()=>{
    width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);
    renderer.setPixelRatio(Math.min(quality,1920/Math.max(width,height)));
    renderer.setSize(width,height,false);
    project();
  });
  resize.observe(host);
  function project(){
    const aspect=width/height;
    const vertical=span*Math.max(1,(portrait.matches?1:1.48)/aspect);
    Object.assign(camera,{left:-vertical*aspect/2,right:vertical*aspect/2,top:vertical/2,bottom:-vertical/2});
    camera.updateProjectionMatrix();
    camera.position.copy(eye);
    camera.lookAt(target);
  }
  function lost(event){event.preventDefault();onLoss();}
  canvas.addEventListener('webglcontextlost',lost);
  function dispose(){
    if(disposed)return;
    disposed=true;controller.abort();cancelAnimationFrame(frame);
    resize.disconnect();
    document.removeEventListener('visibilitychange',visibility);
    canvas.removeEventListener('webglcontextlost',lost);
    const geometries=new Set(),materials=new Set();
    release(scene,geometries,materials);
    for(const group of models.values())release(group,geometries,materials);
    const textures=new Set([...materials].flatMap(mat=>Object.values(mat).filter(value=>value?.isTexture)));
    for(const res of new Set([...resources,...geometries,...materials,...textures]))res.dispose();
    mortgages?.mesh.dispose();
    sun.shadow.dispose();
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  }
  try{
    const loader=new GLTFLoader();
    const paths=['harbor','pieces/die','developments','guard-cell','mortgage-sign',
      ...[...new Set(tokens)].map(token=>'pieces/'+TOKEN_MODELS[token])];
    const loaded=await Promise.allSettled(paths.map(async path=>{
      models.set(path,await loadModel(path,loader,controller.signal));
    }));
    for(const result of loaded)if(result.status==='rejected')throw result.reason;
    if(isCancelled())throw new Error('La pantalla ha cambiado.');
    for(const group of models.values())group.traverse(obj=>{
      if(!obj.isMesh)return;
      obj.castShadow=true;obj.receiveShadow=true;
      obj.material.side=THREE.FrontSide;
      if(obj.material.map)obj.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    });
    world.add(models.get('harbor'));
    guardCell=models.get('guard-cell');
    guardCell.position.copy(vector(GUARD_CENTER,.07));
    guardCell.visible=false;world.add(guardCell);
    works=createWorks(world,models.get('developments'),lots);
    mortgages=mortgageSigns(models.get('mortgage-sign').getObjectByName('mortgage-sign'),lots);
    world.add(mortgages.mesh,mortgages.moving);
    const dieModel=models.get('pieces/die').getObjectByName('die');
    for(let i=0;i<2;i++){
      const die=dieModel.clone();
      die.scale.setScalar(1.32);stageDice.add(die);dice.push(die);
    }
    stageDice.visible=false;
  }catch(error){dispose();throw error;}

  function syncPieces(){
    const seen=new Set();
    const now=serverNow(),positions=positionsDuringMotion(game,now);
    const players=game.players.map(player=>({...player,position:positions.get(player.id),detained:inGuard(player,game.motion,now)}));
    for(const player of players){
      seen.add(player.id);
      let model=pieces.get(player.id);
      if(!model){
        const name=TOKEN_MODELS[player.token];
        model=models.get('pieces/'+name).getObjectByName(name).clone();
        model.scale.setScalar(.86);world.add(model);pieces.set(player.id,model);
        const dot=new THREE.Mesh(dotGeometry,touchMaterial);
        dot.rotation.x=-Math.PI/2;dot.position.y=.03;world.add(dot);dots[player.token]=dot;
      }
      if(player.id!==animated){
        model.position.copy(player.detained?guardStop(guardSlot(player,players)):tokenStop(player,players,player.position));
        model.scale.setScalar(player.detained?.64:.86);
        model.visible=!player.bankrupt;
      }
      const shadow=dots[player.token];
      shadow.visible=model.visible;
      shadow.position.x=model.position.x;shadow.position.z=model.position.z;
    }
    for(const [key,obj] of pieces)if(!seen.has(key)){world.remove(obj);pieces.delete(key);}
    const occupied=players.filter(p=>p.detained).length;
    canvas.dataset.guardOccupants=String(occupied);
    guardCell.visible=occupied>0;
  }
  function syncEstates(){
    ownership.update(lots,game);
    const now=serverNow();
    const scheduled=reduced.matches?[]:(game.motion?.clips??[]).filter(clip=>clip.at+clip.duration>now);
    const locked=new Set([cue?.event,...queue,...scheduled].flatMap(event=>(event?.developments??[]).map(change=>change.tile)));
    works.sync(game,locked);
    for(const clip of scheduled)if(clip.type==='mortgage')locked.add(clip.tile);
    mortgages.update(game.deeds,locked);
    canvas.dataset.mortgageSigns=String(mortgages.mesh.count);
    renderer.shadowMap.needsUpdate=true;
  }
  function clearCues(){
    if(cue?.works)works.finish(cue.works);
    if(timedWorks)works.finish(timedWorks.changes);
    timedMortgage=null;mortgages.setPose(null,null);
    cue=null;timedWorks=null;queue=[];animated=null;delete canvas.dataset.works;delete canvas.dataset.workSites;onCue(null);
  }
  function update(next,instant=false){
    if(!next)return;
    const incoming=next.events.filter(e=>e.seq>lastSeq);
    const gap=lastSeq&&incoming[0]?.seq>lastSeq+1;
    game=next;
    if(instant||gap||document.hidden||reduced.matches||queue.length+incoming.length>18){
      clearCues();
    }else{
      const scheduled=new Set(next.motion?.clips.flatMap(clip=>clip.announcements??[clip.seq]));
      const useful=incoming.filter(e=>focusTypes.has(e.type)&&!scheduled.has(e.seq));
      if(next.motion?.until>serverNow()&&cue){
        if(cue.works)works.finish(cue.works);
        cue=null;animated=null;onCue(null);
      }
      queue.push(...useful);
      if(!cue&&queue.length&&!(next.motion?.until>serverNow()))startCue(performance.now());
    }
    lastSeq=next.events.at(-1)?.seq??lastSeq;
    syncPieces();syncEstates();
  }
  function startCue(now){
    const e=queue.shift();
    if(!e){cue=null;animated=null;onCue(null);return;}
    onCue(e);
    animated=e.actor??null;
    const person=game.players.find(p=>p.id===e.actor);
    const tile=e.tile??e.to??person?.position??0;
    const changes=e.developments?.length?works.start(e):null;
    const duration=changes?2700:750;
    cue={event:e,tile,start:now,duration,works:changes};
  }
  function drawStageDice(now){
    const {values,roll}=dicePresentation(game,now);
    const rolling=roll&&!reduced.matches&&roll.progress<DICE_SETTLED;
    stageDice.visible=Boolean(values||rolling);
    if(values)canvas.dataset.diceValues=values.join(',');
    else delete canvas.dataset.diceValues;
    if(!stageDice.visible)return;
    for(let i=0;i<dice.length;i++){
      const die=dice[i],value=rolling?roll.clip.dice[i]:values[i];
      const progress=rolling?roll.progress:1;
      const settle=easeMotion(Math.min(1,progress/DICE_SETTLED));
      const wobble=1-settle;
      die.position.set((i?1:-1)*(.73+.37*wobble),.56+Math.abs(Math.sin(progress*Math.PI*3))*wobble*1.38,.05);
      spinAngles.set(wobble*8.3,wobble*(i?-5.2:6.4),wobble*3.1);
      spin.setFromEuler(spinAngles);
      die.quaternion.copy(dieOrientations[value]).premultiply(spin);
    }
  }
  function animateTimeline(now){
    const next=frameOfMotion(game?.motion,now);
    const clip=next?.clip;
    const mortgage=!reduced.matches&&isMortgageMotion(clip)?clip:null;
    if(timedMortgage?.seq!==mortgage?.seq){
      timedMortgage=mortgage;
      if(!mortgage)mortgages.setPose(null,null);
      syncEstates();
    }
    if(mortgage){
      const pose=mortgage.type==='redeem'?mortgageLaunch(next.progress):mortgageDrop(next.progress);
      mortgages.setPose(mortgage.tile,pose);
      renderer.shadowMap.needsUpdate=true;
    }
    const event=next&&!next.waiting&&!reduced.matches&&next.clip.developments?.length?next.clip:null;
    if(timedWorks&&event?.seq!==timedWorks.event.seq){
      works.finish(timedWorks.changes);
      timedWorks=null;
      delete canvas.dataset.works;
      delete canvas.dataset.workSites;
      syncEstates();
      onCue(null);
    }
    if(event&&!timedWorks){
      timedWorks={event,changes:works.start(event)};
      canvas.dataset.works=timedWorks.changes.some(change=>change.hotel)?'hotel':event.type;
      canvas.dataset.workSites=String(timedWorks.changes.length);
      onCue(event);
    }
    if(timedWorks){
      works.step(timedWorks.changes,next.progress);
      renderer.shadowMap.needsUpdate=true;
    }
    if(!next){
      if(timedFrame){timedFrame=null;syncPieces();}
      delete canvas.dataset.motionTile;
      return;
    }
    if(next.clip.seq!==timedFrame?.clip.seq||next.waiting!==timedFrame?.waiting)syncPieces();
    timedFrame=next;
    const {from,to,fraction}=next;
    if(from===undefined||reduced.matches)delete canvas.dataset.motionTile;
    if(from!==undefined&&!reduced.matches){
      const model=pieces.get(clip.actor);
      if(!model)return;
      const person=game.players.find(p=>p.id===clip.actor);
      const slot=guardSlot(person,game.players);
      const entering=clip.type==='jail';
      const leaving=from===GUARD_TILE&&clip.from===GUARD_TILE&&game.motion.before?.some(p=>p.id===clip.actor&&p.jailed);
      if(!entering&&!leaving&&(from===GUARD_TILE||to===GUARD_TILE)){
        const arrives=to===GUARD_TILE;
        const route=guardRoutes.get(arrives?from:to)[slot];
        const progress=arrives?fraction:1-fraction;
        model.position.copy(route.getPoint(progress));
        const direction=route.getTangent(progress);
        const sign=arrives?1:-1;
        model.rotation.y=Math.atan2(sign*direction.z,-sign*direction.x);
      }else{
        const a=vector(from===GUARD_TILE?guardVisitPosition(slot):lots[from].stop,.065),b=vector(lots[to].stop,.065);
        if(entering||leaving){
          guardCell.visible=true;
          renderer.shadowMap.needsUpdate=true;
          (entering?b:a).copy(guardStop(slot));
          model.scale.setScalar(entering?.86-.22*fraction:.64+.22*fraction);
        }
        model.position.lerpVectors(a,b,fraction);
        if(a.distanceToSquared(b)>.01)model.rotation.y=Math.atan2(b.z-a.z,a.x-b.x);
      }
      canvas.dataset.motionTile=fraction>=1?to:from;
      model.position.y+=Math.sin(fraction*Math.PI)*(clip.type==='jail'?.55:.21);
    }
  }
  function animateCue(now){
    if(!cue)return;
    const {event:e}=cue;
    const t=clamp((now-cue.start)/cue.duration,0,1);
    const model=pieces.get(e.actor);
    if(cue.works){
      works.step(cue.works,t);
      renderer.shadowMap.needsUpdate=true;
    }
    if(model&&['buy','trade','build','win'].includes(e.type)){
      model.position.y=.065+Math.abs(Math.sin(t*Math.PI*2))*(1-t)*.48;
      model.rotation.z=Math.sin(t*Math.PI*3)*(1-t)*.12;
    }
    if(t>=1){
      if(cue.works)works.finish(cue.works);
      if(model)model.rotation.z=0;
      const person=game.players.find(p=>p.id===animated);
      if(person&&model)model.position.copy(person.jailed?guardStop(guardSlot(person,game.players)):tokenStop(person,game.players,person.position));
      animated=null;cue=null;
      startCue(now);
      syncPieces();
      syncEstates();
    }
  }
  function direct(){
    const player=game?.players.find(p=>p.id===game.turnId);
    const clip=timedFrame?.waiting||reduced.matches?null:timedFrame?.clip;
    const mortgage=isMortgageMotion(timedFrame?.clip)&&!timedFrame.waiting?timedFrame.clip:null;
    const interest=mortgage?.tile??clip?.tile??cue?.tile??game?.auction?.tile??player?.position??0;
    const lot=lots[interest];
    if(timedWorks||cue?.works||mortgage){
      const changes=timedWorks?.changes??cue?.works??[];
      const sites=mortgage?[lot.development]:changes.map(change=>lots[change.tile].development);
      const x=sites.reduce((sum,point)=>sum+point[0],0)/sites.length;
      const z=sites.reduce((sum,point)=>sum+point[1],0)/sites.length;
      const spread=Math.max(...sites.map(point=>Math.hypot(point[0]-x,point[1]-z)));
      const hotel=changes.some(change=>change.to===5&&change.from!==5);
      const elevated=Boolean(mortgage)||hotel;
      const across=hotel?1.8-2.85*(timedFrame?.progress??0):1.7;
      desire.target.set(x,elevated?.92:.52,z);
      desire.eye.copy(desire.target).add(new THREE.Vector3(-lot.inward[0]*5.5+lot.along[0]*across,hotel?2.45:3.35,-lot.inward[1]*5.5+lot.along[1]*across));
      desire.span=(elevated?4.65:3.65)+spread*1.65;return;
    }
    if(mode==='aerial'){
      desire.target.set(0,0,0);desire.eye.set(0,48,.03);desire.span=portrait.matches?MAP_WIDTH:42.2;return;
    }
    if(mode==='director'&&clip?.dice){
      desire.target.copy(stageDice.position);desire.target.y+=.48;
      desire.eye.copy(desire.target).add(new THREE.Vector3(1.8,9,5));
      desire.span=6.9;return;
    }
    const arrivingAtGuard=clip?.type==='move'&&clip.to===GUARD_TILE&&timedFrame.to===GUARD_TILE&&timedFrame.fraction>.55;
    if((!clip&&player?.position===GUARD_TILE)||arrivingAtGuard){
      desire.target.set(GUARD_CENTER[0],.75,GUARD_CENTER[1]+.90);
      desire.eye.copy(desire.target).add(new THREE.Vector3(-4.4,4.0,6.6));
      desire.span=5.8;return;
    }
    const focus=mode==='street'||(mode==='director'&&(clip||cue||['purchase','auction','debt'].includes(game?.phase)));
    if(focus){
      const follow=clip&&timedFrame?.from!==undefined&&pieces.get(clip.actor);
      let id=interest;
      if(follow){
        let nearest=Infinity;
        for(const lot of lots){
          const distance=(lot.stop[0]-follow.position.x)**2+(lot.stop[1]-follow.position.z)**2;
          if(distance<nearest){nearest=distance;id=lot.id;}
        }
      }
      const view=lots[id];
      desire.target.copy(follow?follow.position:vector(view.building,1.15));
      if(follow)desire.target.y+=.43;
      desire.eye.copy(desire.target).add(new THREE.Vector3(-view.inward[0]*9+view.along[0]*2.7,follow?7:4.9,-view.inward[1]*9+view.along[1]*2.7));
      desire.span=follow?8.5:7.7;return;
    }
    desire.target.set(0,.15,0);desire.eye.set(20,33,33);desire.span=portrait.matches?portraitOverview:38;
  }
  let simpleLighting=false;
  function reduceLightingCost(){
    if(simpleLighting)return;
    simpleLighting=true;
    renderer.shadowMap.enabled=false;
    const replacements=new Map();
    for(const group of [world,models.get('developments'),stageDice])group.traverse(obj=>{
      const original=obj.material;
      if(!original?.isMeshStandardMaterial)return;
      if(!replacements.has(original)){
        resources.add(original);
        const material=new THREE.MeshLambertMaterial({
          color:original.color,map:original.map,vertexColors:original.vertexColors,
          side:original.side,transparent:original.transparent,opacity:original.opacity,
        });
        replacements.set(original,material);
      }
      obj.material=replacements.get(original);
    });
  }
  function animate(now){
    if(disposed||document.hidden)return;
    frame=requestAnimationFrame(animate);
    const dt=lastTime?Math.min(90,now-lastTime):16;lastTime=now;
    const sharedNow=serverNow();
    drawStageDice(sharedNow);
    animateTimeline(sharedNow);
    if(!timedFrame){
      if(!cue&&queue.length){startCue(now);syncEstates();}
      animateCue(now);
    }
    direct();
    const rolling=timedFrame?.clip.dice&&!timedFrame?.waiting;
    const mix=reduced.matches?1:1-Math.exp(-dt/(rolling?115:260));
    target.lerp(desire.target,mix);eye.lerp(desire.eye,mix);span+=(desire.span-span)*mix;
    for(const player of game?.players||[]){
      const model=pieces.get(player.id);
      if(!model||!model.visible)continue;
      if(!reduced.matches&&player.id!==animated)model.rotation.z=Math.sin(now*.0016+player.token)*.025;
      const dot=dots[player.token];
      dot.position.x=model.position.x;dot.position.z=model.position.z;
    }
    const active=pieces.get(timedFrame?.clip.actor||cue?.event.actor||game?.turnId);
    halo.visible=!!active?.visible&&!rolling;
    if(active){
      halo.position.set(active.position.x,.042,active.position.z);
      halo.scale.setScalar(reduced.matches?1:1+.055*Math.sin(now*.0042));
    }
    project();renderer.render(scene,camera);
    if(!windowStart)windowStart=now;
    windowFrames++;
    if(now-windowStart>2200){
      const fps=windowFrames*1000/(now-windowStart);
      if(fps<24)reduceLightingCost();
      if(fps<29&&quality>.61){
        quality=Math.max(.60,quality*.82);
        renderer.setPixelRatio(Math.min(quality,1920/Math.max(width,height)));
      }
      canvas.dataset.fps=String(Math.round(fps));
      windowFrames=0;windowStart=now;
    }
  }
  function visibility(){
    cancelAnimationFrame(frame);
    if(document.hidden)return;
    clearCues();
    if(game){syncPieces();syncEstates();}
    lastTime=0;windowStart=0;windowFrames=0;frame=requestAnimationFrame(animate);
  }
  document.addEventListener('visibilitychange',visibility);
  visibility();
  return {update,dispose,setCamera(value){mode=value;}};
}

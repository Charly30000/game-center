import * as THREE from 'three';

const names=[null,'development-1','development-2','development-3','development-4','development-hotel'];
const smooth=t=>t*t*(3-2*t);
const portion=(time,from,to)=>THREE.MathUtils.clamp((time-from)/(to-from),0,1);

export function createWorks(world,kit,lots){
  const buildings=new Map();
  const effects=new THREE.Group();
  const dust=new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(.12,0),new THREE.MeshBasicMaterial({color:0xe5cd9d}),
    12,
  );
  dust.frustumCulled=false;
  const warning=new THREE.Mesh(
    new THREE.RingGeometry(.92,1.08,20),new THREE.MeshBasicMaterial({color:0xf9bc4d,side:THREE.DoubleSide}),
  );
  warning.rotation.x=-Math.PI/2;
  warning.scale.set(1.27,.53,1);
  warning.position.y=.04;
  const hotelRing=new THREE.Mesh(
    new THREE.RingGeometry(.8,.87,40),
    new THREE.MeshBasicMaterial({color:0xffe185,side:THREE.DoubleSide}),
  );
  hotelRing.rotation.x=-Math.PI/2;
  const hotelLights=new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(.075,0),
    new THREE.MeshBasicMaterial({color:0xffd56a}),
    16,
  );
  hotelLights.frustumCulled=false;
  effects.add(dust,warning,hotelRing,hotelLights);
  effects.visible=false;
  world.add(effects);
  const transform=new THREE.Object3D();

  function put(tile,level){
    const previous=buildings.get(tile);
    if(previous?.level===level)return previous.mesh;
    if(previous)world.remove(previous.mesh);
    buildings.delete(tile);
    if(!level)return;
    const plot=lots[tile], mesh=kit.getObjectByName(names[level]).clone();
    mesh.position.set(plot.development[0],.174,plot.development[1]);
    mesh.rotation.y=-Math.atan2(plot.along[1],plot.along[0]);
    world.add(mesh);
    buildings.set(tile,{level,mesh});
    return mesh;
  }

  function sync(game,locked){
    for(const lot of lots)if(!locked.has(lot.id))put(lot.id,game.deeds[lot.id]?.level||0);
  }

  function start(event){
    const changes=event.developments.map(change=>{
      const old=put(change.tile,change.from);
      const incoming=change.to ? kit.getObjectByName(names[change.to]).clone() : null;
      if(incoming){
        const lot=lots[change.tile];
        incoming.position.set(lot.development[0],.174,lot.development[1]);
        incoming.rotation.y=-Math.atan2(lot.along[1],lot.along[0]);
        incoming.visible=false;
        world.add(incoming);
      }
      return {...change,old,incoming,hotel:change.to===5&&change.from!==5};
    });
    const lot=lots[event.tile??changes[0].tile];
    effects.position.set(lot.development[0],.18,lot.development[1]);
    effects.rotation.y=-Math.atan2(lot.along[1],lot.along[0]);
    effects.visible=true;
    dust.visible=false;
    warning.visible=!changes.some(change=>change.hotel);
    hotelRing.visible=hotelLights.visible=false;
    return changes;
  }

  function step(changes,time){
    const revealTogether=changes.length>1&&changes.some(change=>change.from>0);
    for(const {old,incoming,from,to,hotel} of changes){
      if(hotel){
        if(old){
          const merge=smooth(portion(time,.06,.40));
          old.visible=merge<1;
          old.scale.set(1-.55*merge,Math.max(.02,1-merge),1-.4*merge);
        }
        const rise=smooth(portion(time,.33,.79));
        incoming.visible=rise>0;
        incoming.position.y=.174-.7*(1-rise);
        incoming.scale.set(.84+.16*rise,Math.max(.02,rise),.84+.16*rise);
        continue;
      }
      const pull=portion(time,.19,.52);
      if(old){
        old.visible=pull<1;
        old.scale.y=Math.max(.02,1-smooth(pull));
        if(to<from)old.rotation.z=Math.sin(pull*Math.PI*4)*.095*pull;
      }
      const raise=portion(time,from===0&&!revealTogether?.23:.48,.82);
      if(incoming){
        incoming.visible=raise>0;
        incoming.scale.set(1,Math.max(.025,smooth(raise)),1);
      }
    }
    if(changes.some(change=>change.hotel)){
      const progress=portion(time,.27,.91);
      hotelRing.visible=hotelLights.visible=progress>0&&progress<1;
      hotelRing.position.y=.09+1.25*smooth(progress);
      hotelRing.scale.setScalar(1.45-.48*progress);
      for(let i=0;i<hotelLights.count;i++){
        const angle=i/hotelLights.count*Math.PI*2+progress*4;
        const distance=.65+.65*progress;
        transform.position.set(Math.cos(angle)*distance,hotelRing.position.y+Math.sin(angle*2)*.27,Math.sin(angle)*distance*.64);
        transform.rotation.set(progress*5,angle,progress*3);
        transform.scale.setScalar(.85+Math.sin(progress*Math.PI)*.65);
        transform.updateMatrix();
        hotelLights.setMatrixAt(i,transform.matrix);
      }
      hotelLights.instanceMatrix.needsUpdate=true;
    }
    const progress=portion(time,.35,.91);
    dust.visible=progress>0&&progress<1;
    if(dust.visible){
      for(let i=0;i<dust.count;i++){
        const angle=i/dust.count*Math.PI*2;
        const distance=.18+progress*(.7+(i%3)*.14);
        const scale=(1-progress)*(1+Math.sin(progress*2.6))*(.85+(i%2)*.28);
        transform.position.set(Math.cos(angle)*distance,.03+Math.sin(progress*Math.PI)*(.21+i%3*.09),Math.sin(angle)*distance*.50);
        transform.rotation.set(progress*3,angle,progress*2);
        transform.scale.setScalar(scale);
        transform.updateMatrix();
        dust.setMatrixAt(i,transform.matrix);
      }
      dust.instanceMatrix.needsUpdate=true;
    }
  }

  function finish(changes){
    for(const {tile,to,old,incoming} of changes){
      if(old){
        old.scale.set(1,1,1);
        old.rotation.z=0;
        old.visible=true;
      }
      if(incoming)world.remove(incoming);
      put(tile,to);
    }
    effects.visible=false;
  }

  return {sync,start,step,finish};
}

import {tableLayout} from './table-layout.js';

export function rotatePoint(point,rotation=0){
  const cos=Math.cos(rotation),sin=Math.sin(rotation);
  return {x:point.x*cos-point.z*sin,z:point.x*sin+point.z*cos};
}
export function fitBoard(chain,width,height,{rotation=0,targets=[],maxUnit=90,padding=32}={}){
  const items=[...tableLayout(chain),...targets];
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const item of items){
    const center=rotatePoint(item,rotation),cos=Math.abs(Math.cos(rotation)),sin=Math.abs(Math.sin(rotation));
    const halfX=cos*item.halfX+sin*item.halfZ,halfZ=sin*item.halfX+cos*item.halfZ;
    minX=Math.min(minX,center.x-halfX);maxX=Math.max(maxX,center.x+halfX);
    minZ=Math.min(minZ,center.z-halfZ);maxZ=Math.max(maxZ,center.z+halfZ);
  }
  if(!items.length){minX=-1;maxX=1;minZ=-1;maxZ=1;}
  // La escala lógica reserva más filas en el tapete. Se conserva el tamaño
  // inicial de pantalla y se aleja la cámara solo por los límites ocupados.
  const cameraScale=(items[0]?.scale??.72)/.72;
  const spanX=Math.max(2.5*cameraScale,maxX-minX),spanZ=Math.max(2.5*cameraScale,maxZ-minZ);
  const unit=Math.max(.1,Math.min(maxUnit/cameraScale,Math.max(1,width-padding*2)/spanX,Math.max(1,height-padding*2)/spanZ));
  return {width,height,rotation,unit,centerX:(minX+maxX)/2,centerZ:(minZ+maxZ)/2,spanX,spanZ};
}
export function projectPoint(view,point){
  const rotated=rotatePoint(point,view.rotation);
  return {x:view.width/2+(rotated.x-view.centerX)*view.unit,y:view.height/2+(rotated.z-view.centerZ)*view.unit};
}
export function nearestTarget(targets,point,maxDistance){
  let best=null,distance=maxDistance;
  for(const target of targets){const next=Math.hypot(point.x-target.x,point.y-target.y);if(next<=distance){best=target;distance=next;}}
  return best;
}

export function flightProgress(flight,now){return flight?Math.min(1,Math.max(0,(now-flight.at)/520)):1;}
export function flightPoint(view,target,flight,now){
  const progress=flightProgress(flight,now),ease=1-(1-progress)**3;
  if(progress===1)return {x:target.x,z:target.z,height:0,progress};
  const from={x:view.centerX+(flight.from.x-.5)*view.width/view.unit,z:view.centerZ+(flight.from.y-.5)*view.height/view.unit};
  return {x:from.x+(target.x-from.x)*ease,z:from.z+(target.z-from.z)*ease,height:Math.sin(progress*Math.PI)*.9,progress};
}

import {Vector3} from 'three';

// Encuadra el volumen proyectado, independientemente de la proporción del espacio móvil.
export function frameCards(camera,bounds,aspect){
  if(bounds.isEmpty()||aspect<=0)return;
  camera.lookAt(bounds.getCenter(new Vector3()));camera.updateMatrixWorld(true);
  let halfWidth=0,halfHeight=0;
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    const point=new Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    halfWidth=Math.max(halfWidth,Math.abs(point.x));halfHeight=Math.max(halfHeight,Math.abs(point.y));
  }
  const half=Math.max(halfHeight,halfWidth/aspect)/.88;
  camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
}

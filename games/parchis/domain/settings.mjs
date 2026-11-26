import {requireThat} from './errors.mjs';
export const defaults=Object.freeze({board:4,theme:'classic',teams:false,autoRoll:false,tvFollowMovement:true,finishFirst:true,finishLast:false,startOutside:false,counterclockwise:true,exitLastOnly:true,exitCaptureBonus:true,doubleFirst:false,doubleAllHome:false,doubleAlways:false,optionalFive:false,emptyHomeSix:12,pieces:4,mustStopSafe:false,jumpUnsafe:true,mixedBarrier:false,laneBridges:false,stopTwelveAfterGoal:false,threeSixes:'last-die',protectLastSafe:true});
export function validateFinishSettings(settings){
  requireThat(typeof settings.finishFirst==='boolean'&&typeof settings.finishLast==='boolean'&&settings.finishFirst!==settings.finishLast,'Elige una sola condición de finalización.');
}
export function updateSettings(current,changes){
  const next={...current};
  for(const [key,value] of Object.entries(changes)){
    requireThat(Object.hasOwn(defaults,key),'Configuración desconocida.');
    if(typeof defaults[key]==='boolean')requireThat(typeof value==='boolean','Opción inválida.');
    else if(key==='board')requireThat([3,4,5,6].includes(value),'Elige un tablero de 3 a 6 colores.');
    else if(key==='pieces')requireThat(Number.isInteger(value)&&value>=1&&value<=8,'Elige de 1 a 8 fichas.');
    else if(key==='emptyHomeSix')requireThat([6,7,12].includes(value),'El seis debe contar 6, 7 o 12.');
    else if(key==='theme')requireThat(['classic','garden','night','halloween','christmas'].includes(value),'Tema desconocido.');
    else if(key==='threeSixes')requireThat(['last-die','skip','continue'].includes(value),'Penalización desconocida.');
    next[key]=value;
  }
  if(Object.hasOwn(changes,'finishFirst')&&!Object.hasOwn(changes,'finishLast'))next.finishLast=!next.finishFirst;
  if(Object.hasOwn(changes,'finishLast')&&!Object.hasOwn(changes,'finishFirst'))next.finishFirst=!next.finishLast;
  validateFinishSettings(next);
  return next;
}


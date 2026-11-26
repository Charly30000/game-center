// Keep house avatars large in both preparation and play, including six-colour boards.
export const homeAvatarSize=home=>Math.min(112,Math.max(88,home.radius*1.5));
let clipSequence=0;
export function createAvatarClip(){
  const id=`parchis-avatar-${++clipSequence}`;
  return {id,markup:`<defs><clipPath id="${id}" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath></defs>`};
}

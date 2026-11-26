const key='parchis.playerFollowMovement';
export function createPlayerCameraSettings(storage){
  let follow=true;
  try{storage=storage??globalThis.localStorage;follow=storage?.getItem(key)!=='false';}catch{}
  return {get follow(){return follow;},setFollow(value){follow=Boolean(value);try{storage?.setItem(key,String(follow));}catch{}}};
}

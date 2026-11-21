// Coordenadas de presentación: el orden y la dirección siguen perteneciendo al servidor.
export function seatPositions(count,anchorIndex=-1){
  const anchored=anchorIndex>=0&&anchorIndex<count,start=anchored?Math.PI/2-anchorIndex*Math.PI*2/count:-Math.PI/2;
  return Array.from({length:count},(_,index)=>{
    const angle=start+index*Math.PI*2/count;
    return {x:50+(anchored?38:43)*Math.cos(angle),y:50+(anchored?39:41)*Math.sin(angle)};
  });
}
export const insideRect=(point,rect)=>point.x>=rect.left&&point.x<=rect.right&&point.y>=rect.top&&point.y<=rect.bottom;
export const centerOf=rect=>({x:rect.left+rect.width/2,y:rect.top+rect.height/2});

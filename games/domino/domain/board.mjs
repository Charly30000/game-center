// El servidor fija cada colocación una vez. Los brazos nunca recolocan fichas previas.
export const BOARD={width:19.1,height:15.7,scale:.3};
export const RUN_LENGTH=5;
const LENGTH=1.8,WIDTH=.9,half=WIDTH/2;
const extent=(axis,direction)=>Math.abs(axis.x*direction.x+axis.z*direction.z)*LENGTH/2+Math.abs(axis.z*direction.x-axis.x*direction.z)*half;
export function createBoard(){return {left:null,right:null,count:0};}
export function placeOnBoard(board,tile,side){
  const double=tile.a===tile.b;
  if(board.count===0){
    const axis=double?{x:0,z:1}:{x:1,z:0};
    const previous={double,axis,port:{x:0,z:0}};
    board.left={horizontal:-1,vertical:-1,direction:{x:-1,z:0},run:0,turning:false,nextRow:0,previous:{...previous,port:{x:double?0:-half,z:0}}};
    board.right={horizontal:1,vertical:1,direction:{x:1,z:0},run:0,turning:false,nextRow:0,previous:{...previous,port:{x:double?0:half,z:0}}};
    board.count++;
    return {x:0,z:0,angle:double?Math.PI/2:0,scale:BOARD.scale,halfX:extent(axis,{x:1,z:0})*BOARD.scale,halfZ:extent(axis,{x:0,z:1})*BOARD.scale,order:0};
  }
  const arm=board[side],previous=arm.previous;
  if(arm.turning&&(previous.port.z-arm.nextRow)*arm.vertical>=-1e-9){arm.direction={x:arm.horizontal,z:0};arm.turning=false;arm.run=0;}
  const candidate=direction=>{
    const axis=double?{x:-direction.z,z:direction.x}:direction;
    const support=previous.double?extent(previous.axis,direction):half;
    const inlet={x:previous.port.x+(support+half)*direction.x,z:previous.port.z+(support+half)*direction.z};
    return {double,axis,x:inlet.x+(double?0:half)*direction.x,z:inlet.z+(double?0:half)*direction.z,
      port:{x:inlet.x+(double?0:WIDTH)*direction.x,z:inlet.z+(double?0:WIDTH)*direction.z}};
  };
  let item=candidate(arm.direction);
  const limit=(BOARD.width/2-.65)/BOARD.scale;
  if(!arm.turning&&((previous.port.z===0&&board.count>=RUN_LENGTH)||arm.run>=RUN_LENGTH||item.x+extent(item.axis,{x:1,z:0})>limit||item.x-extent(item.axis,{x:1,z:0})< -limit)){
    arm.direction={x:0,z:arm.vertical};arm.horizontal*=-1;arm.turning=true;
    arm.nextRow=previous.port.z+arm.vertical*1.8;item=candidate(arm.direction);
  }
  arm.previous=item;
  if(!arm.turning)arm.run++;
  const incoming=side==='left'?tile.right:tile.left;
  const angle=Math.atan2(item.axis.z,item.axis.x)+(!double&&incoming!==Math.min(tile.a,tile.b)?Math.PI:0);
  return {x:item.x*BOARD.scale,z:item.z*BOARD.scale,angle,scale:BOARD.scale,
    halfX:extent(item.axis,{x:1,z:0})*BOARD.scale,halfZ:extent(item.axis,{x:0,z:1})*BOARD.scale,order:board.count++};
}

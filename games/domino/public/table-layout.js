// Dimensiones comunes a modelos, imágenes y comprobaciones geométricas.
export const MAT={width:19.1,height:15.7};
export const TILE={length:1.8,width:.9};
export function tableLayout(chain){return chain.map(tile=>({...tile,...tile.placement}));}

export function stockLayout(count,width,height){
  let best={size:0,columns:1,rows:count};
  for(let columns=1;columns<=Math.max(1,Math.min(count,Math.floor(width/44)));columns++){
    const rows=Math.ceil(count/columns),size=Math.min(64,(width-12-(columns-1)*8)/columns,(height-12-(rows-1)*8)/(rows*2));
    if(size>best.size)best={size,columns,rows};
  }
  const {size,columns,rows}=best,pitchX=width/columns,pitchY=height/Math.max(1,rows);
  return {tiles:Array.from({length:count},(_,index)=>({x:(index%columns+.5)*pitchX,y:(Math.floor(index/columns)+.5)*pitchY,width:size,height:size*2}))};
}

// Una sola fuente en píxeles para el dibujo y las zonas táctiles de la mano.
export function handLayout(count,width,height) {
  // Dos filas para una mano normal; con muchas fichas se busca la cuadrícula
  // que mejor aprovecha el área, incluyendo etiqueta y zona de pulsación.
  let best={size:0,columns:1,rows:1};
  for(let rows=count>4?2:1;rows<=Math.max(1,count);rows++){
    const columns=Math.max(1,Math.ceil(count/rows));
    const size=Math.min(34,(width-16-columns*10)/columns,(height-8-rows*30)/(rows*2));
    if(size>best.size)best={size,columns,rows};
  }
  const {columns,rows}=best,size=Math.max(1,best.size),pitch=size+10,rowHeight=size*2+30;
  return {offset:0,maxOffset:0,pitch,columns,rows,tiles:Array.from({length:count},(_,index)=>{
    const row=Math.floor(index/columns),inRow=Math.min(columns,count-row*columns);
    return {x:(width-inRow*pitch)/2+(index%columns+.5)*pitch,y:(height-rows*rowHeight)/2+row*rowHeight+6+size,width:size,height:size*2};
  })};
}

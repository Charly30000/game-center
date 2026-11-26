export function pieceLayout(pieces,settings,layout){
  const groups=new Map(),positions=new Map();
  for(const p of pieces){if(!groups.has(p.cell))groups.set(p.cell,[]);groups.get(p.cell).push(p);}
  for(const [cell,group] of groups){
    const center=layout.points.get(cell),tile=layout.cells.find(c=>c.id===cell),home=layout.homes.find(h=>h.seat===group[0].seat);
    const radius=tile?Math.min(17,(tile.width-3)/2):cell.startsWith('h')?Math.min(17,home.radius*.55*Math.sin(Math.PI/Math.max(2,settings.pieces))):13;
    const angle=((tile?.angle||0)+90)*Math.PI/180;
    group.sort((a,b)=>a.index-b.index||a.owner.localeCompare(b.owner)).forEach((p,index)=>{
      let x=center.x,y=center.y;
      if(group.length===2){const offset=(index===0?-1:1)*(radius+2);x+=Math.cos(angle)*offset;y+=Math.sin(angle)*offset;}
      else if(group.length>2){const a=index*2*Math.PI/group.length;x+=Math.cos(a)*(radius*2);y+=Math.sin(a)*(radius*2);}
      positions.set(p.id,{x,y,radius});
    });
  }
  return positions;
}

export const colors=['#edb62f','#3c86d8','#ef6464','#35a981','#a777d6','#ec8d43'];
const polar=(angle,r)=>({x:500+Math.cos(angle)*r,y:500+Math.sin(angle)*r});
export function boardLayout(settings){
  const points=new Map(),cells=[],homes=[],goals=[],mod=n=>(n%(settings.board*17)+settings.board*17)%(settings.board*17);
  const laneWidth=settings.board>=5?84:100,halfWidth=laneWidth*1.5,inner=halfWidth/Math.tan(Math.PI/settings.board),step=(475-inner)/8;
  const arm=(sector,u,v)=>{const angle=Math.PI/2-sector*2*Math.PI/settings.board;return {x:500+Math.cos(angle)*u+Math.sin(angle)*v,y:500+Math.sin(angle)*u-Math.cos(angle)*v,angle:angle*180/Math.PI};};
  for(let sector=0;sector<settings.board;sector++)for(let j=0;j<17;j++){
    const physical=sector*17+j,logical=mod(settings.counterclockwise?physical-1:25-physical);
    const u=inner+step/2+(j<8?j:j===8?7:16-j)*step,v=j<8?-laneWidth:j===8?0:laneWidth;
    const point=arm(sector,u,v),seat=settings.counterclockwise?sector:(settings.board-sector)%settings.board,id=`t${logical}`;
    points.set(id,point);cells.push({id,...point,width:step,height:laneWidth,safe:[3,8,13].includes(j),exit:j===13,seat,number:mod(logical-8)+1});
  }
  for(let seat=0;seat<settings.board;seat++){
    const sector=settings.counterclockwise?seat:(settings.board-seat)%settings.board;
    for(let j=0;j<7;j++){const point=arm(sector,inner+step/2+(6-j)*step,0);points.set(`l${seat}-${j}`,point);cells.push({id:`l${seat}-${j}`,...point,width:step,height:laneWidth,seat,lane:true});}
    points.set(`g${seat}`,arm(sector,inner*.55,0));goals.push({seat,vertices:[{x:500,y:500},arm(sector,inner,-halfWidth),arm(sector,inner,halfWidth)]});
    const radius=settings.board===4?438:settings.board===3?330:410,homeRadius=settings.board===4?125:settings.board===3?130:settings.board===5?72:52;
    const home=polar(Math.PI/2-(sector+.5)*2*Math.PI/settings.board,radius);homes.push({seat,...home,radius:homeRadius});
    for(let j=0;j<settings.pieces;j++){const angle=j*2*Math.PI/settings.pieces,point={x:home.x+Math.cos(angle)*homeRadius*.7,y:home.y+Math.sin(angle)*homeRadius*.7};points.set(`h${seat}-${j}`,point);}
  }
  const scale=.94,homeScale=.86,position=(p,s=scale)=>({x:500+(p.x-500)*s,y:500+(p.y-500)*s});
  for(const [id,p] of points)points.set(id,{...p,...position(p,id.startsWith('h')?homeScale:scale)});
  for(const c of cells)Object.assign(c,position(c),{width:c.width*scale,height:c.height*scale});
  for(const h of homes)Object.assign(h,position(h,homeScale),{radius:h.radius*homeScale});
  for(const g of goals)g.vertices=g.vertices.map(p=>position(p));
  return {points,cells,homes,goals};
}

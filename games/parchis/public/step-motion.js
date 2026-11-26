const clamp=value=>Math.max(0,Math.min(1,value));
const ease=value=>{const t=clamp(value);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;

export function sampleStep(track,route,elapsed,stepDuration){
  if(track.motion==='direct')return {...sampleCapture(route[0],route.at(-1),elapsed,track.offset,track.duration),lift:0,scale:1};
  const local=elapsed-track.offset,last=route.at(-1);
  if(local<=0)return {...route[0],lift:0,scale:1};
  if(local>=track.duration)return {...last,lift:0,scale:1};
  const index=Math.min(route.length-2,Math.floor(local/stepDuration)),progress=clamp((local-index*stepDuration)/stepDuration/.76),t=ease(progress),lift=Math.sin(Math.PI*progress);
  return {x:mix(route[index].x,route[index+1].x,t),y:mix(route[index].y,route[index+1].y,t),lift:20*lift,scale:1+.14*lift};
}

export function sampleCapture(start,end,elapsed,arrival,duration){
  const t=clamp((elapsed-arrival)/duration);
  return {x:mix(start.x,end.x,t),y:mix(start.y,end.y,t)};
}

export function movementCamera(movement,routes,poses,elapsed,captureRoutes=[]){
  if(elapsed>=movement.duration)return null;
  const zoom=2.35,first=routes[0][0];
  if(elapsed<movement.leadIn){const t=ease(elapsed/movement.leadIn);return {x:mix(500,first.x,t),y:mix(500,first.y,t),zoom:mix(1,zoom,t)};}
  const returnAt=movement.returnAt??movement.arrivalAt;
  function captureView(index,time){
    const track=movement.tracks[index],paths=captureRoutes[index];if(!paths?.length)return {...routes[index].at(-1),zoom};
    const points=paths.map(path=>sampleCapture(path.start,path.end,time,track.offset+track.duration,movement.captureDuration||600)),xs=points.map(p=>p.x),ys=points.map(p=>p.y),spread=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
    return {x:xs.reduce((sum,x)=>sum+x,0)/xs.length,y:ys.reduce((sum,y)=>sum+y,0)/ys.length,zoom:Math.max(1,Math.min(zoom,700/(spread+180)))};
  }
  if(elapsed>=returnAt){const end=captureView(movement.tracks.length-1,returnAt),t=ease((elapsed-returnAt)/movement.returnDuration);return {x:mix(end.x,500,t),y:mix(end.y,500,t),zoom:mix(end.zoom,1,t)};}
  let index=movement.tracks.findIndex(track=>elapsed<track.offset+track.duration+(track.captures.length?(movement.captureDuration||600):0));index=index<0?movement.tracks.length-1:index;
  const pose=poses[index],track=movement.tracks[index];
  if(index>0&&elapsed<track.offset){const start=captureView(index-1,elapsed),end=routes[index][0],t=ease((elapsed-track.offset+movement.leadIn)/movement.leadIn);return {x:mix(start.x,end.x,t),y:mix(start.y,end.y,t),zoom:mix(start.zoom,zoom,t)};}
  if(track.captures.length&&elapsed>=track.offset+track.duration)return captureView(index,elapsed);
  return {x:pose.x,y:pose.y,zoom};
}

export function createStepMotion(board,onCameraFrame=()=>{}){
  let frame=null,following=false;
  function pause(){if(frame!==null)cancelAnimationFrame(frame);frame=null;}
  function resetCamera(){if(following)onCameraFrame(null);following=false;}
  return {render({movement,layout,positions,beforePositions,now,follow,reduced}){
    pause();if(following&&!follow)resetCamera();
    if(reduced||movement?.style!=='step'||now>=movement.startedAt+movement.duration){resetCamera();return;}
    following=follow;
    const routes=movement.tracks.map(track=>{
      const route=[beforePositions.get(track.pieceId)||layout.points.get(track.fromCell),...track.path.map(cell=>layout.points.get(cell))];
      route[route.length-1]=positions.get(track.pieceId);return route;
    }),captureRoutes=movement.tracks.map(track=>track.captures.map(id=>({start:beforePositions.get(id),end:positions.get(id)}))),nodes=new Map([...board.querySelectorAll('[data-piece]')].map(node=>[node.dataset.piece,node])),origin=performance.now();
    function draw(){
      frame=null;const elapsed=Math.max(0,now+performance.now()-origin-movement.startedAt),poses=movement.tracks.map((track,i)=>sampleStep(track,routes[i],elapsed,movement.stepDuration));
      movement.tracks.forEach((track,i)=>{
        const node=nodes.get(track.pieceId);if(!node)return;const pose=poses[i],disc=node.querySelector('.counter-disc'),shadow=node.querySelector('.counter-shadow');
        node.setAttribute('transform',`translate(${pose.x} ${pose.y})`);disc.setAttribute('transform',`translate(0 ${-pose.lift}) scale(${pose.scale})`);shadow.style.opacity=String(1-pose.lift/40);shadow.setAttribute('transform',`scale(${1+pose.lift/65} ${1-pose.lift/150})`);
      });
      for(const track of movement.tracks)for(const id of track.captures){const node=nodes.get(id),start=beforePositions.get(id),end=positions.get(id);if(node&&start&&end){const pose=sampleCapture(start,end,elapsed,track.offset+track.duration,movement.captureDuration||600);node.setAttribute('transform',`translate(${pose.x} ${pose.y})`);}}
      if(follow)onCameraFrame(movementCamera(movement,routes,poses,elapsed,captureRoutes));
      if(elapsed<movement.duration)frame=requestAnimationFrame(draw);else resetCamera();
    }
    draw();
  },pause,dispose(){pause();resetCamera();}};
}

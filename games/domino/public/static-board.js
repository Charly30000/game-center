import {tableLayout} from './table-layout.js';
import {fitBoard,projectPoint,rotatePoint,flightPoint,flightProgress} from './board-view.js';

export class StaticBoard{
  constructor(host,{onView=()=>{}}={}){
    this.host=host;this.onView=onView;this.node=document.createElement('div');this.node.className='static-board';host.prepend(this.node);
    this.image=document.createElement('img');this.image.className='table-picture';this.image.src='./assets/models/table-2d.png';this.image.alt='Mesa con tapete';this.node.append(this.image);this.tiles=new Map();
    this.observer=new ResizeObserver(()=>this.draw());this.observer.observe(host);this.data=[];
  }
  update(chain,options={}){
    if(options.flight&&options.flight.key!==this.flightKey){this.flightKey=options.flight.key;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)this.flight={...options.flight,at:performance.now()};}
    this.data=chain;this.options=options;this.draw();
  }
  project(point){return this.view?projectPoint(this.view,point):null;}
  reset(){this.draw();}
  draw(){
    const width=this.host.clientWidth,height=this.host.clientHeight;if(!width||!height)return;
    this.view=fitBoard(this.data,width,height,{targets:this.options?.targets,maxUnit:105});const view=this.view;
    const origin=projectPoint(view,{x:-10.5,z:-8.75});
    Object.assign(this.image.style,{left:`${origin.x}px`,top:`${origin.y}px`,width:`${21*view.unit}px`,height:`${17.5*view.unit}px`});
    const ids=new Set(this.data.map(tile=>tile.id));for(const [id,node]of this.tiles)if(!ids.has(id)){node.remove();this.tiles.delete(id);}
    for(const tile of tableLayout(this.data)){
      const a=Math.min(tile.a,tile.b),b=Math.max(tile.a,tile.b),atlas=a*7-a*(a-1)/2+b-a;
      const moving=tile.id===this.flight?.tileId&&flightProgress(this.flight,performance.now())<1;
      const travel=moving?flightPoint(view,rotatePoint(tile),this.flight,performance.now()):null;
      const p=projectPoint(view,travel||tile);
      let node=this.tiles.get(tile.id);if(!node){node=document.createElement('span');node.className='static-tile';node.setAttribute('role','img');this.node.append(node);this.tiles.set(tile.id,node);}
      node.setAttribute('aria-label',`Ficha ${tile.left} y ${tile.right}`);
      Object.assign(node.style,{left:`${p.x}px`,top:`${p.y}px`,width:`${2.3*tile.scale*view.unit}px`,height:`${1.4375*tile.scale*(.9/.84)*view.unit}px`,transform:`translate(-50%,-50%) rotate(${tile.angle*180/Math.PI}deg)`,backgroundPosition:`${atlas%7/6*100}% ${Math.floor(atlas/7)/3*100}%`});
    }
    this.onView();cancelAnimationFrame(this.frame);
    if(flightProgress(this.flight,performance.now())<1){this.host.dataset.placementAnimation=this.flight.key;this.frame=requestAnimationFrame(()=>this.draw());}
    else delete this.host.dataset.placementAnimation;
  }
  dispose(){cancelAnimationFrame(this.frame);this.observer.disconnect();this.node.remove();}
}

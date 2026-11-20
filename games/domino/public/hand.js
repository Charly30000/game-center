import {towardsBoard} from './hand-gesture.js';
import {DominoScene} from './scene.js';
import {handLayout} from './table-layout.js';

export class DominoHand {
  constructor(host,{onSelect,onError,onDragStart=()=>{},onDragMove=()=>{},onDrop=()=>{},onDragEnd=()=>{},getBoardRect=()=>null}){
    this.getBoardRect=getBoardRect;this.host=host;this.onSelect=onSelect;this.onDragStart=onDragStart;this.onDragMove=onDragMove;this.onDrop=onDrop;this.onDragEnd=onDragEnd;this.order=[];this.data=[];this.buttons=new Map();
    host.classList.add('hand-view');host.tabIndex=0;
    host.setAttribute('aria-label','Tus fichas, todas visibles. Mantén pulsado para ordenar.');
    this.targets=host.querySelector('.tile-targets');
    try{this.scene=new DominoScene(host,{rack:true,onError});}catch(error){onError(new Error('Este navegador necesita WebGL para mostrar tus fichas 3D.'));}
    host.onpointerdown=event=>this.begin(event);
    host.onpointermove=event=>this.move(event);
    host.onpointerup=event=>this.end(event);
    host.onpointercancel=()=>this.cancel();
    host.onclick=event=>{if(event.detail===0){const id=event.target.closest('[data-tile]')?.dataset.tile;if(id)this.onSelect(id);}};
    host.onkeydown=event=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
      event.preventDefault();event.stopPropagation();
      const layout=this.layout();
      const current=this.order.indexOf(document.activeElement.dataset.tile),step=event.key==='ArrowUp'?-layout.columns:event.key==='ArrowDown'?layout.columns:event.key==='ArrowLeft'?-1:1;
      const index=event.key==='Home'?0:event.key==='End'?this.order.length-1:Math.max(0,Math.min(this.order.length-1,Math.max(0,current)+step));
      this.buttons.get(this.order[index])?.focus({preventScroll:true});
    };
    this.observer=new ResizeObserver(()=>this.paint());this.observer.observe(host);
  }
  update(data,options={}){
    const ids=data.map(tile=>tile.id),changed=ids.length!==this.order.length||this.order.some(id=>!ids.includes(id));
    if(this.drag&&changed)this.cancel();
    this.order=this.order.filter(id=>ids.includes(id));this.order.push(...ids.filter(id=>!this.order.includes(id)));
    const byId=new Map(data.map(tile=>[tile.id,tile]));this.data=this.order.map(id=>byId.get(id));
    this.options=options;
    for(const [id,button]of this.buttons)if(!ids.includes(id)){button.remove();this.buttons.delete(id);}
    for(const tile of this.data)if(!this.buttons.has(tile.id)){
      const button=document.createElement('button');button.type='button';button.className='tile-hit';button.dataset.tile=tile.id;
      button.innerHTML='<span></span>';this.targets.append(button);this.buttons.set(tile.id,button);
    }
    this.paint();
  }
  reset(){this.cancel();this.order=[];this.options={};}
  layout(){return handLayout(this.data.length,this.host.clientWidth,this.host.clientHeight);}
  paint(){
    if(this.disposed||!this.host.clientWidth||!this.host.clientHeight)return;
    const layout=this.layout();
    if(this.drag?.mode==='reorder'){
      const index=this.data.findIndex(tile=>tile.id===this.drag.id),pose=layout.tiles[index];
      if(pose){pose.x=this.drag.localX;pose.y=Math.max(pose.height/2+6,Math.min(this.host.clientHeight-pose.height/2-26,this.drag.localY));}
    }
    const legal=new Set((this.options?.canPlay?this.options.legal||[]:[]).map(move=>move.id));
    this.data.forEach((tile,index)=>{
      const button=this.buttons.get(tile.id),pose=layout.tiles[index],visible=pose.x+pose.width/2>=0&&pose.x-pose.width/2<=this.host.clientWidth;
      button.hidden=!visible;button.classList.toggle('playable',legal.has(tile.id));button.classList.toggle('selected',this.options?.canPlay&&this.options?.selected===tile.id);
      button.classList.toggle('moving',this.drag?.mode==='reorder'&&this.drag.id===tile.id);
      button.setAttribute('aria-label',`Ficha ${tile.a} y ${tile.b}${legal.has(tile.id)?', encaja':''}`);button.setAttribute('aria-pressed',String(this.options?.canPlay&&this.options?.selected===tile.id));
      Object.assign(button.style,{left:`${pose.x-pose.width/2-4}px`,top:`${pose.y-pose.height/2-6}px`,width:`${pose.width+8}px`,height:`${pose.height+12}px`});
      button.firstElementChild.textContent=`${tile.a}·${tile.b}`;
      button.firstElementChild.style.fontSize=`${Math.min(12,Math.max(6,pose.width*.45))}px`;
    });
    this.scene?.update(this.data,{...this.options,selected:this.options?.canPlay?this.options.selected:null,layout});
  }
  begin(event){
    if(event.button!==0||this.drag)return;
    const rect=this.host.getBoundingClientRect(),id=event.target.closest('[data-tile]')?.dataset.tile;
    this.drag={id,pointerId:event.pointerId,x:event.clientX,y:event.clientY,localX:event.clientX-rect.left,localY:event.clientY-rect.top,mode:'pending'};
    this.host.setPointerCapture(event.pointerId);
    if(id)this.hold=setTimeout(()=>{
      if(!this.drag||this.drag.mode!=='pending')return;
      this.drag.mode='reorder';this.onSelect(id);this.paint();
    },350);
  }
  move(event){
    const drag=this.drag;if(!drag||drag.pointerId!==event.pointerId)return;
    const rect=this.host.getBoundingClientRect();drag.localX=event.clientX-rect.left;drag.localY=event.clientY-rect.top;
    const playable=this.options?.canPlay&&this.options?.legal?.some(move=>move.id===drag.id);
    const board=this.getBoardRect();
    if(playable&&board&&towardsBoard(drag,{x:event.clientX,y:event.clientY},rect,board)){
      clearTimeout(this.hold);drag.mode='play';this.onSelect(drag.id);this.onDragStart(this.data.find(tile=>tile.id===drag.id),{x:event.clientX,y:event.clientY});
    }
    if(drag.mode==='pending'&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>8){clearTimeout(this.hold);drag.mode=drag.id?'reorder':'idle';}
    if(drag.mode==='reorder')this.paint();
    else if(drag.mode==='play')this.onDragMove({x:event.clientX,y:event.clientY});
  }
  end(event){
    const drag=this.drag;if(!drag||drag.pointerId!==event.pointerId)return;
    clearTimeout(this.hold);
    if(drag.mode==='reorder'){
      const layout=this.layout(),from=this.order.indexOf(drag.id);
      let nearest=0,distance=Infinity;
      layout.tiles.forEach((pose,index)=>{const delta=Math.hypot(pose.x-drag.localX,pose.y-drag.localY);if(delta<distance){nearest=index;distance=delta;}});
      if(from>=0&&nearest!==from){this.order.splice(nearest,0,this.order.splice(from,1)[0]);const byId=new Map(this.data.map(tile=>[tile.id,tile]));this.data=this.order.map(id=>byId.get(id));}
    }
    if(drag.mode==='play'){this.onDrop(this.data.find(tile=>tile.id===drag.id),{x:event.clientX,y:event.clientY});this.onDragEnd();}
    this.drag=null;this.paint();
    if(drag.mode==='pending'&&drag.id)this.onSelect(drag.id);
    event.preventDefault();
  }
  cancel(){clearTimeout(this.hold);if(this.drag?.mode==='play')this.onDragEnd();this.drag=null;this.paint();}
  dispose(){this.disposed=true;this.cancel();this.observer.disconnect();this.scene?.dispose();}
}

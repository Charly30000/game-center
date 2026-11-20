import {DominoScene} from './scene.js';
import {stockLayout} from './table-layout.js';
export class StockPicker{
  constructor(host,onPick,onError){
    this.host=host;this.onPick=onPick;host.innerHTML='<div class="stock-targets"></div>';this.targets=host.firstElementChild;this.buttons=new Map();
    this.scene=new DominoScene(host,{rack:true,onError});this.observer=new ResizeObserver(()=>this.paint());this.observer.observe(host);
  }
  update(count,disabled){this.count=count;this.disabled=disabled;this.paint();}
  paint(){
    if(!this.host.clientWidth||!this.host.clientHeight)return;
    const key=JSON.stringify([this.count,this.disabled,this.host.clientWidth,this.host.clientHeight]);if(key===this.key)return;this.key=key;
    const layout=stockLayout(this.count||0,this.host.clientWidth,this.host.clientHeight);
    for(const [index,button]of this.buttons)if(index>=layout.tiles.length){button.remove();this.buttons.delete(index);}
    layout.tiles.forEach((pose,index)=>{
      let button=this.buttons.get(index);if(!button){button=document.createElement('button');button.type='button';button.dataset.stockIndex=index;button.setAttribute('aria-label',`Robar ficha boca abajo ${index+1}`);button.onclick=()=>this.onPick(index);this.targets.append(button);this.buttons.set(index,button);}
      button.disabled=this.disabled;
      Object.assign(button.style,{left:`${pose.x-Math.max(44,pose.width+8)/2}px`,top:`${pose.y-Math.max(44,pose.height+6)/2}px`,width:`${Math.max(44,pose.width+8)}px`,height:`${Math.max(44,pose.height+6)}px`});
    });
    this.scene.update(layout.tiles.map((_,index)=>({id:'stock:'+index,a:0,b:0,back:true})),{layout});
  }
  dispose(){this.observer.disconnect();this.scene.dispose();this.host.replaceChildren();}
}

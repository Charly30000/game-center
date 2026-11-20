import {DominoScene} from './scene.js';
export class DragGhost{
  constructor(){
    this.node=document.createElement('div');this.node.className='drag-ghost';this.node.setAttribute('aria-hidden','true');this.node.hidden=true;
    document.body.append(this.node);this.scene=new DominoScene(this.node,{rack:true});
  }
  show(tile,point){this.node.hidden=false;this.move(point);this.scene.update([tile],{layout:{tiles:[{x:34,y:60,width:48,height:96}]}});}
  move(point){this.node.style.left=`${point.x-34}px`;this.node.style.top=`${point.y-60}px`;}
  hide(){this.node.hidden=true;}
  dispose(){this.scene.dispose();this.node.remove();}
}

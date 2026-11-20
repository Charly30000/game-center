import test from 'node:test';
import assert from 'node:assert/strict';
import {tableLayout,handLayout,stockLayout,MAT} from '../public/table-layout.js';
import {fitBoard,projectPoint,nearestTarget,flightPoint} from '../public/board-view.js';
import {createBoard,placeOnBoard} from '../domain/board.mjs';

test('las vistas conservan exactamente las posiciones recibidas del servidor al crecer por ambos lados',()=>{
  const board=createBoard(),chain=[],previous=new Map();
  for(let i=0;i<56;i++){
    const side=i%2?'left':'right',tile={id:String(i),a:0,b:i%3?1:0,left:0,right:1};
    tile.placement=placeOnBoard(board,tile,side);side==='left'?chain.unshift(tile):chain.push(tile);
    for(const item of tableLayout(chain)){
      const actual=[item.x,item.z,item.angle,item.scale];
      assert.deepEqual(actual,[item.placement.x,item.placement.z,item.placement.angle,item.placement.scale]);
      if(previous.has(item.id))assert.deepEqual(actual,previous.get(item.id));previous.set(item.id,actual);
      assert.ok(Math.abs(item.x)+item.halfX<MAT.width/2);assert.ok(Math.abs(item.z)+item.halfZ<MAT.height/2);
    }
  }
});

test('la mano muestra todas las fichas y sus etiquetas en filas sin desplazamiento',()=>{
  for(const [width,height]of [[296,300],[366,420],[544,150],[643,210]])for(let count=1;count<=56;count++){
    const start=handLayout(count,width,height),end=handLayout(count,width,height,100000);
    assert.equal(end.maxOffset,0);assert.deepEqual(start,end);
    for(let i=0;i<count;i++){
      const p=start.tiles[i];
      assert.ok(p.x-p.width/2-4>=0&&p.x+p.width/2+4<=width);
      assert.ok(p.y-p.height/2-6>=0&&p.y+p.height/2+6+16<=height);
      for(const q of start.tiles.slice(0,i))assert.ok(Math.abs(p.x-q.x)>=(p.width+q.width)/2+8-1e-7||Math.abs(p.y-q.y)>=(p.height+q.height)/2+28-1e-7);
    }
  }
  assert.equal(handLayout(7,366,220).rows,2);
});

test('el encuadre comienza grande y se reduce conservando dentro las 56 fichas en vertical y TV',()=>{
  for(const [width,height,rotation]of [[1280,600,0],[290,310,Math.PI/2],[370,450,Math.PI/2]]){
    const board=createBoard(),chain=[];let previousUnit=Infinity,initialUnit;
    for(let i=0;i<56;i++){
      const tile={id:String(i),a:i%7,b:(i+1)%7,left:i%7,right:(i+1)%7};tile.placement=placeOnBoard(board,tile,'right');chain.push(tile);
      const view=fitBoard(chain,width,height,{rotation});initialUnit??=view.unit;
      assert.ok(view.unit<=previousUnit+1e-7);previousUnit=view.unit;
      for(const item of chain)for(const dx of [-item.placement.halfX,item.placement.halfX])for(const dz of [-item.placement.halfZ,item.placement.halfZ]){
        const point=projectPoint(view,{x:item.placement.x+dx,z:item.placement.z+dz});
        assert.ok(point.x>=31&&point.x<=width-31&&point.y>=31&&point.y<=height-31);
      }
    }
    assert.ok(previousUnit<initialUnit);
  }
});

test('el extremo más cercano respeta la tolerancia y la animación llega exactamente a su destino',()=>{
  const targets=[{side:'left',x:60,y:80},{side:'right',x:200,y:80}];
  assert.equal(nearestTarget(targets,{x:180,y:100},70).side,'right');assert.equal(nearestTarget(targets,{x:400,y:300},70),null);
  const view=fitBoard([],300,400),target={x:2,z:1},flight={from:{x:.1,y:.1},at:1000};
  const start=flightPoint(view,target,flight,1000),mid=flightPoint(view,target,flight,1260),end=flightPoint(view,target,flight,1520);
  assert.notEqual(start.x,target.x);assert.ok(mid.height>0);assert.deepEqual([end.x,end.z,end.height,end.progress],[2,1,0,1]);
});

test('el pozo muestra todas las fichas boca abajo en una cuadrícula sin salir de su área',()=>{
  for(const [width,height]of [[274,200],[350,350],[530,180]])for(let count=1;count<=21;count++){
    const layout=stockLayout(count,width,height);assert.equal(layout.tiles.length,count);
    for(const tile of layout.tiles){assert.ok(tile.width>0&&tile.height>0);assert.ok(tile.x-tile.width/2>=0&&tile.x+tile.width/2<=width&&tile.y-tile.height/2>=0&&tile.y+tile.height/2<=height);}
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createBoard,placeOnBoard,BOARD,RUN_LENGTH} from '../domain/board.mjs';
import {MAT} from '../public/table-layout.js';
test('cada brazo gira tras cinco fichas del tramo, también con dobles',()=>{
  for(const side of ['left','right'])for(const double of [false,true]){
    const board=createBoard();let bends=0;
    placeOnBoard(board,{a:6,b:6,left:6,right:6},side);
    for(let i=0;i<40;i++){
      const wasTurning=board[side].turning,run=board[side].run,initial=board[side].previous.port.z===0;
      placeOnBoard(board,{a:double?6:5,b:6,left:6,right:6},side);
      const arm=board[side];assert.ok(arm.run<=RUN_LENGTH);
      if(!wasTurning&&arm.turning){assert.equal(run,initial?4:5);bends++;}
    }
    assert.ok(bends>=5);
  }
});
test('el tramo inicial cuenta ambos extremos y la ficha de salida',()=>{
  const board=createBoard(),tile={a:5,b:6,left:5,right:6};
  for(let i=0;i<5;i++)assert.equal(placeOnBoard(board,tile,i%2?'left':'right').z,0);
  assert.notEqual(placeOnBoard(board,tile,'right').z,0);
  assert.notEqual(placeOnBoard(board,tile,'left').z,0);
});
test('dos brazos fijos: contacto, giros, límites y posiciones inmutables con hasta 56 fichas',()=>{
  assert.deepEqual([BOARD.width,BOARD.height],[MAT.width,MAT.height]);
  for(let variant=0;variant<80;variant++)for(let mode=0;mode<4;mode++){
    const board=createBoard(),chain=[],snapshots=new Map();let seed=variant+1;
    const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed;};
    for(let i=0;i<56;i++){
      const side=i===0?'right':mode===0?'right':mode===1?'left':mode===2?(i%2?'left':'right'):(random()%2?'left':'right');
      const incoming=i===0?6:side==='left'?chain[0].left:chain.at(-1).right;
      const outgoing=variant===0?incoming:variant===1?(incoming+1)%7:random()%4===0?incoming:(incoming+1)%7;
      const tile={id:String(i),a:Math.min(incoming,outgoing),b:Math.max(incoming,outgoing),left:side==='left'?outgoing:incoming,right:side==='left'?incoming:outgoing};
      tile.placement=placeOnBoard(board,tile,side);side==='left'?chain.unshift(tile):chain.push(tile);snapshots.set(tile.id,structuredClone(tile.placement));
      for(const existing of chain){
        assert.deepEqual(existing.placement,snapshots.get(existing.id));const p=existing.placement;
        assert.ok(Math.abs(p.x)+p.halfX<BOARD.width/2,`Fuera X ${variant}/${mode}/${i}`);
        assert.ok(Math.abs(p.z)+p.halfZ<BOARD.height/2,`Fuera Z ${variant}/${mode}/${i}`);
      }
      const p=tile.placement;
      for(const previous of chain.filter(item=>item!==tile)){
        const q=previous.placement,overlapX=p.halfX+q.halfX-Math.abs(p.x-q.x),overlapZ=p.halfZ+q.halfZ-Math.abs(p.z-q.z);
        assert.ok(overlapX<1e-7||overlapZ<1e-7,`Solape ${variant}/${mode}/${i}`);
      }
      if(i>0){const neighbor=side==='left'?chain[1]:chain.at(-2),q=neighbor.placement,overlapX=p.halfX+q.halfX-Math.abs(p.x-q.x),overlapZ=p.halfZ+q.halfZ-Math.abs(p.z-q.z);
        assert.ok((Math.abs(overlapX)<1e-7&&overlapZ>1e-7)||(Math.abs(overlapZ)<1e-7&&overlapX>1e-7),'La nueva ficha toca su extremo');}
    }
  }
});

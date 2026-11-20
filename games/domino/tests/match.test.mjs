import test from 'node:test';
import assert from 'node:assert/strict';
import {deal,makeDeck,legalMoves,move,publicMatch,privateHand,botStep,previewPlacement} from '../domain/match.mjs';
import {placeOnBoard} from '../domain/board.mjs';
const seats=count=>Array.from({length:count},(_,i)=>({id:String(i),name:`Jugador ${i}`,avatar:i,bot:false}));
const request=game=>({gameId:game.id,revision:game.revision});
test('vaciar la mano gana aunque otro jugador conserve la blanca doble de cero puntos',()=>{
  const game=deal(seats(2));base(game);game.turn=0;game.seats[0].hand=[{id:'last',a:1,b:6}];game.seats[1].hand=[{id:'blank',a:0,b:0}];
  move(game,'0','play',{...request(game),tileId:'last',side:'right'});
  assert.equal(game.result.reason,'domino');assert.deepEqual(game.result.winners,['0']);assert.equal(game.wins['1'],0);
});
function base(game,a=6,b=6){const tile={id:'placed',a,b,left:a,right:b};tile.placement=placeOnBoard(game.board,tile,'right');game.chain=[tile];}
test('el cierre de cuatro jugadores premia con un punto solo a los empatados de menor suma',()=>{
  const game=deal(seats(4),{scores:{'0':10,'1':20,'2':30,'3':40}});base(game);game.stock=[];game.turn=0;
  game.seats.forEach((seat,index)=>seat.hand=[{id:'tie-'+index,a:index===1?1:0,b:index===1?2:index===0?3:index+2}]);
  for(let i=0;i<4;i++){assert.equal(game.result,null);move(game,String(i),'pass',request(game));}
  assert.deepEqual(game.result.winners,['0','1']);assert.equal(game.result.points,1);
  assert.deepEqual(game.scores,{'0':11,'1':21,'2':30,'3':40});assert.deepEqual(game.wins,{'0':1,'1':1,'2':0,'3':0});
});
test('1 y 2 barajas: conservación, IDs distintos y siete fichas por persona',()=>{
  for(let count=2;count<=8;count++){
    const game=deal(seats(count));const tiles=[...game.stock,...game.seats.flatMap(seat=>seat.hand)];
    assert.equal(tiles.length,count>4?56:28);assert.equal(new Set(tiles.map(tile=>tile.id)).size,tiles.length);
    assert.ok(game.seats.every(seat=>seat.hand.length===7));
    assert.equal(game.sets,count>4?2:1);
  }
});
test('solo el doble mayor puede salir y los mensajes antiguos no repiten acciones',()=>{
  const game=deal(seats(4)),seat=game.seats[game.turn];assert.equal(seat.hand.find(tile=>tile.id===game.opening).a,6);
  const payload={...request(game),tileId:game.opening,side:'right'};
  assert.throws(()=>move(game,game.seats[(game.turn+1)%4].id,'play',payload),{code:'NOT_YOUR_TURN'});
  move(game,seat.id,'play',payload);assert.equal(game.chain.length,1);
  assert.throws(()=>move(game,seat.id,'play',payload),{code:'STALE_TURN'});
});
test('robo unitario hasta encajar, prohibido robar o pasar con jugada',()=>{
  const game=deal(seats(2));base(game);game.turn=0;
  game.seats[0].hand=[{id:'a',a:1,b:2}];game.stock=[{id:'b',a:2,b:6},{id:'c',a:1,b:3}];
  move(game,'0','draw',request(game));assert.equal(game.turn,0);assert.equal(game.seats[0].hand.length,2);
  move(game,'0','draw',request(game));assert.equal(privateHand(game,'0').canDraw,false);
  assert.throws(()=>move(game,'0','draw',request(game)));assert.throws(()=>move(game,'0','pass',request(game)));
  move(game,'0','play',{...request(game),tileId:'b',side:'left'});assert.equal(game.chain[0].right,6);assert.equal(game.chain[0].left,2);
});
test('cierre, empate con un punto para cada empatado y victoria por vaciar la mano',()=>{
  for(const tie of [true,false]){
    const game=deal(seats(2));base(game);game.stock=[];game.turn=0;
    game.seats[0].hand=[{id:'a',a:1,b:2}];game.seats[1].hand=[{id:'b',a:1,b:tie?2:3}];
    move(game,'0','pass',request(game));move(game,'1','pass',request(game));
    assert.equal(game.result.reason,'blocked');assert.equal(game.result.winners.length,tie?2:1);assert.equal(game.scores['0'],tie?1:4);assert.equal(game.scores['1'],tie?1:0);
    assert.equal(game.wins['0'],1);assert.equal(game.wins['1'],tie?1:0);
  }
  const game=deal(seats(2));base(game);game.turn=0;game.seats[0].hand=[{id:'a',a:1,b:6}];
  move(game,'0','play',{...request(game),tileId:'a',side:'right'});assert.equal(game.result.reason,'domino');
});
test('simulaciones de partidas completas de 2 a 8 conservan fichas y terminan',()=>{
  for(let count=2;count<=8;count++)for(let trial=0;trial<15;trial++){
    const game=deal(seats(count));let actions=0;
    while(!game.result&&actions++<500){
      const seat=game.seats[game.turn],options=legalMoves(game,seat),option=options[trial%Math.max(1,options.length)];
      move(game,seat.id,option?'play':game.stock.length?'draw':'pass',{...request(game),tileId:option?.id,side:option?.sides[0]});
      const tiles=[...game.chain,...game.stock,...game.seats.flatMap(item=>item.hand)];assert.equal(new Set(tiles.map(tile=>tile.id)).size,game.sets*28);
      for(let i=1;i<game.chain.length;i++)assert.equal(game.chain[i-1].right,game.chain[i].left);
    }
    assert.ok(game.result);assert.ok(actions<500);
  }
});
test('bot respeta la espera y el estado público conserva colocaciones sin publicar manos ni pozo',()=>{
  const game=deal(seats(2),{now:()=>0});game.seats[game.turn].bot=true;
  assert.equal(botStep(game,()=>1000),false);assert.equal(botStep(game,()=>1500),true);
  assert.ok(publicMatch(game).seats.every(seat=>!('hand' in seat)));assert.ok(!('stock' in publicMatch(game)));
  assert.ok(publicMatch(game).chain.every(tile=>tile.placement&&Number.isFinite(tile.placement.angle)));
  const view=publicMatch(game);assert.equal(view.layoutVersion,1);view.chain[0].placement.x=100;assert.notEqual(game.chain[0].placement.x,100);
});

test('Colocar sin extremo elige una jugada válida en el servidor',()=>{
  for(const [a,b,expected]of [[1,6,'right'],[1,2,'left'],[2,6,'right']]){
    const game=deal(seats(2));game.turn=0;base(game,2,6);
    game.seats[0].hand=[{id:'play',a,b},{id:'keep',a:0,b:0}];
    move(game,'0','play',{...request(game),tileId:'play'});
    assert.equal(expected==='right'?game.chain.at(-1).id:game.chain[0].id,'play');
    for(let i=1;i<game.chain.length;i++)assert.equal(game.chain[i-1].right,game.chain[i].left);
  }
});

test('el doble de salida se coloca con tablero vacío y sin depender de extremos previos',()=>{
  const game=deal(seats(2),{random:n=>n===28?0:n-1}),seat=game.seats[game.turn];
  const opening=seat.hand.find(tile=>tile.id===game.opening);
  assert.deepEqual([opening.a,opening.b],[6,6]);assert.equal(seat.id,'0');assert.equal(game.chain.length,0);
  const legal=privateHand(game,seat.id).legal;assert.deepEqual(legal.map(({placements,...move})=>move),[{id:opening.id,sides:['right']}]);
  assert.deepEqual(legal[0].placements.right,previewPlacement(game,opening,'right'));
  const payload={...request(game),tileId:opening.id,side:legal[0].sides[0]};
  move(game,seat.id,'play',payload);assert.deepEqual([game.chain[0].left,game.chain[0].right],[6,6]);assert.equal(seat.hand.length,6);
  assert.throws(()=>move(game,seat.id,'play',payload),{code:'STALE_TURN'});
});

test('los destinos privados coinciden con la colocación real sin modificar la partida al previsualizar',()=>{
  for(const side of ['left','right']){
    const game=deal(seats(2));base(game,2,6);game.turn=0;game.seats[0].hand=[{id:'chosen',a:2,b:6},{id:'keep',a:0,b:0}];
    const before=structuredClone(game),legal=privateHand(game,'0').legal.find(move=>move.id==='chosen');
    assert.deepEqual(game,before);assert.deepEqual(legal.sides,['left','right']);
    const expected=legal.placements[side];move(game,'0','play',{...request(game),tileId:'chosen',side});
    assert.deepEqual(game.chain.find(tile=>tile.id==='chosen').placement,expected);
  }
});

test('el robo por posición entrega la ficha elegida y rechaza posiciones inválidas sin consumir el pozo',()=>{
  const game=deal(seats(2));base(game);game.turn=0;game.seats[0].hand=[{id:'a',a:1,b:2}];
  game.stock=[{id:'pick-first',a:0,b:1},{id:'pick-last',a:3,b:4}];
  for(const stockIndex of [-1,2,.5,'0']){assert.throws(()=>move(game,'0','draw',{...request(game),stockIndex}));assert.equal(game.stock.length,2);}
  const payload={...request(game),stockIndex:0};move(game,'0','draw',payload);
  assert.equal(game.seats[0].hand.at(-1).id,'pick-first');assert.equal(game.stock[0].id,'pick-last');
  assert.throws(()=>move(game,'0','draw',payload),{code:'STALE_TURN'});
  assert.ok(!('tileId' in publicMatch(game).lastAction));assert.equal(publicMatch(game).drawingId,'0');
});

test('la colocación publica un evento identificable para animar en todas las pantallas sin revelar otras manos',()=>{
  const game=deal(seats(2));base(game);game.turn=0;game.seats[0].hand=[{id:'played-public',a:1,b:6},{id:'private-keep',a:0,b:0}];
  move(game,'0','play',{...request(game),tileId:'played-public',side:'right'});
  const view=publicMatch(game);assert.deepEqual(view.lastAction,{type:'play',playerId:'0',tileId:'played-public',revision:game.revision});
  assert.equal(view.interactionVersion,2);assert.ok(!JSON.stringify(view).includes('private-keep'));
});

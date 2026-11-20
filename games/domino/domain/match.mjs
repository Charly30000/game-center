import {randomInt, randomUUID} from 'node:crypto';
import {createBoard,placeOnBoard} from './board.mjs';

export class RuleError extends Error {
  constructor(message, code='INVALID_MOVE') { super(message); this.code=code; }
}
const check=(condition,message,code)=>{if(!condition)throw new RuleError(message,code);};
export const pips=hand=>hand.reduce((sum,tile)=>sum+tile.a+tile.b,0);
export function makeDeck(sets=1) {
  return Array.from({length:sets},(_,set)=>Array.from({length:7},(_,a)=>Array.from({length:7-a},(_,offset)=>({id:`${set}:${a}:${a+offset}`,a,b:a+offset})))).flat(2);
}
function shuffled(deck,random) {
  for(let i=deck.length-1;i>0;i--){const j=random(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}
  return deck;
}
export function deal(seats,{random=randomInt,now=Date.now,scores={},wins={}}={}) {
  const sets=seats.length>4?2:1,deck=shuffled(makeDeck(sets),random);
  const game={id:randomUUID(),revision:0,sets,seats:seats.map(seat=>({...seat,hand:deck.splice(0,7)})),stock:deck,chain:[],board:createBoard(),turn:0,passes:0,scores:{...scores},wins:{...wins},result:null,nextBotAt:now()+1400,lastAction:null};
  for(const seat of game.seats){game.scores[seat.id]??=0;game.wins[seat.id]??=0;}
  let best=-1;
  game.seats.forEach((seat,index)=>seat.hand.forEach(tile=>{const rank=(tile.a===tile.b?100:0)+tile.a+tile.b;if(rank>best){best=rank;game.turn=index;game.opening=tile.id;}}));
  return game;
}
export function legalMoves(game,seat) {
  if(game.result)return [];
  if(!game.chain.length)return seat.hand.filter(tile=>tile.id===game.opening).map(tile=>({id:tile.id,sides:['right']}));
  const left=game.chain[0].left,right=game.chain.at(-1).right;
  return seat.hand.map(tile=>({id:tile.id,sides:[...(tile.a===left||tile.b===left?['left']:[]),...(tile.a===right||tile.b===right?['right']:[])]})).filter(move=>move.sides.length);
}
function orientedTile(game,tile,side){
  let left=tile.a,right=tile.b;
  if(game.chain.length){
    if(side==='left'){right=game.chain[0].left;left=tile.a===right?tile.b:tile.a;}
    else{left=game.chain.at(-1).right;right=tile.a===left?tile.b:tile.a;}
  }
  return {...tile,left,right};
}
export function previewPlacement(game,tile,side){return placeOnBoard(structuredClone(game.board),orientedTile(game,tile,side),side);}
function endMatch(game,reason,winnerId) {
  const totals=game.seats.map(seat=>({id:seat.id,pips:pips(seat.hand)})),minimum=Math.min(...totals.map(item=>item.pips));
  const winners=winnerId?[winnerId]:totals.filter(item=>item.pips===minimum).map(item=>item.id);
  const points=winners.length===1?totals.filter(item=>item.id!==winners[0]).reduce((sum,item)=>sum+item.pips,0):0;
  if(winners.length===1)game.scores[winners[0]]+=points;
  for(const id of winners)game.wins[id]++;
  game.result={reason,winners,points,totals};
}
export function move(game,playerId,type,payload={},now=Date.now) {
  check(!game.result,'Esta partida ha terminado.');
  check(payload.gameId===game.id&&payload.revision===game.revision,'El turno ha cambiado. Inténtalo de nuevo.','STALE_TURN');
  const seat=game.seats[game.turn];check(seat.id===playerId,'Espera tu turno.','NOT_YOUR_TURN');
  const legal=legalMoves(game,seat);
  if(type==='play') {
    const option=legal.find(item=>item.id===payload.tileId),side=payload.side??(option?.sides.includes('right')?'right':'left');
    check(option?.sides.includes(side),'Esa ficha no encaja en ese extremo.');
    const index=seat.hand.findIndex(tile=>tile.id===payload.tileId),tile=seat.hand.splice(index,1)[0];
    const placed={...orientedTile(game,tile,side),playerId};
    placed.placement=placeOnBoard(game.board,placed,side);
    side==='left'?game.chain.unshift(placed):game.chain.push(placed);
    game.passes=0;game.lastAction={type,playerId,tileId:tile.id,revision:game.revision+1};
    if(!seat.hand.length)endMatch(game,'domino',seat.id);
    else game.turn=(game.turn+1)%game.seats.length;
  } else if(type==='draw') {
    check(!legal.length,'Tienes una ficha que puedes jugar.');check(game.stock.length,'No quedan fichas; debes pasar.');
    const stockIndex=payload.stockIndex??game.stock.length-1;
    check(Number.isInteger(stockIndex)&&stockIndex>=0&&stockIndex<game.stock.length,'Elige una ficha válida del pozo.');
    const [tile]=game.stock.splice(stockIndex,1);seat.hand.push(tile);game.lastAction={type,playerId,tileId:tile.id};
  } else if(type==='pass') {
    check(!legal.length&&!game.stock.length,'Solo puedes pasar sin jugadas y con el pozo vacío.');
    game.lastAction={type,playerId};game.passes++;
    if(game.passes===game.seats.length)endMatch(game,'blocked');else game.turn=(game.turn+1)%game.seats.length;
  } else throw new RuleError('Acción desconocida.');
  game.revision++;game.nextBotAt=now()+1400;
}
export function botStep(game,now=Date.now) {
  const seat=game.seats[game.turn];if(game.result||!seat.bot||now()<game.nextBotAt)return false;
  const options=legalMoves(game,seat).sort((a,b)=>{
    const ta=seat.hand.find(tile=>tile.id===a.id),tb=seat.hand.find(tile=>tile.id===b.id);return tb.a+tb.b-ta.a-ta.b;
  });
  move(game,seat.id,options.length?'play':game.stock.length?'draw':'pass',{gameId:game.id,revision:game.revision,tileId:options[0]?.id,side:options[0]?.sides[0]},now);return true;
}
export function publicMatch(game) {
  if(!game)return null;
  const current=game.seats[game.turn],drawingId=!game.result&&game.stock.length&&!legalMoves(game,current).length?current.id:null;
  return {id:game.id,revision:game.revision,sets:game.sets,layoutVersion:1,interactionVersion:2,chain:structuredClone(game.chain),stockCount:game.stock.length,turnId:current.id,drawingId,
    seats:game.seats.map(({hand,...seat})=>({...seat,count:hand.length,wins:game.wins[seat.id]})),scores:{...game.scores},wins:{...game.wins},result:game.result?structuredClone(game.result):null,lastAction:game.lastAction?{type:game.lastAction.type,playerId:game.lastAction.playerId,...(game.lastAction.type==='play'?{tileId:game.lastAction.tileId,revision:game.lastAction.revision}:{})}:null};
}
export function privateHand(game,playerId) {
  const seat=game?.seats.find(item=>item.id===playerId);if(!seat)return {};
  const turn=game.seats[game.turn].id===playerId&&!game.result,legal=legalMoves(game,seat).map(option=>({...option,placements:Object.fromEntries(option.sides.map(side=>[side,previewPlacement(game,seat.hand.find(tile=>tile.id===option.id),side)]))}));
  return {hand:seat.hand.map(tile=>({...tile})),legal,canDraw:turn&&!legal.length&&game.stock.length>0,canPass:turn&&!legal.length&&!game.stock.length};
}

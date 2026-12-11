import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD,DISTRICTS} from '../public/board-data.js';
import {createMatch,perform} from '../domain/engine.mjs';
import {ASSETS,propertyOptions,rent} from '../domain/economy.mjs';
import {publicView,personalView} from '../domain/presentation.mjs';
import {DECKS} from '../domain/cards.mjs';
import {autoStep,createRules} from '../domain/game.mjs';
import {canRepeatBotOffer,tvPendingTrades} from '../domain/trades.mjs';
import {seeded,simulate,invariants} from './simulation.mjs';

function fixtures(count=3) {
  const s=createMatch(Array.from({length:count},(_,i)=>({id:'p'+i,name:'Vecino '+i})),
    {random:seeded(22),randomTokenIndex:()=>0});
  const [a,b,c]=s.players;
  const move=(type,payload={},actor=a)=>perform(s,actor.id,type,payload);
  const dice=(...values)=>{s.random=n=>{assert.equal(n,6);const next=values.shift();assert(next>=1&&next<=6);return next-1;};};
  return {s,a,b,c,move,dice};
}
function landOn(f,tile) {
  f.a.position=(tile+37)%40;f.dice(1,2);f.move('roll');
}
function forceCard(s,id) {
  const deck=s.decks[id.split('-')[0]];
  deck.splice(deck.indexOf(id),1);deck.unshift(id);
}
test('40 casillas únicas, ocho grupos y mazos originales de 16',()=>{
  assert.equal(BOARD.length,40);assert.equal(new Set(BOARD.map(t=>[t.x,t.z].join())).size,40);
  assert.equal(ASSETS.length,28);assert.deepEqual(DISTRICTS.map(g=>g.length),[2,3,3,3,3,3,3,2]);
  assert.deepEqual(Object.values(DECKS).map(d=>d.length),[16,16]);
  const {s}=fixtures();invariants(s);assert.equal(s.turnId,s.players[0].id);
});
test('el Sorteo del Puerto relanza solo empates y respeta piezas reservadas',()=>{
  const cardinal=[5,5,4,6,3,3,1,5,4,5,6,3,6,6,5,4,4,4,3,4];
  const entrants=[
    {id:'alba',token:7},{id:'beto'},{id:'cora',token:0},{id:'duro',bot:true},
  ];
  const s=createMatch(entrants,{random:max=>max===6&&cardinal.length?cardinal.shift()-1:0});
  const draw=publicView(s).orderDraw;
  assert.deepEqual(draw.rounds.map(round=>round.map(roll=>roll.playerId)),[
    ['alba','beto','cora','duro'],['alba','beto','cora','duro'],['alba','beto'],
  ]);
  assert.deepEqual(draw.order,['alba','beto','cora','duro']);
  assert.equal(s.turnId,'alba');assert.equal(s.phase,'roll');assert.equal(s.dice,null);
  assert.equal(s.players.find(p=>p.id==='alba').token,7);
  assert.equal(s.players.find(p=>p.id==='cora').token,0);
  assert.equal(new Set(s.players.map(p=>p.token)).size,4);
  const lottery=createMatch(entrants,{random:()=>0}).orderDraw;
  assert.equal(lottery.rounds.length,12);assert.equal(lottery.lottery.length,1);
  assert.equal(new Set(lottery.order).size,entrants.length);
});
test('los dados mueven al cruzar salida y la adjudicación cobra exactamente una vez',()=>{
  const f=fixtures();landOn(f,1);
  assert.equal(f.s.phase,'purchase');assert.equal(f.a.cash,1700);assert.deepEqual(f.s.dice,[1,2]);
  assert.throws(()=>f.move('buy',{},f.b));f.move('buy');assert.equal(f.a.cash,1640);
  assert.equal(f.s.deeds[1].owner,f.a.id);assert.throws(()=>f.move('buy'));
  f.move('end-turn');assert.equal(f.s.turnId,f.b.id);invariants(f.s);
});
test('el titular solo puede cerrar un turno ordinario después de tirar',()=>{
  const f=fixtures();
  assert(!personalView(f.s,f.a).actions.includes('end-turn'));
  assert.throws(()=>f.move('end-turn'),/Quedan acciones por resolver/);
  assert.equal(f.s.turnId,f.a.id);assert.equal(f.s.dice,null);assert.equal(f.s.phase,'roll');
  f.dice(4,6);f.move('roll');
  assert(personalView(f.s,f.a).actions.includes('end-turn'));
  assert(!personalView(f.s,f.b).actions.includes('end-turn'));
  assert.throws(()=>f.move('end-turn',{},f.b));
  f.move('end-turn');
  assert.equal(f.s.turnId,f.b.id);assert.equal(f.a.position,10);
  assert(!personalView(f.s,f.b).actions.includes('end-turn'));
});
test('tres dobles consecutivos encarcelan antes del movimiento, sin sueldo por salida',()=>{
  const f=fixtures();f.a.position=16;f.dice(2,2,5,5,6,6);
  f.move('roll');assert.equal(f.s.turnId,f.a.id);assert.equal(f.s.phase,'roll');
  assert.throws(()=>f.move('end-turn'));assert.equal(f.s.events.at(-1).extra,true);
  // Evita que el segundo aterrizaje sea la casilla de envío directo.
  f.a.position=10;f.move('roll');assert.equal(f.s.phase,'roll');f.move('roll');
  assert.equal(f.a.jailed,true);assert.equal(f.a.position,10);assert.equal(f.a.cash,1500);
  f.move('end-turn');assert.equal(f.s.turnId,f.b.id);
});
test('unos dobles permiten tirar otra vez después de comprar o resolver la subasta',()=>{
  for(const action of ['buy','decline']){
    const f=fixtures();f.a.position=1;f.dice(1,1);f.move('roll');
    assert.equal(f.s.phase,'purchase');
    assert(!personalView(f.s,f.a).actions.includes('roll'));
    f.move(action);
    if(action==='decline')for(const p of f.s.players)f.move('pass',{},p);
    assert.equal(f.s.phase,'roll');assert.equal(f.s.turnId,f.a.id);assert.equal(f.s.turn,1);
    assert(personalView(f.s,f.a).actions.includes('roll'));assert.equal(f.s.events.at(-1).extra,true);
    assert(!personalView(f.s,f.a).actions.includes('end-turn'));
    assert.throws(()=>f.move('end-turn'),/Quedan acciones por resolver/);
    f.dice(3,4);f.move('roll');
    assert(personalView(f.s,f.a).actions.includes('end-turn'));
  }
});
test('la visita es distinta de la cárcel; salir con dobles no repite tirada',()=>{
  const f=fixtures();landOn(f,10);assert.equal(f.a.jailed,false);
  f.s.phase='roll';f.a.jailed=true;f.dice(6,6);forceCard(f.s,'chance-prize');
  f.move('roll');assert.equal(f.a.position,22);assert.equal(f.a.jailed,false);f.move('end-turn');
  assert.equal(f.s.turnId,f.b.id);
});
test('tercer intento obliga a financiar la fianza antes de avanzar',()=>{
  const f=fixtures();Object.assign(f.a,{position:10,jailed:true,attempts:2,cash:0});f.s.deeds[15].owner=f.a.id;
  f.dice(1,2);f.move('roll');assert.equal(f.s.debt.amount,50);assert.equal(f.a.position,10);
  assert.throws(()=>perform(f.s,f.a.id,'bankrupt',{}, {automated:true}));f.move('mortgage',{tile:15});
  assert.equal(f.s.phase,'debt');assert.equal(f.a.cash,100);assert.equal(f.a.position,10);
  assert(personalView(f.s,f.a).actions.includes('pay-debt'));
  f.move('pay-debt');
  assert.equal(f.s.phase,'purchase');assert.equal(f.a.position,13);assert.equal(f.a.cash,50);assert.equal(f.a.jailed,false);
});
test('tercer turno en la guardia exige resolver la salida aunque haya 50 en caja',()=>{
  const f=fixtures();
  Object.assign(f.a,{position:10,jailed:true,attempts:2});f.dice(1,2);f.move('roll');
  assert.equal(f.a.attempts,3);assert.equal(f.s.phase,'debt');assert.equal(f.a.position,10);
  assert.equal(f.s.debt.source,'jail');assert.equal(f.a.cash,1500);
  assert.throws(()=>f.move('roll'));assert.throws(()=>f.move('end-turn'));
  f.move('pay-debt');
  assert.equal(f.a.position,13);assert.equal(f.a.cash,1450);assert(!f.a.jailed);
});
test('tercer intento permite entregar un salvoconducto y avanzar la tirada ya obtenida',()=>{
  const f=fixtures();
  Object.assign(f.a,{position:10,jailed:true,attempts:2,cash:0});
  forceCard(f.s,'chest-pass');f.a.cards.push(f.s.decks.chest.shift());
  f.dice(1,2);f.move('roll');
  const {actions}=personalView(f.s,f.a);
  assert(actions.includes('use-card'));
  assert(!actions.includes('pay-debt'));assert(actions.includes('bankrupt'));
  assert.throws(()=>perform(f.s,f.a.id,'bankrupt',{}, {automated:true}));
  f.move('use-card',{cardId:'chest-pass'});
  assert.equal(f.s.phase,'purchase');assert.equal(f.a.position,13);assert.equal(f.a.cash,0);
  assert(!f.a.jailed);assert.equal(f.s.decks.chest.at(-1),'chest-pass');
});
test('fianza voluntaria y salvoconducto conservan el lanzamiento ordinario',()=>{
  const f=fixtures();Object.assign(f.a,{position:10,jailed:true});f.move('pay-jail');assert.equal(f.a.cash,1450);assert.equal(f.s.phase,'roll');
  f.a.jailed=true;forceCard(f.s,'chest-pass');f.a.cards.push(f.s.decks.chest.shift());
  f.move('use-card',{cardId:'chest-pass'});assert.equal(f.s.decks.chest.at(-1),'chest-pass');assert(!f.a.jailed);assert.equal(f.a.cards.length,0);
});
test('la fianza voluntaria permite hipotecar primero y pagar después',()=>{
  const f=fixtures();Object.assign(f.a,{position:10,jailed:true,cash:20});f.s.deeds[1].owner=f.a.id;
  assert(!personalView(f.s,f.a).actions.includes('pay-jail'));
  assert.throws(()=>f.move('pay-jail'));
  assert.deepEqual(personalView(f.s,f.a).properties.mortgage,[1]);
  f.move('mortgage',{tile:1});
  assert.equal(f.a.cash,50);assert(f.a.jailed);assert.equal(f.s.debt,null);
  assert(personalView(f.s,f.a).actions.includes('pay-jail'));
  f.move('pay-jail');assert(!f.a.jailed);assert.equal(f.a.cash,0);assert.equal(f.s.phase,'roll');
});
test('alquileres de barrio, estaciones y servicios; casas equilibradas y límite bancario',()=>{
  const f=fixtures();
  for(const id of [1,3,5,15,12,28])f.s.deeds[id].owner=f.a.id;
  assert.equal(rent(f.s,BOARD[1]),4);assert.equal(rent(f.s,BOARD[5]),50);assert.equal(rent(f.s,BOARD[12]),10);
  f.move('build',{tile:1});assert.equal(rent(f.s,BOARD[1]),10);assert.throws(()=>f.move('build',{tile:1}));
  assert.deepEqual(f.s.events.at(-1).developments,[{tile:1,from:0,to:1}]);
  assert.throws(()=>f.move('mortgage',{tile:3}));f.move('build',{tile:3});
  for(let j=0;j<3;j++)for(const id of [1,3])f.move('build',{tile:id});
  assert.equal(f.s.bank.houses,24);f.move('build',{tile:1});assert.equal(f.s.bank.houses,28);assert.equal(f.s.bank.hotels,11);
  assert.deepEqual(f.s.events.at(-1).developments,[{tile:1,from:4,to:5}]);
  assert.throws(()=>f.move('sell',{tile:3}));f.move('sell',{tile:1});assert.equal(f.s.bank.houses,24);assert.equal(f.s.bank.hotels,12);
  invariants(f.s);f.s.bank.houses=0;f.s.bank.hotels=0;assert.deepEqual(propertyOptions(f.s,f.a).build,[]);
});
test('la carta de estación duplica el alquiler y la de servicio usa una tirada nueva',()=>{
  const f=fixtures();f.s.deeds[15].owner=f.b.id;forceCard(f.s,'chance-tram');landOn(f,7);
  assert.equal(f.a.position,15);assert.equal(f.b.cash,1550);
  f.s.phase='roll';f.a.position=4;f.s.deeds[12].owner=f.b.id;
  forceCard(f.s,'chance-lights');f.dice(1,2,4,3);f.move('roll');
  assert.equal(f.a.position,12);assert.equal(f.b.cash,1620);
});
test('la carta y el recorrido que cruza la Salida comparten el permiso de cobro',()=>{
  const paid=fixtures();forceCard(paid.s,'chance-tram');landOn(paid,36);
  const event=paid.s.events.find(e=>e.type==='card');
  const movement=paid.s.events.find(e=>e.type==='move'&&e.from===36);
  const crossing=paid.s.events.find(e=>e.source==='start');
  assert(event.instruction.includes('Cobra 200'));assert.equal(crossing.moveSeq,movement.seq);
  assert.equal(crossing.recipient,paid.a.id);assert.equal(crossing.tile,0);assert.equal(paid.a.cash,1700);
  const denied=fixtures();forceCard(denied.s,'chance-guard');landOn(denied,36);
  assert(denied.s.events.find(e=>e.type==='card').instruction.includes('No cobras'));
  assert(!denied.s.events.some(e=>e.source==='start'));assert.equal(denied.a.cash,1500);
});
test('salvoconducto sale del mazo, otras cartas vuelven y el retroceso resuelve otra casilla',()=>{
  const f=fixtures();forceCard(f.s,'chance-steps');forceCard(f.s,'chest-pass');landOn(f,36);
  assert.equal(f.a.position,33);assert.deepEqual(f.a.cards,['chest-pass']);assert.equal(f.s.decks.chest.length,15);
  assert.equal(f.s.decks.chance.at(-1),'chance-steps');invariants(f.s);
});
test('reparaciones y cobros a varios jugadores se liquidan una sola vez',()=>{
  const f=fixtures();f.s.deeds[1]={owner:f.a.id,level:2,mortgaged:false};f.s.deeds[3]={owner:f.a.id,level:2,mortgaged:false};
  forceCard(f.s,'chest-repair');landOn(f,17);assert.equal(f.a.cash,1340);
  f.s.phase='roll';forceCard(f.s,'chest-birthday');landOn(f,17);
  assert.equal(f.a.cash,1360);assert.equal(f.b.cash,1490);assert.equal(f.c.cash,1490);
  const transfers=f.s.events.filter(e=>e.type==='transfer');
  assert.deepEqual(transfers.map(e=>[e.payer,e.recipient,e.amount]),[
    [f.a.id,null,160],[f.b.id,f.a.id,10],[f.c.id,f.a.id,10],
  ]);
  assert.equal(f.a.ledger.at(-1).seq,transfers.at(-1).seq);
});
test('la subasta rota desde el titular y solo acepta una decisión del jugador habilitado',()=>{
  const f=fixtures();landOn(f,8);f.move('decline');
  function turnOf(bidder){
    assert.equal(publicView(f.s).auction.turnId,bidder.id);
    assert.equal(f.s.turnId,f.a.id);
    for(const player of f.s.players){
      const actions=personalView(f.s,player).actions;
      assert.equal(actions.includes('bid'),player===bidder);
      assert.equal(actions.includes('pass'),player===bidder);
    }
  }
  turnOf(f.a);
  assert.throws(()=>f.move('bid',{amount:17},f.b),{code:'NOT_AUCTION_TURN'});
  assert.throws(()=>f.move('pass',{},f.c),{code:'NOT_AUCTION_TURN'});
  f.move('bid',{amount:17});turnOf(f.b);
  assert.throws(()=>f.move('bid',{amount:18}),{code:'NOT_AUCTION_TURN'});
  assert.throws(()=>f.move('bid',{amount:17},f.b));turnOf(f.b);
  f.move('bid',{amount:20},f.b);turnOf(f.c);
  f.move('pass',{},f.c);turnOf(f.a);
  f.move('bid',{amount:21});turnOf(f.b);
  f.move('pass',{},f.b);
  assert.equal(f.s.deeds[8].owner,f.a.id);assert.equal(f.a.cash,1479);assert.equal(f.s.phase,'end');
  f.s.phase='roll';landOn(f,9);f.move('decline');for(const p of f.s.players)f.move('pass',{},p);
  assert.equal(f.s.deeds[9].owner,null);assert.equal(f.s.phase,'end');invariants(f.s);
});
test('hipoteca suspende alquiler y cobra interés redondeado al cancelar',()=>{
  const f=fixtures();f.s.deeds[37].owner=f.a.id;f.move('mortgage',{tile:37});assert.equal(f.a.cash,1675);
  assert.equal(rent(f.s,BOARD[37]),0);f.move('redeem',{tile:37});assert.equal(f.a.cash,1482);
  assert.equal(f.s.deeds[37].mortgaged,false);invariants(f.s);
});
test('traspasar una hipoteca cobra interés y permite amortizar de inmediato solo el principal',()=>{
  const f=fixtures();f.s.phase='end';f.s.deeds[37].owner=f.a.id;f.move('mortgage',{tile:37});
  f.move('offer',{to:f.b.id,give:{tiles:[37]},want:{cash:10}});
  f.move('accept',{offerId:f.s.offers[0].id},f.b);assert.equal(f.b.cash,1472);
  assert.equal(publicView(f.s).deeds[37].redeemCost,175);
  f.move('redeem',{tile:37},f.b);assert.equal(f.b.cash,1297);assert.equal(f.s.deeds[37].mortgaged,false);
  invariants(f.s);
});
test('sin casas para desmontar un hotel se liquida todo el grupo a mitad de coste',()=>{
  const f=fixtures();
  f.s.deeds[1]={owner:f.a.id,level:5,mortgaged:false};f.s.deeds[3]={owner:f.a.id,level:4,mortgaged:false};
  f.s.bank.houses=2;f.s.bank.hotels=11;f.move('sell',{tile:1});
  assert.equal(f.a.cash,1725);assert.equal(f.s.deeds[1].level,0);assert.equal(f.s.deeds[3].level,0);
  assert.equal(f.s.bank.houses,6);assert.equal(f.s.bank.hotels,12);
  assert.deepEqual(f.s.events.at(-1).developments,[{tile:1,from:5,to:0},{tile:3,from:4,to:0}]);
});
test('oferta privada, contraoferta, aceptación atómica y caducidad por falta de activos',()=>{
  const f=fixtures();f.s.phase='end';f.s.deeds[1].owner=f.a.id;f.s.deeds[3].owner=f.b.id;
  forceCard(f.s,'chance-pass');f.a.cards.push(f.s.decks.chance.shift());
  f.move('offer',{to:f.b.id,give:{tiles:[1],cards:['chance-pass']},want:{cash:55}});
  assert(!('offers' in publicView(f.s)));assert.equal(personalView(f.s,f.c).offers.length,0);
  const opened=publicView(f.s).events.at(-1);assert.equal(opened.type,'trade-open');assert.equal(opened.fromName,f.a.name);
  for(const key of ['give','want','offerId','fees'])assert(!(key in opened));
  const [pending]=tvPendingTrades(f.s);
  assert.deepEqual(pending.give,{cash:0,tiles:[1],cards:['chance-pass']});
  assert.equal(pending.tradeKind,'mixed');
  assert.equal(pending.seq,opened.seq);
  assert.deepEqual(personalView(f.s,f.b).targets,[]);
  assert(personalView(f.s,f.b).actions.includes('counter-offer'));
  const initial=f.s.offers[0].id;assert.throws(()=>f.move('accept',{offerId:initial},f.c));
  f.move('offer',{replace:initial,to:f.a.id,give:{cash:45},want:{tiles:[1],cards:['chance-pass']}},f.b);
  assert.equal(f.s.events.at(-1).type,'trade-counter');assert(!('give' in publicView(f.s).events.at(-1)));
  const id=f.s.offers[0].id;f.move('accept',{offerId:id});assert.equal(f.s.deeds[1].owner,f.b.id);
  const confirmed=f.s.events.at(-1);
  assert.equal(confirmed.type,'trade');assert.deepEqual(confirmed.give,{cash:45,tiles:[],cards:[]});
  assert.deepEqual(confirmed.want,{cash:0,tiles:[1],cards:['chance-pass']});assert.equal(confirmed.fromName,f.b.name);
  assert.equal(confirmed.toName,f.a.name);assert.deepEqual(confirmed.fees,{from:0,to:0});
  assert.deepEqual(f.b.cards,['chance-pass']);assert.equal(f.a.cash,1545);
  assert.throws(()=>f.move('accept',{offerId:id}));assert.equal(f.b.cash,1455);
  f.move('offer',{to:f.b.id,give:{cash:60},want:{tiles:[1]}});
  f.move('build',{tile:3},f.b);assert.equal(f.s.offers.length,0);invariants(f.s);
});
test('las ofertas validan duplicados, fondos, propiedad y contraparte sin mutar',()=>{
  const f=fixtures();f.s.phase='end';const before=JSON.stringify(publicView(f.s));
  for(const give of [{cash:-3},{cash:1.5},{cash:999999},{tiles:[9,9]},{tiles:[9]},{cards:['inventada']}])
    assert.throws(()=>f.move('offer',{to:f.b.id,give,want:{cash:1}}));
  assert.equal(JSON.stringify(publicView(f.s)),before);assert.equal(f.s.offers.length,0);
});
test('solo se negocia con el jugador activo al final de su turno',()=>{
  const f=fixtures();const input={to:f.b.id,give:{cash:45},want:{}};
  for (const phase of ['roll','purchase','auction','debt','finished']) {
    f.s.phase=phase;f.s.debt=phase==='debt'?{debtor:f.a.id,creditor:f.b.id,amount:2000}:null;
    assert.throws(()=>f.move('offer',input));
    assert.deepEqual(personalView(f.s,f.a).targets,[]);
  }
  f.s.phase='end';f.s.debt=null;
  assert.deepEqual(personalView(f.s,f.b).targets,[]);
  assert(!personalView(f.s,f.b).actions.includes('offer'));
  assert.throws(()=>f.move('offer',{...input,to:f.a.id},f.b));
  assert.throws(()=>f.move('offer',{...input,to:f.c.id},f.b));
  f.move('offer',input);const offerId=f.s.offers[0].id;
  f.s.phase='roll';
  for (const [op,p] of [['accept',f.b],['reject',f.b],['cancel-offer',f.a]])assert.throws(()=>f.move(op,{offerId},p));
  assert.throws(()=>f.move('offer',{...input,to:f.a.id,replace:offerId},f.b));
  assert.deepEqual(personalView(f.s,f.b).offers,[]);
});
test('rechazo, retirada y cierre de la ventana anuncian solo los participantes',()=>{
  for (const op of ['reject','cancel-offer','end-turn']) {
    const f=fixtures();f.s.phase='end';
    const window=publicView(f.s).tradeWindow;
    f.move('offer',{to:f.b.id,give:{cash:333},want:{}});
    const offerId=f.s.offers[0].id;f.move(op,{offerId},op==='reject'?f.b:f.a);
    const e=f.s.events.findLast(e=>e.type.startsWith('trade-'));
    assert.equal(e.type,{'reject':'trade-reject','cancel-offer':'trade-cancel','end-turn':'trade-expire'}[op]);
    assert(!JSON.stringify(e).includes('333'));assert(!JSON.stringify(e).includes(offerId));
    assert.equal(f.s.offers.length,0);
    if(op==='end-turn') {
      assert.equal(f.s.turnId,f.b.id);assert.equal(f.s.phase,'roll');
      f.s.phase='end';assert.notEqual(publicView(f.s).tradeWindow,window);assert.throws(()=>f.move('accept',{offerId},f.b));
    }
  }
});
test('el bot espera a que el móvil responda sin cancelar ni repetir la propuesta',()=>{
  const f=fixtures(2);f.s.turn=12;f.s.phase='end';f.s.deeds[1].owner=f.a.id;f.s.deeds[3].owner=f.b.id;
  const memory={},actors=[f.a.id];
  assert(autoStep(f.s,memory,actors));assert.equal(f.s.offers[0].to,f.b.id);
  const [offer]=f.s.offers;
  for(let i=0;i<30;i++)assert(!autoStep(f.s,memory,actors));
  assert.deepEqual(f.s.offers,[offer]);
  f.move('reject',{offerId:offer.id},f.b);
  assert(autoStep(f.s,memory,actors));
  assert.equal(f.s.phase,'roll');assert.equal(f.s.turnId,f.b.id);assert.equal(f.s.offers.length,0);
});
test('hipotecar para un alquiler pendiente conserva el dinero hasta que se pulsa pagar',()=>{
  const f=fixtures();
  f.a.cash=0;f.s.deeds[5].owner=f.b.id;f.s.deeds[15].owner=f.a.id;
  landOn(f,5);const {debt}=f.s;assert.equal(debt.amount,25);
  assert.throws(()=>f.move('pay-debt'));assert.throws(()=>f.move('pay-debt',{},f.b));
  f.move('mortgage',{tile:15});
  assert.equal(f.s.debt,debt);assert.equal(f.a.cash,100);assert.equal(f.b.cash,1500);
  f.move('pay-debt');
  assert.equal(f.s.debt,null);assert.equal(f.a.cash,75);assert.equal(f.b.cash,1525);
  const payment=f.s.events.at(-1);
  assert.deepEqual([payment.type,payment.payer,payment.recipient,payment.amount,payment.source],
    ['transfer',f.a.id,f.b.id,25,'rent']);
  assert.throws(()=>f.move('pay-debt'));
});
test('la liquidación elige las ventas legales más baratas y conserva la deuda hasta pagarla',()=>{
  const f=fixtures(),{s,a,b}=f;
  s.bank.flow+=a.cash-55;a.cash=55;
  for(const id of [1,3,11,13,14])Object.assign(s.deeds[id],{owner:a.id,level:1});
  s.bank.houses-=5;
  s.deeds[5].owner=a.id;
  landOn(f,38);
  const debt=s.debt;
  const {sell,mortgage}=personalView(s,a).debtQuotes;
  assert.deepEqual(sell.sold,[
    {tile:1,from:1,to:0,amount:25},{tile:3,from:1,to:0,amount:25},
  ]);
  assert.deepEqual([sell.mortgaged,sell.gained,sell.cashAfter,sell.required],[[],50,105,100]);
  assert.deepEqual(mortgage.mortgaged,[{tile:5,amount:100}]);
  assert.equal(s.deeds[1].level,1);
  assert.equal(s.deeds[5].mortgaged,false);
  assert.equal(a.cash,55);
  assert.deepEqual(personalView(s,b).debtQuotes,{});
  assert.throws(()=>f.move('auto-liquidate',{priority:'sell'},b));
  assert.throws(()=>f.move('auto-liquidate',{priority:'other'}));

  f.move('auto-liquidate',{priority:'sell',tiles:[14],gained:1000});
  assert.equal(a.cash,105);
  assert.equal(s.bank.houses,29);
  assert.equal(s.deeds[11].level,1);
  assert.equal(s.debt,debt);
  assert.deepEqual(publicView(s).events.at(-1).debtLiquidation,sell);
  assert.deepEqual(personalView(s,a).debtQuotes,{});
  assert.throws(()=>f.move('auto-liquidate',{priority:'sell'}));
  f.move('pay-debt');
  assert.equal(a.cash,5);
  assert.equal(s.debt,null);
  invariants(s);
});
test('sin edificios se cotizan solo las hipotecas y de menor a mayor importe',()=>{
  const f=fixtures(),{s,a}=f;
  s.bank.flow+=a.cash-10;a.cash=10;
  for(const id of [3,5,12,39])s.deeds[id].owner=a.id;
  landOn(f,38);
  const {debtQuotes}=personalView(s,a);
  assert.deepEqual(Object.keys(debtQuotes),['mortgage']);
  assert.deepEqual(debtQuotes.mortgage.mortgaged,[{tile:3,amount:30},{tile:12,amount:75}]);
  f.move('auto-liquidate',{priority:'mortgage'});
  assert.equal(a.cash,115);
  assert.equal(s.deeds[39].mortgaged,false);
  assert.equal(s.deeds[12].mortgaged,true);
  invariants(s);
});
test('el comprador puede reunir fondos automáticamente y confirmar la compra después',()=>{
  const f=fixtures(),{s,a,b}=f;
  s.bank.flow+=a.cash-12;a.cash=12;
  s.deeds[6].owner=a.id;s.deeds[5].owner=b.id;
  landOn(f,3);
  const {actions,debtQuotes}=personalView(s,a);
  assert(actions.includes('auto-liquidate'));
  assert(!actions.includes('buy'));
  assert.deepEqual(debtQuotes.mortgage,{
    purpose:'purchase',tile:3,required:60,sold:[],mortgaged:[{tile:6,amount:50}],gained:50,cashAfter:62,
  });
  assert.throws(()=>f.move('auto-liquidate',{priority:'mortgage'},b));
  f.move('auto-liquidate',{priority:'mortgage'});
  assert.equal(s.phase,'purchase');
  assert.equal(s.deeds[3].owner,null);
  assert.equal(a.cash,62);
  assert.deepEqual(publicView(s).events.at(-1).debtLiquidation,debtQuotes.mortgage);
  assert(!personalView(s,a).actions.includes('auto-liquidate'));
  f.move('buy');
  assert.equal(s.deeds[3].owner,a.id);
  assert.equal(a.cash,2);
  invariants(s);
});
test('reunir la fianza voluntaria conserva las opciones de salida',()=>{
  const f=fixtures(),{s,a}=f;
  s.bank.flow+=a.cash-20;a.cash=20;a.position=10;a.jailed=true;
  s.deeds[1].owner=a.id;
  const {debtQuotes}=personalView(s,a);
  assert.deepEqual(debtQuotes.mortgage,{
    purpose:'jail',required:50,sold:[],mortgaged:[{tile:1,amount:30}],gained:30,cashAfter:50,
  });
  f.move('auto-liquidate',{priority:'mortgage'});
  assert.equal(s.phase,'roll');
  assert.equal(s.debt,null);
  assert.equal(a.jailed,true);
  assert(personalView(s,a).actions.includes('pay-jail'));
  f.move('pay-jail');
  assert.equal(a.jailed,false);
  assert.equal(a.cash,0);
  invariants(s);
});
test('el servidor exige la revisión que el deudor vio al confirmar',()=>{
  const f=fixtures(),{s,a}=f;
  a.cash=0;s.deeds[5].owner=a.id;
  landOn(f,38);
  const quotedRevision=s.revision;
  const quote=personalView(s,a).debtQuotes.mortgage;
  s.revision++;
  const room={match:{engine:s}};
  const rules=createRules();
  const confirm=revision=>rules.action({room,player:{id:a.id,playing:true},role:'player',
    type:'auto-liquidate',payload:{priority:'mortgage',revision}});
  assert.throws(()=>confirm(quotedRevision),{code:'STALE_STATE'});
  assert.equal(s.deeds[5].mortgaged,false);
  assert.equal(a.cash,0);
  confirm(s.revision);
  assert.deepEqual(room.match.tvData.events.at(-1).debtLiquidation,quote);
  assert.equal(a.cash,100);
});
test('al priorizar hipotecas se vuelven a considerar los títulos que desbloquea una venta',()=>{
  const f=fixtures(),{s,a}=f;
  s.bank.flow+=a.cash-45;a.cash=45;
  for(const id of [1,3,6,8,9])Object.assign(s.deeds[id],{owner:a.id,level:Number(id===1||id===6)});
  s.bank.houses-=2;
  landOn(f,38);
  const quote=personalView(s,a).debtQuotes.mortgage;
  assert.deepEqual(quote.sold,[{tile:1,from:1,to:0,amount:25}]);
  assert.deepEqual(quote.mortgaged,[{tile:1,amount:30}]);
  assert.equal(quote.cashAfter,100);
});
test('la liquidación respeta las existencias de hoteles y rechaza presupuestos insuficientes',()=>{
  const f=fixtures(),{s,a}=f;
  a.cash=0;
  Object.assign(s.deeds[1],{owner:a.id,level:5});
  Object.assign(s.deeds[3],{owner:a.id,level:4});
  Object.assign(s.bank,{houses:2,hotels:11});
  landOn(f,4);
  const quote=personalView(s,a).debtQuotes.sell;
  assert.deepEqual(quote.sold,[{tile:1,from:5,to:0,amount:125},{tile:3,from:4,to:0,amount:100}]);
  f.move('auto-liquidate',{priority:'sell'});
  assert.deepEqual([s.bank.houses,s.bank.hotels,a.cash],[6,12,225]);

  const short=fixtures();
  short.a.cash=0;short.s.deeds[1].owner=short.a.id;
  landOn(short,38);
  const before=publicView(short.s);
  assert.equal(personalView(short.s,short.a).debtQuotes.mortgage.cashAfter,30);
  assert.throws(()=>short.move('auto-liquidate',{priority:'mortgage'}),/no cubren la deuda/);
  assert.deepEqual(publicView(short.s),before);
});
test('la IA no repite un trato rechazado y deja descansar al rival antes de otro trato',()=>{
  const f=fixtures(2);f.s.turn=12;f.s.phase='end';f.s.deeds[1].owner=f.a.id;f.s.deeds[3].owner=f.b.id;
  const memory={};
  assert(autoStep(f.s,memory,[f.a.id]));
  const {id,to,give,want}=f.s.offers[0];
  f.move('reject',{offerId:id},f.b);
  const different={to,give:{cash:50,tiles:[],cards:[]},want:{cash:0,tiles:[],cards:[]}};
  assert(!canRepeatBotOffer(f.s,f.a.id,different));
  f.s.turn+=4;f.s.tradeWindow++;
  assert(canRepeatBotOffer(f.s,f.a.id,different));
  assert(!canRepeatBotOffer(f.s,f.a.id,{to,give:{...give,cash:give.cash+10},want}));
  assert(autoStep(f.s,memory,[f.a.id]));
  assert.equal(f.s.phase,'roll');
  assert.equal(f.s.offers.length,0);
});
test('la bancarrota ante otro jugador le entrega todos los bienes y liquida los edificios a mitad de coste',()=>{
  const f=fixtures(),{s,a,b}=f;
  s.bank.flow+=a.cash-31;a.cash=31;
  Object.assign(s.deeds[1],{owner:a.id,mortgaged:true});
  s.deeds[5].owner=a.id;
  for(const [id,level] of [[6,4],[8,5],[9,4]])Object.assign(s.deeds[id],{owner:a.id,level});
  for(const [id,level] of [[37,4],[39,5]])Object.assign(s.deeds[id],{owner:b.id,level});
  s.bank.houses-=12;s.bank.hotels-=2;
  for(const deck of ['chance','chest']){
    forceCard(s,deck+'-pass');a.cards.push(s.decks[deck].shift());
  }
  landOn(f,39);
  assert.equal(s.debt.creditor,b.id);
  f.move('bankrupt');

  assert(a.bankrupt);
  assert.equal(a.cash,0);assert.deepEqual(a.cards,[]);
  assert.equal(s.deeds[1].owner,b.id);assert(s.deeds[1].mortgaged);
  for(const id of [5,6,8,9])assert.deepEqual(s.deeds[id],{owner:b.id,level:0,mortgaged:false});
  assert.deepEqual([s.deeds[37].level,s.deeds[39].level],[4,5]);
  assert.deepEqual([s.bank.houses,s.bank.hotels],[28,11]);
  assert.deepEqual(b.cards,['chance-pass','chest-pass']);
  assert.equal(b.cash,1500+31+325-3);
  const bankruptcy=s.events.find(event=>event.type==='bankrupt');
  assert.deepEqual(bankruptcy.developments,[
    {tile:6,from:4,to:0},{tile:8,from:5,to:0},{tile:9,from:4,to:0},
  ]);
  assert.deepEqual(bankruptcy.liquidation,{
    creditor:b.id,tiles:[1,5,6,8,9],cards:['Salvoconducto de la redacción','Salvoconducto del vecindario'],cash:31,proceeds:325,
  });
  assert.deepEqual(s.events.filter(event=>event.source==='bankrupt').map(event=>[event.payer,event.recipient,event.amount]),[
    [a.id,b.id,31],[null,b.id,325],
  ]);
  assert.equal(s.turnId,b.id);assert.throws(()=>f.move('roll'));
  invariants(s);
});
test('bancarrota con la banca subasta los bienes y continúa con el siguiente participante',()=>{
  const f=fixtures();f.a.cash=1;f.s.deeds[1].owner=f.a.id;landOn(f,4);
  assert.equal(f.s.debt.creditor,null);f.move('bankrupt');assert.equal(f.s.phase,'auction');
  f.move('bid',{amount:25},f.b);f.move('pass',{},f.c);
  assert.equal(f.s.deeds[1].owner,f.b.id);assert.equal(f.s.turnId,f.b.id);
});
test('último solvente recibe la victoria y el servidor rechaza acciones posteriores',()=>{
  const f=fixtures(2);f.a.cash=0;landOn(f,4);f.move('bankrupt');
  assert.equal(f.s.winner,f.b.id);assert.equal(f.s.phase,'finished');assert.throws(()=>f.move('roll',{},f.b));
});
test('adaptador exige revisión, rol y al menos dos plazas contando las CPU seleccionadas',()=>{
  const rules=createRules({random:seeded(1)}),players=[{id:'h',name:'Humana'}];
  assert.throws(()=>rules.start({players,settings:{botCount:0}}));
  const room={match:rules.start({players,settings:{botCount:1}})};
  assert.equal(room.match.publicData.players.length,2);assert(!room.match.privateData['bot-1']);
  assert.equal(room.match.publicData.players.find(p=>p.bot).name,'CPU 1');
  assert.throws(()=>rules.start({players:Array.from({length:8},(_,i)=>({id:String(i)})),settings:{botCount:1}}));
  assert.throws(()=>rules.action({room,player:{id:'h',playing:true},role:'player',type:'roll',payload:{revision:-1}}),{code:'STALE_STATE'});
  assert.throws(()=>rules.action({room,role:'tv',type:'roll',payload:{revision:0}}),{code:'FORBIDDEN'});
});
test('la bancarrota voluntaria fuera de turno conserva una compra ajena y después subasta los títulos',()=>{
  const f=fixtures();landOn(f,3);
  f.s.deeds[1].owner=f.b.id;
  assert(personalView(f.s,f.b).actions.includes('bankrupt'));
  f.move('bankrupt',{},f.b);
  assert.equal(f.s.phase,'purchase');assert.equal(f.s.turnId,f.a.id);
  f.move('buy');assert.equal(f.s.phase,'auction');assert.equal(f.s.auction.tile,1);
});
test('la salida del líder recupera a quienes quedaron fuera por precio y respeta el turno vigente',()=>{
  const f=fixtures(4),d=f.s.players[3];
  f.a.cash=10;f.s.turnId=d.id;f.s.phase='purchase';d.position=3;
  f.move('decline',{},d);f.move('pass',{},d);f.move('bid',{amount:5});f.move('bid',{amount:100},f.b);
  assert(!f.s.auction.eligible.includes(f.a.id));
  assert.equal(f.s.auction.turnId,f.c.id);
  f.move('bankrupt',{},f.b);
  assert.equal(f.s.auction.bid,0);
  assert.deepEqual(f.s.auction.eligible,[f.a.id,f.c.id]);
  assert.equal(f.s.auction.turnId,f.c.id);
  f.move('bankrupt',{},f.c);
  assert.equal(f.s.auction.turnId,f.a.id);
  f.move('bid',{amount:1});
  assert.equal(f.s.deeds[3].owner,f.a.id);
});
test('las obras de barrio aplican el presupuesto completo o conservan el estado',()=>{
  const f=fixtures();for(const id of [1,3])f.s.deeds[id].owner=f.a.id;
  f.move('build',{tile:1});
  assert(!personalView(f.s,f.a).properties.build.includes(1));
  const {build}=personalView(f.s,f.a).districtWorks[1];
  assert.equal(build.amount,-150);
  assert.deepEqual(build.developments,[{tile:1,from:1,to:2},{tile:3,from:0,to:2}]);
  const available=f.s.bank.houses;f.s.bank.houses=2;
  assert.throws(()=>f.move('build-district',{tile:1}));
  assert.equal(f.s.deeds[3].level,0);assert.equal(f.a.cash,1450);
  f.s.bank.houses=available;f.move('build-district',{tile:1});
  assert.equal(f.s.bank.houses,28);assert.equal(f.a.cash,1300);
  assert.deepEqual(f.s.events.at(-1).developments,build.developments);
  f.move('sell',{tile:3});
  assert.equal(personalView(f.s,f.a).districtWorks[3].sell.amount,75);
  f.move('sell-district',{tile:3});
  assert.equal(f.s.deeds[1].level,0);assert.equal(f.s.deeds[3].level,0);
  assert.equal(f.s.bank.houses,32);assert.equal(f.a.cash,1400);invariants(f.s);
});
test('el bot construye en todo el barrio en una operación si habría mejorado cada calle',()=>{
  const {s,a}=fixtures();
  a.bot=true;
  for(const id of [6,8,9])s.deeds[id].owner=a.id;
  const memory={};
  assert(autoStep(s,memory,[a.id]));
  const event=s.events.at(-1);
  assert.equal(event.type,'build');
  assert.deepEqual(event.developments,[6,8,9].map(tile=>({tile,from:0,to:1})));
  assert.equal(event.amount,-150);
  assert.equal(memory.managed.get(a.id),3);
  invariants(s);
});
test('el bot construye por separado si la reserva solo le permite dos casas del barrio',()=>{
  const {s,a}=fixtures();
  a.bot=true;
  s.bank.flow+=a.cash-190;a.cash=190;
  for(const id of [6,8,9])s.deeds[id].owner=a.id;
  const memory={};
  for(let i=0;i<2;i++){
    assert(autoStep(s,memory,[a.id]));
    assert.equal(s.events.at(-1).developments.length,1);
  }
  assert.equal(memory.managed.get(a.id),2);
  assert.equal([6,8,9].reduce((total,id)=>total+s.deeds[id].level,0),2);
  invariants(s);
});
test('el bot conserva las obras individuales cuando su siguiente prioridad está en otro barrio',()=>{
  const {s,a}=fixtures();
  a.bot=true;
  for(const [id,level] of [[1,1],[3,2],[6,0],[8,0],[9,0]])Object.assign(s.deeds[id],{owner:a.id,level});
  s.bank.houses-=3;
  const memory={};
  assert(autoStep(s,memory,[a.id]));
  assert.deepEqual(s.events.at(-1).developments,[{tile:9,from:0,to:1}]);
  assert(autoStep(s,memory,[a.id]));
  assert.deepEqual(s.events.at(-1).developments,[{tile:1,from:1,to:2}]);
  invariants(s);
});
test('simulaciones reproducibles de dos a ocho plazas terminan con un único ganador',()=>{
  for(let seed=1;seed<=7;seed++)assert(simulate(seed,seed+1).winner);
  assert.deepEqual(simulate(65,3),simulate(65,3));
});

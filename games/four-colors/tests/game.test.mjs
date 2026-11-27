import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDeck,cardPoints} from '../domain/cards.mjs';
import {createRules,DEFAULT_SETTINGS,publish,playableCards,updateSettings} from '../domain/game.mjs';
import {GameHub} from '../domain/hub.mjs';

const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
function fixture(hands,changes={}){
  const rules=createRules({integer:n=>n-1}),players=hands.map((_,index)=>({id:`p${index}`,name:`Persona ${index}`,playing:true}));
  const settings={...DEFAULT_SETTINGS,...changes},match=rules.start({players,settings}),deck=createDeck();
  const get=face=>{const index=deck.findIndex(card=>card.face===face);assert.ok(index>=0,face);return deck.splice(index,1)[0];};
  match.discard=[get('red-5')];match.privateData=Object.fromEntries(players.map((player,index)=>[player.id,{hand:hands[index].map(get)}]));match.deck=deck;match.color='red';publish(match);
  match.handStats=Object.fromEntries(players.map(player=>[player.id,{cardsReceived:match.privateData[player.id].hand.length,maxHandSize:match.privateData[player.id].hand.length}]));
  const room={match,players:new Map(players.map(player=>[player.id,player]))};
  const act=(index,type,payload={})=>rules.action({room,player:players[index],role:'player',type,payload:{revision:match.revision,...payload}});
  const play=(index,face,options={})=>act(index,'play',{cardId:match.privateData[`p${index}`].hand.find(card=>card.face===face)?.id,...options});
  return {rules,match,room,players,act,play};
}
const conservation=match=>{
  const cards=[...match.deck,...match.discard,...Object.values(match.privateData).flatMap(data=>data.hand)];
  assert.equal(cards.length,108);assert.equal(new Set(cards.map(card=>card.id)).size,108);
};
test('108 cartas, 54 caras, reparto a 10 sin duplicar cartas',()=>{
  const deck=createDeck();assert.equal(deck.length,108);assert.equal(new Set(deck.map(card=>card.face)).size,54);
  assert.equal(deck.filter(card=>card.face==='red-0').length,1);assert.equal(deck.filter(card=>card.value==='draw4').length,4);
  const rules=createRules(),match=rules.start({players:Array.from({length:10},(_,i)=>({id:String(i)})),settings:{...DEFAULT_SETTINGS}});
  assert.ok(Object.values(match.privateData).every(data=>data.hand.length===7));conservation(match);
});
test('turnos, revisión, cartas ajenas y acciones TV se validan antes de mutar',()=>{
  const f=fixture([['red-1','blue-3'],['green-3','yellow-2']]);
  assert.throws(()=>f.play(1,'green-3'),{code:'NOT_YOUR_TURN'});
  assert.throws(()=>f.act(0,'play',{cardId:f.match.privateData.p1.hand[0].id}));
  assert.throws(()=>f.act(0,'draw',{revision:-1}),{code:'STALE_TURN'});
  assert.throws(()=>f.rules.action({room:f.room,role:'tv',type:'play',payload:{revision:0}}),{code:'FORBIDDEN'});
  assert.equal(f.match.revision,0);conservation(f.match);
});
test('se juega por color, número, símbolo y comodín; +4 permite tener color activo',()=>{
  const f=fixture([['red-1','blue-5','wild-draw4','wild-wild','green-2'],['green-1']]);
  assert.deepEqual(playableCards(f.match,'p0').map(c=>c.face),['red-1','blue-5','wild-draw4','wild-wild']);
  conservation(f.match);
});

for(const colorChoice of ['manual','random'])test(`+4 con otra carta del color activo: jugada y penalización con color ${colorChoice}`,()=>{
  const f=fixture([['red-1','wild-draw4'],['green-1'],['yellow-2']],{colorChoice});
  const card=f.match.privateData.p0.hand.find(card=>card.value==='draw4');
  assert.ok(f.match.privateData.p0.playable.includes(card.id),'El móvil recibe el +4 como jugable');
  assert.throws(()=>f.act(0,'draw'),/Tienes una carta/);
  assert.throws(()=>f.act(0,'pass'),/No puedes pasar/);
  f.play(0,'wild-draw4',{color:'green',announce:true});
  assert.equal(f.match.discard.at(-1).id,card.id);assert.equal(f.match.color,colorChoice==='manual'?'green':'blue');
  assert.equal(f.match.pendingDraw,4);assert.equal(f.match.publicData.turnId,'p1');
  assert.deepEqual(f.match.privateData.p0.hand.map(card=>card.face),['red-1']);
  f.act(1,'draw');assert.equal(f.match.privateData.p1.hand.length,5);
  assert.equal(f.match.pendingDraw,0);assert.equal(f.match.publicData.turnId,'p2');conservation(f.match);
});

test('+4 con color activo sigue respetando los modos de acumulación y el turno',()=>{
  for(const stackMode of ['none','same','mixed'])for(const first of ['red-draw2','wild-draw4']){
    const f=fixture([[first,'blue-2'],['red-3','wild-draw4'],['yellow-2']],{stackMode});
    const card=f.match.privateData.p1.hand.find(card=>card.value==='draw4');
    assert.ok(!f.match.privateData.p1.playable.includes(card.id),'Solo se habilita en el turno propio');
    f.play(0,first,{color:'red'});
    const allowed=stackMode==='mixed'||stackMode==='same'&&first==='wild-draw4';
    assert.equal(f.match.privateData.p1.playable.includes(card.id),allowed);
    if(allowed){
      f.play(1,'wild-draw4',{color:'blue'});assert.equal(f.match.pendingDraw,first==='red-draw2'?6:8);
      assert.equal(f.match.publicData.turnId,'p2');
    }else{
      const before=JSON.stringify(f.match);assert.throws(()=>f.play(1,'wild-draw4',{color:'blue'}),/no se puede jugar/);
      assert.equal(JSON.stringify(f.match),before,'Una acumulación prohibida no modifica la partida');
    }
    conservation(f.match);
  }
});
for(const value of ['skip','reverse'])test(`${value} devuelve el turno con dos y aplica su efecto con tres`,()=>{
  const two=fixture([[`red-${value}`,'blue-2'],['green-2']]);two.play(0,`red-${value}`);assert.equal(two.match.publicData.turnId,'p0');
  const three=fixture([[`red-${value}`,'blue-2'],['green-2'],['yellow-2']]);three.play(0,`red-${value}`);assert.equal(three.match.publicData.turnId,'p2');
});
for(const penaltySkip of [true,false])test(`pagar +2 con salto ${penaltySkip}`,()=>{
  const f=fixture([['red-draw2','blue-2'],['red-3'],['yellow-2']],{penaltySkip});
  f.play(0,'red-draw2');assert.equal(f.match.pendingDraw,2);f.act(1,'draw');assert.equal(f.match.privateData.p1.hand.length,3);
  assert.equal(f.match.publicData.turnId,penaltySkip?'p2':'p1');assert.equal(f.match.pendingDraw,0);conservation(f.match);
});
test('acumulación desactivada, del mismo tipo y mixta en ambas direcciones',()=>{
  const none=fixture([['red-draw2','blue-2'],['wild-draw4','green-draw2']]);none.play(0,'red-draw2');assert.equal(playableCards(none.match,'p1').length,0);
  const same=fixture([['red-draw2','blue-2'],['wild-draw4','green-draw2','green-2']],{stackMode:'same'});same.play(0,'red-draw2');assert.deepEqual(playableCards(same.match,'p1').map(c=>c.value),['draw2']);same.play(1,'green-draw2');assert.equal(same.match.pendingDraw,4);
  for(const first of ['red-draw2','wild-draw4']){
    const second=first==='red-draw2'?'wild-draw4':'green-draw2';
    const f=fixture([[first,'blue-2'],[second,'green-2'],['blue-1']],{stackMode:'mixed'});
    f.play(0,first,{color:'yellow'});f.play(1,second,{color:'green'});assert.equal(f.match.pendingDraw,6);f.act(2,'draw');assert.equal(f.match.privateData.p2.hand.length,7);conservation(f.match);
  }
});
test('elección manual atómica y elección aleatoria de color autoritativa',()=>{
  const f=fixture([['wild-wild','green-2'],['yellow-2']]);assert.throws(()=>f.play(0,'wild-wild',{color:'pink'}));assert.equal(f.match.revision,0);
  f.play(0,'wild-wild',{color:'blue'});assert.equal(f.match.color,'blue');
  const random=fixture([['wild-wild','green-2'],['yellow-2']],{colorChoice:'random'});random.play(0,'wild-wild',{color:'red'});assert.equal(random.match.color,'blue');
});
test('límite predeterminado 2, robo hasta jugable y obligación de jugar la carta robada',()=>{
  const f=fixture([['blue-3'],['yellow-2']]);
  const arrange=faces=>{const drawn=faces.map(face=>{const index=f.match.deck.findIndex(c=>c.face===face);return f.match.deck.splice(index,1)[0];});f.match.deck.push(...drawn.reverse());};
  arrange(['blue-1','green-1','red-2']);f.act(0,'draw');assert.equal(f.match.privateData.p0.hand.length,3);assert.equal(f.match.publicData.turnId,'p0');
  assert.equal(f.match.publicData.awaitingPass,true);const pendingRevision=f.match.revision;
  assert.throws(()=>f.act(0,'draw'),/Confirma el pase/);assert.equal(f.match.revision,pendingRevision);
  f.act(0,'pass');assert.equal(f.match.publicData.turnId,'p1');assert.equal(f.match.publicData.awaitingPass,false);conservation(f.match);
  const unlimited=fixture([['blue-3'],['yellow-2']],{drawMode:'until'});
  const take=face=>unlimited.match.deck.splice(unlimited.match.deck.findIndex(c=>c.face===face),1)[0];
  const cards=['green-1','yellow-1','blue-1','red-2'].map(take);unlimited.match.deck.push(...cards.reverse());unlimited.act(0,'draw');
  assert.equal(unlimited.match.privateData.p0.hand.length,5);assert.equal(unlimited.match.publicData.turnId,'p0');assert.equal(playableCards(unlimited.match,'p0')[0].face,'red-2');
  const revision=unlimited.match.revision;assert.throws(()=>unlimited.act(0,'pass'),/No puedes pasar/);assert.equal(unlimited.match.revision,revision);assert.equal(unlimited.match.publicData.turnId,'p0');
  unlimited.play(0,'red-2');assert.equal(unlimited.match.publicData.turnId,'p1');conservation(unlimited.match);
});

test('no permite pasar con cartas jugables antes de robar ni para evitar una acumulación',()=>{
  const f=fixture([['red-1','blue-3'],['green-1']]);assert.throws(()=>f.act(0,'pass'),/No puedes pasar/);assert.equal(f.match.revision,0);
  const debt=fixture([['red-draw2','blue-3'],['green-draw2','yellow-7']],{stackMode:'mixed'});debt.play(0,'red-draw2');const revision=debt.match.revision;
  assert.throws(()=>debt.act(1,'pass'),/No puedes pasar/);assert.equal(debt.match.revision,revision);assert.equal(debt.match.pendingDraw,2);
});
test('recicla todo el descarte excepto la última carta y evita bucles sin suministro',()=>{
  const f=fixture([['blue-3'],['yellow-2']],{drawMode:'until'}),top=f.match.discard[0];
  f.match.discard=[...f.match.deck,top];f.match.deck=[];f.act(0,'draw');assert.equal(f.match.recycleCount,1);assert.equal(f.match.discard.at(-1).id,top.id);conservation(f.match);
  const empty=fixture([['blue-3'],['yellow-2']],{drawMode:'until'});empty.match.deck=[];
  empty.act(0,'draw');empty.act(0,'pass');assert.equal(empty.act(1,'draw'),null);assert.ok(!empty.match.finished);
  const result=empty.act(1,'pass');assert.deepEqual(result,{winners:[],scores:{},handStats:{p0:{cardsReceived:1,maxHandSize:1},p1:{cardsReceived:1,maxHandSize:1}},matchStats:{cardsPlayed:0,recycleCount:0}});
});

test('cuenta cada restablecimiento y solo baraja descartes, conservando la superior y las manos',()=>{
  const f=fixture([['blue-3'],['yellow-2']],{drawMode:'until'}),top=f.match.discard[0],firstHands=f.match.privateData.p0.hand.map(c=>c.id);
  f.match.discard=[...f.match.deck,top];f.match.deck=[];
  const discarded=new Set(f.match.discard.slice(0,-1).map(c=>c.id)),otherHand=structuredClone(f.match.privateData.p1.hand);
  assert.equal(f.match.recycleCount,0);f.act(0,'draw');assert.equal(f.match.publicData.recycleCount,1);assert.equal(f.match.discard.at(-1).id,top.id);
  assert.deepEqual(f.match.privateData.p1.hand,otherHand);assert.ok(f.match.privateData.p0.hand.filter(c=>!firstHands.includes(c.id)).every(c=>discarded.has(c.id)));
  assert.ok(f.match.deck.every(c=>discarded.has(c.id)));conservation(f.match);
  f.match.discard=[...f.match.deck,top];f.match.deck=[];f.match.turn=1;f.match.drawnId=null;publish(f.match);f.act(1,'draw');
  assert.equal(f.match.publicData.recycleCount,2);assert.equal(f.match.discard.at(-1).id,top.id);
  const held=new Set(Object.values(f.match.privateData).flatMap(data=>data.hand.map(c=>c.id)));assert.ok(f.match.deck.every(c=>!held.has(c.id)));conservation(f.match);
});

test('el total de descartadas cuenta la inicial y cada jugada, y permanece al reciclar el mazo',()=>{
  const f=fixture([['red-1','blue-3'],['blue-2']]);assert.equal(f.match.publicData.totalDiscarded,1);
  f.play(0,'red-1');assert.equal(f.match.publicData.totalDiscarded,2);
  const top=f.match.discard.at(-1);f.match.discard.splice(-1,1);f.match.discard.push(...f.match.deck,top);f.match.deck=[];f.act(1,'draw');
  assert.equal(f.match.publicData.totalDiscarded,2);assert.equal(f.match.publicData.recycleCount,1);assert.equal(f.match.discard.at(-1).id,top.id);conservation(f.match);
});

test('registra el máximo simultáneo y el total recibido, incluidas penalizaciones finales, por partida',()=>{
  const f=fixture([['blue-3','green-2'],['red-8','yellow-7']]);
  const arrange=face=>{const index=f.match.deck.findIndex(c=>c.face===face);f.match.deck.push(f.match.deck.splice(index,1)[0]);};
  arrange('red-1');f.act(0,'draw');f.play(0,'red-1');f.play(1,'red-8');arrange('red-2');f.act(0,'draw');
  assert.deepEqual(f.match.handStats.p0,{cardsReceived:4,maxHandSize:3});assert.deepEqual(f.match.handStats.p1,{cardsReceived:2,maxHandSize:2});conservation(f.match);
  const end=fixture([['red-draw2'],['blue-1']]),result=end.play(0,'red-draw2');
  assert.deepEqual(result.handStats,{p0:{cardsReceived:1,maxHandSize:1},p1:{cardsReceived:3,maxHandSize:3}});
  end.match.handStats.p0.cardsReceived=99;assert.equal(result.handStats.p0.cardsReceived,1,'El resultado conserva una copia de las estadísticas');
  const next=f.rules.start({players:f.players,settings:{...DEFAULT_SETTINGS},previous:f.match});assert.ok(Object.values(next.handStats).every(stats=>stats.cardsReceived===7&&stats.maxHandSize===7));
});
test('el resumen final cuenta jugadas sin la inicial y el reciclado al pagar la última penalización',()=>{
  const f=fixture([['red-draw2'],['blue-1']]),top=f.match.discard[0];
  f.match.discard=[...f.match.deck,top];f.match.deck=[];
  const result=f.play(0,'red-draw2');
  assert.deepEqual(result.matchStats,{cardsPlayed:1,recycleCount:1});conservation(f.match);
  f.match.recycleCount=10;f.match.totalDiscarded=100;assert.deepEqual(result.matchStats,{cardsPlayed:1,recycleCount:1});
  const next=f.rules.start({players:f.players,settings:{...DEFAULT_SETTINGS},previous:f.match});
  assert.equal(next.totalDiscarded,1);assert.equal(next.recycleCount,0);
});
test('aviso de última carta, pillada, cierre y penalización final antes de puntuar',()=>{
  const f=fixture([['red-1','green-2'],['yellow-2','blue-1']]);f.play(0,'red-1');assert.equal(f.match.catchable,'p0');f.act(1,'catch');assert.equal(f.match.privateData.p0.hand.length,3);
  const safe=fixture([['red-1','green-2'],['yellow-2']]);safe.play(0,'red-1',{announce:true});assert.equal(safe.match.catchable,null);
  const announce=fixture([['red-1','green-2'],['yellow-2']]);announce.play(0,'red-1');announce.act(0,'announce');assert.equal(announce.match.catchable,null);
  const end=fixture([['red-draw2'],['blue-1']]);const result=end.play(0,'red-draw2');assert.deepEqual(result.winners,['p0']);assert.equal(end.match.privateData.p1.hand.length,3);
  assert.equal(end.match.publicData.lastEvent.pendingDraw,2);assert.deepEqual(end.match.publicData.lastEvent.draws,[{playerId:'p1',count:2}]);
  assert.equal(result.scores.p0,end.match.privateData.p1.hand.reduce((sum,c)=>sum+cardPoints(c),0));conservation(end.match);
});
test('valida todas las opciones sin aceptar claves ni tipos arbitrarios',()=>{
  for(const changes of [{botCount:10},{drawLimit:0},{drawLimit:2.5},{penaltySkip:'yes'},{stackMode:'anything'},{effects:false},{drawMode:'forever'},{colorChoice:'pink'}])assert.throws(()=>updateSettings(DEFAULT_SETTINGS,changes));
});
test('24 combinaciones completan partidas automáticas conservando exactamente las 108 cartas',()=>{
  for(const stackMode of ['none','same','mixed'])for(const penaltySkip of [true,false])for(const colorChoice of ['manual','random'])for(const drawMode of ['limit','until']){
    const rules=createRules(),players=Array.from({length:10},(_,index)=>({id:`p${index}`,playing:true}));
    const match=rules.start({players,settings:{...DEFAULT_SETTINGS,stackMode,penaltySkip,colorChoice,drawMode}}),room={match,players:new Map(players.map(p=>[p.id,p]))};
    let result,cardsPlayed=0;
    for(let turn=0;turn<5000&&!result;turn++){conservation(match);result=rules.automatic(room);if(match.lastEvent.kind==='play')cardsPlayed++;}
    assert.ok(result,JSON.stringify({stackMode,penaltySkip,colorChoice,drawMode}));assert.equal(result.winners.length,1);conservation(match);
    assert.deepEqual(result.matchStats,{cardsPlayed,recycleCount:match.recycleCount});
  }
});
test('bots no expulsan humanos, nombres globales, aislamiento, privacidad y recuperación privada',()=>{
  let time=1000;const hub=new GameHub(config,{now:()=>time}),roomId=[...hub.rooms.keys()][0];
  hub.connect('tv',{role:'tv',roomId});hub.connect('tv2',{role:'tv',roomId});hub.connect('phone',{role:'player',roomId});hub.action('phone','profile',{name:'Familia',avatar:0});
  const action=(type,payload={})=>hub.action('tv',type,{roundId:hub.view('tv').roundId,...payload});
  assert.throws(()=>action('start'));action('settings',{botCount:9});assert.equal(hub.view('tv2').players.length,10);assert.throws(()=>hub.connect('extra',{role:'player',roomId}));
  const bot=hub.view('tv').players.find(p=>p.bot);assert.throws(()=>hub.connect('steal',{role:'player',roomId,claimPlayerId:bot.id,force:true}));
  hub.connect('guest',{role:'guest'});const other=hub.action('guest','create-room').roomId;hub.connect('other-tv',{role:'tv',roomId:other});
  hub.action('other-tv','settings',{roundId:hub.view('other-tv').roundId,botCount:2});
  const names=[...hub.rooms.values()].flatMap(r=>[...r.players.values()].map(p=>p.name));assert.equal(new Set(names).size,names.length);
  action('start');const publicState=hub.view('tv');assert.equal(publicState.players.length,10);assert.equal(publicState.me,null);assert.ok(!JSON.stringify(publicState).includes('"hand"'));
  const me=hub.view('phone').me;assert.equal(me.privateData.hand.length,7);assert.equal(hub.view('other-tv').phase,'lobby');
  const room=hub.rooms.get(roomId);hub.tick();time+=46000;hub.tick();assert.equal(room.match.revision,0,'Una persona conectada no tiene límite de tiempo');
  hub.detach('phone');hub.tick();time+=8000;hub.tick();assert.ok(room.match.revision>0);assert.deepEqual(room.players.get(me.id).privateData,room.match.privateData[me.id]);
  assert.throws(()=>action('settings',{botCount:1}));action('cancel');assert.equal(hub.view('tv2').phase,'lobby');assert.equal(hub.view('other-tv').players.length,2);
});

test('turnos humanos ilimitados, sin deadline público, y desconectados automatizados tras 8 segundos',()=>{
  let time=1000;const hub=new GameHub(config,{now:()=>time}),roomId=[...hub.rooms.keys()][0];hub.connect('tv',{role:'tv',roomId});
  const session=hub.connect('ana',{role:'player',roomId});hub.action('ana','profile',{name:'Ana',avatar:0});
  hub.connect('luis',{role:'player',roomId});hub.action('luis','profile',{name:'Luis',avatar:1});hub.action('tv','start',{roundId:hub.view('tv').roundId});
  const room=hub.rooms.get(roomId);hub.tick();time+=86400000;hub.tick();assert.equal(room.match.revision,0);assert.ok(!Object.hasOwn(hub.view('ana').game,'deadline'));
  hub.detach('ana');hub.tick();time+=7999;hub.tick();assert.equal(room.match.revision,0);time++;hub.tick();assert.equal(room.match.revision,1);
  hub.connect('ana2',{role:'player',roomId,token:session.token});hub.tick();time+=86400000;hub.tick();assert.equal(room.match.revision,1,'Reconectar cancela el automatismo pendiente');
});

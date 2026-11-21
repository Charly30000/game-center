import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeck} from '../domain/cards.mjs';
import {createRules,DEFAULT_SETTINGS,publish,playableCards} from '../domain/game.mjs';

function fixture(settings,{legalAt=null,debt=0,supply=null,players=3}={}){
  const rules=createRules({integer:n=>n-1}),roster=Array.from({length:players},(_,i)=>({id:`p${i}`,playing:true}));
  const match=rules.start({players:roster,settings:{...DEFAULT_SETTINGS,...settings}}),cards=createDeck();
  const get=face=>cards.splice(cards.findIndex(card=>card.face===face),1)[0];
  const top=get(debt===4?'wild-draw4':debt?'red-draw2':'red-5'),mine=get('blue-3');
  match.privateData=Object.fromEntries(roster.map(player=>[player.id,{hand:[]}])) ;match.privateData.p0.hand=[mine];
  for(const player of roster.slice(1))match.privateData[player.id].hand=[cards.pop()];
  const legal=cards.filter(card=>card.color==='red'||card.color==='wild'||card.value===top.value);
  const others=cards.filter(card=>!legal.includes(card));
  let drawn=others;
  if(legalAt!==null){const card=legal.splice(legal.findIndex(card=>card.face==='red-1'),1)[0];drawn.splice(Math.min(legalAt-1,drawn.length),0,card);}
  if(supply!==null){match.privateData.p1.hand.push(...drawn.splice(supply));}
  match.privateData.p1.hand.push(...legal);match.deck=drawn.reverse();match.discard=[top];
  Object.assign(match,{color:'red',pendingDraw:debt,pendingKind:debt===4?'draw4':debt?'draw2':null});
  match.handStats=Object.fromEntries(roster.map(player=>[player.id,{cardsReceived:match.privateData[player.id].hand.length,maxHandSize:match.privateData[player.id].hand.length}]));
  publish(match);const room={match,players:new Map(roster.map(player=>[player.id,player]))};
  const act=(type,extra={})=>rules.action({room,player:roster[0],role:'player',type,payload:{revision:match.revision,...extra}});
  return {match,rules,room,act};
}
function conserved(match){
  const cards=[...match.deck,...match.discard,...Object.values(match.privateData).flatMap(data=>data.hand)];
  assert.equal(cards.length,108);assert.equal(new Set(cards.map(card=>card.id)).size,108);
}
function refuses(f,type,pattern){
  const before=JSON.stringify(f.match);assert.throws(()=>f.act(type),pattern);assert.equal(JSON.stringify(f.match),before,'Rechazar no altera cartas, revisión ni turno');
}
const combinations=function*(){
  for(const stackMode of ['none','same','mixed'])for(const penaltySkip of [false,true])for(const colorChoice of ['manual','random'])for(const drawMode of ['limit','until'])yield {stackMode,penaltySkip,colorChoice,drawMode};
};

test('regresión: pagar +2 sin perder turno y sin jugada exige pase, sin otro robo ordinario',()=>{
  const f=fixture({penaltySkip:false,drawLimit:2},{debt:2});f.act('draw');
  assert.equal(f.match.privateData.p0.hand.length,3);assert.equal(f.match.publicData.turnId,'p0');
  assert.equal(f.match.publicData.awaitingPass,true);refuses(f,'draw',/Confirma el pase/);conserved(f.match);
  f.act('pass');assert.equal(f.match.publicData.turnId,'p1');
});

test('7776 robos ordinarios: 24 configuraciones, límites 1–108 y tres posiciones de jugable',()=>{
  let cases=0;
  for(const settings of combinations())for(let drawLimit=1;drawLimit<=108;drawLimit++)for(const outcome of ['absent','first','last']){
    const legalAt=outcome==='absent'?null:outcome==='first'?1:settings.drawMode==='until'?5:drawLimit;
    const f=fixture({...settings,drawLimit},{legalAt}),available=f.match.deck.length;
    const expected=legalAt===null?Math.min(available,settings.drawMode==='until'?108:drawLimit):Math.min(available,legalAt);
    assert.equal(playableCards(f.match,'p0').length,0);refuses(f,'pass',/Completa el robo/);
    f.act('draw');assert.equal(f.match.privateData.p0.hand.length,1+expected,JSON.stringify({...settings,drawLimit,outcome}));
    assert.equal(f.match.lastEvent.count,expected);assert.equal(f.match.publicData.turnId,'p0');conserved(f.match);
    if(outcome==='absent'){
      assert.equal(f.match.publicData.awaitingPass,true);assert.equal(f.match.publicData.drawn,false);assert.equal(playableCards(f.match,'p0').length,0);
      refuses(f,'draw',/Confirma el pase/);f.act('pass');assert.equal(f.match.publicData.turnId,'p1');assert.equal(f.match.publicData.awaitingPass,false);
    }else{
      assert.equal(f.match.publicData.awaitingPass,false);assert.equal(f.match.publicData.drawn,true);
      const [card]=playableCards(f.match,'p0');assert.equal(card.face,'red-1');assert.equal(f.match.privateData.p0.playable.length,1);
      refuses(f,'draw',/Juega la carta/);refuses(f,'pass',/No puedes pasar/);
      f.act('play',{cardId:card.id});assert.equal(f.match.publicData.turnId,'p1');
    }
    conserved(f.match);cases++;
  }
  assert.equal(cases,7776);
});

test('penalizaciones en las 24 configuraciones: sin segundo robo, con/sin jugable y con/sin suministro',()=>{
  let cases=0;
  for(const settings of combinations())for(const drawLimit of [1,2,4,108])for(const debt of [2,4,6,8])for(const outcome of ['absent','first','last','empty','short']){
    const f=fixture({...settings,drawLimit},{debt,legalAt:outcome==='first'?1:outcome==='last'?debt:null,supply:outcome==='empty'?0:outcome==='short'?1:null});
    f.act('draw');const hasLegal=playableCards(f.match,'p0').length>0;
    assert.equal(f.match.lastEvent.count,outcome==='empty'?0:outcome==='short'?1:debt);
    assert.equal(f.match.pendingDraw,0);assert.equal(f.match.publicData.turnId,settings.penaltySkip?'p1':'p0');
    assert.equal(f.match.publicData.awaitingPass,!settings.penaltySkip&&!hasLegal);
    if(settings.penaltySkip)refuses(f,'draw',/Espera tu turno/);
    else if(hasLegal){refuses(f,'draw',/Tienes una carta/);refuses(f,'pass',/No puedes pasar/);}
    else{refuses(f,'draw',/Confirma el pase/);f.act('pass');assert.equal(f.match.publicData.turnId,'p1');}
    conserved(f.match);cases++;
  }
  assert.equal(cases,1920);
});

test('clics repetidos con 2, 3 y 10 participantes; el siguiente turno puede volver a robar su propio límite',()=>{
  for(const players of [2,3,10]){
    const f=fixture({drawLimit:2},{players});f.act('draw');
    for(let i=0;i<10;i++)refuses(f,'draw',/Confirma el pase/);
    assert.equal(f.match.privateData.p0.hand.length,3);f.act('pass');
    assert.equal(f.match.publicData.turnId,'p1');assert.equal(f.match.awaitingPass,false);
    conserved(f.match);
  }
  const f=fixture({drawLimit:2},{players:2});f.act('draw');f.act('pass');
  const card=f.match.privateData.p1.hand.find(card=>card.face==='red-9');
  f.rules.action({room:f.room,player:f.room.players.get('p1'),role:'player',type:'play',payload:{revision:f.match.revision,cardId:card.id,announce:true}});
  assert.equal(f.match.publicData.turnId,'p0');assert.equal(playableCards(f.match,'p0').length,0);
  f.act('draw');assert.equal(f.match.privateData.p0.hand.length,5);assert.equal(f.match.awaitingPass,true);conserved(f.match);
});

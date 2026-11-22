import {randomInt} from 'node:crypto';
import {requireThat} from './errors.mjs';
import {COLORS,createDeck,shuffle,cardPoints,penalty} from './cards.mjs';

export const DEFAULT_SETTINGS=Object.freeze({stackMode:'none',penaltySkip:true,colorChoice:'manual',drawMode:'limit',drawLimit:2,botCount:0});
export function updateSettings(current,changes){
  for(const [key,value] of Object.entries(changes)){
    requireThat(Object.hasOwn(DEFAULT_SETTINGS,key),'Configuración desconocida.');
    if(key==='penaltySkip')requireThat(typeof value==='boolean','Opción de salto inválida.');
    else if(key==='drawLimit')requireThat(Number.isInteger(value)&&value>=1&&value<=108,'El límite de robo debe estar entre 1 y 108.');
    else if(key==='botCount')requireThat(Number.isInteger(value)&&value>=0&&value<=9,'El número de bots debe estar entre 0 y 9.');
    else requireThat(({stackMode:['none','same','mixed'],colorChoice:['manual','random'],drawMode:['limit','until']})[key]?.includes(value),'Opción inválida.');
  }
  return {...current,...changes};
}
const hand=(match,id)=>match.privateData[id].hand;
export const activeId=match=>match.order[match.turn];

export function playableCards(match,id){
  if(activeId(match)!==id)return [];
  const cards=hand(match,id),top=match.discard.at(-1);
  return cards.filter(card=>{
    if(match.pendingDraw)return match.settings.stackMode!=='none'&&penalty(card)>0&&(match.settings.stackMode==='mixed'||card.value===match.pendingKind);
    if(match.drawnId&&card.id!==match.drawnId)return false;
    if(card.value==='draw4')return !cards.some(other=>other.color===match.color);
    return card.color==='wild'||card.color===match.color||card.value===top.value;
  });
}
function take(match,id,count,integer){
  const drawn=[];
  while(drawn.length<count){
    if(!match.deck.length){
      if(match.discard.length<=1)break;
      const top=match.discard.pop();match.deck=shuffle(match.discard,integer);match.discard=[top];match.recycleCount++;
    }
    const card=match.deck.pop();hand(match,id).push(card);drawn.push(card);
    const stats=match.handStats[id];stats.cardsReceived++;stats.maxHandSize=Math.max(stats.maxHandSize,hand(match,id).length);
  }
  return drawn;
}
function advance(match,steps=1){
  match.turn=(match.turn+match.direction*steps%match.order.length+match.order.length)%match.order.length;
  match.drawnId=null;
  match.awaitingPass=false;
}
function finish(match,winner){
  const points=match.order.filter(id=>id!==winner).reduce((total,id)=>total+hand(match,id).reduce((sum,card)=>sum+cardPoints(card),0),0);
  match.finished=true;
  return {winners:winner?[winner]:[],scores:winner?{[winner]:points}:{},handStats:structuredClone(match.handStats),matchStats:{cardsPlayed:match.totalDiscarded-1,recycleCount:match.recycleCount}};
}
export function publish(match){
  match.publicData={revision:match.revision,turnId:activeId(match),direction:match.direction,color:match.color,pendingDraw:match.pendingDraw,
    pile:match.discard.slice(-8),discardCount:match.discard.length,totalDiscarded:match.totalDiscarded,deckCount:match.deck.length,recycleCount:match.recycleCount,
    counts:Object.fromEntries(match.order.map(id=>[id,hand(match,id).length])),order:[...match.order],lastEvent:match.lastEvent,
    catchable:match.catchable,drawn:Boolean(match.drawnId),awaitingPass:match.awaitingPass,stalled:match.stalled};
  for(const id of match.order)match.privateData[id].playable=playableCards(match,id).map(card=>card.id);
}
export function createRules({integer=randomInt}={}){
  function act({room,player,role,type,payload}){
    const match=room.match;
    requireThat(role==='player'&&player?.playing,'Solo los jugadores pueden actuar.','FORBIDDEN');
    requireThat(payload.revision===match.revision,'El turno ha cambiado. Revisa la mesa.','STALE_TURN');
    requireThat(!match.finished,'La partida ha terminado.');
    const id=player.id;
    if(type==='catch'){
      requireThat(match.catchable&&match.catchable!==id,'No hay un aviso pendiente.');
      const caught=match.catchable,count=take(match,caught,2,integer).length;match.catchable=null;match.lastEvent={kind:'caught',playerId:caught,count};
    }else if(type==='announce'){
      requireThat(match.catchable===id,'No tienes un aviso pendiente.');
      match.catchable=null;match.lastEvent={kind:'announce',playerId:id};
    }else{
      requireThat(activeId(match)===id,'Espera tu turno.','NOT_YOUR_TURN');
      requireThat(['play','draw','pass'].includes(type),'Acción desconocida.');
      if(type==='play'){
        const card=playableCards(match,id).find(item=>item.id===payload.cardId);
        requireThat(card,'Esa carta no se puede jugar.');
        requireThat(payload.announce===undefined||typeof payload.announce==='boolean','Aviso inválido.');
        const color=card.color==='wild'?(match.settings.colorChoice==='random'?COLORS[integer(4)]:payload.color):card.color;
        requireThat(COLORS.includes(color),'Elige un color.');
        match.catchable=null;hand(match,id).splice(hand(match,id).findIndex(item=>item.id===card.id),1);
        match.discard.push(card);match.totalDiscarded++;match.color=color;match.drawnId=null;match.stalled=0;
        match.lastEvent={kind:'play',playerId:id,card,color};
        if(hand(match,id).length===1&&!payload.announce)match.catchable=id;
        if(card.value==='reverse')match.direction*=-1;
        if(penalty(card)){match.pendingDraw+=penalty(card);match.pendingKind=card.value;}
        match.lastEvent.pendingDraw=match.pendingDraw;
        if(!hand(match,id).length){
          if(match.pendingDraw){advance(match);const count=take(match,activeId(match),match.pendingDraw,integer).length;match.lastEvent.draws=[{playerId:activeId(match),count}];match.pendingDraw=0;}
          match.revision++;publish(match);return finish(match,id);
        }
        advance(match,card.value==='skip'||card.value==='reverse'&&match.order.length===2?2:1);
      }else if(type==='draw'){
        requireThat(!match.awaitingPass,'Confirma el pase de turno.');
        requireThat(!match.drawnId,'Juega la carta robada.');
        const debt=match.pendingDraw;
        requireThat(debt||!playableCards(match,id).length,'Tienes una carta que puedes jugar.');
        match.catchable=null;
        let count=0;
        if(debt){
          count=take(match,id,debt,integer).length;match.pendingDraw=0;match.pendingKind=null;
          if(match.settings.penaltySkip)advance(match);
          else if(!playableCards(match,id).length)match.awaitingPass=true;
        }else{
          const limit=match.settings.drawMode==='until'?108:match.settings.drawLimit;
          while(count<limit){
            const drawn=take(match,id,1,integer);if(!drawn.length)break;count++;
            if(playableCards(match,id).some(card=>card.id===drawn[0].id)){match.drawnId=drawn[0].id;break;}
          }
          if(!match.drawnId)match.awaitingPass=true;
        }
        match.lastEvent={kind:'draw',playerId:id,count,debt:Boolean(debt)};
        match.stalled=count?0:match.stalled+1;
        if(!match.awaitingPass&&match.stalled>=match.order.length){match.revision++;publish(match);return finish(match,null);}
      }else{
        requireThat(!playableCards(match,id).length,'Tienes una carta que puedes jugar. No puedes pasar.');
        requireThat(match.awaitingPass&&!match.pendingDraw,'Completa el robo antes de pasar.');
        match.catchable=null;advance(match);match.lastEvent={kind:'pass',playerId:id};
        if(match.stalled>=match.order.length){match.revision++;publish(match);return finish(match,null);}
      }
    }
    match.revision++;publish(match);return null;
  }
  return {
    initialSettings:()=>({...DEFAULT_SETTINGS}),updateSettings,
    start({players,settings}){
      requireThat(players.length>=2&&players.length<=10,'Se necesitan entre 2 y 10 participantes contando bots.');
      const deck=shuffle(createDeck(),integer),privateData=Object.fromEntries(players.map(player=>[player.id,{hand:[]}])) ;
      for(let i=0;i<7;i++)for(const player of players)privateData[player.id].hand.push(deck.pop());
      const index=deck.findIndex(card=>/^\d$/.test(card.value)),first=deck.splice(index,1)[0];shuffle(deck,integer);
      const handStats=Object.fromEntries(players.map(player=>[player.id,{cardsReceived:7,maxHandSize:7}]));
      const match={settings:{...settings},deck,discard:[first],privateData,handStats,order:players.map(player=>player.id),turn:0,direction:1,color:first.color,
        revision:0,pendingDraw:0,pendingKind:null,drawnId:null,awaitingPass:false,catchable:null,recycleCount:0,totalDiscarded:1,stalled:0,lastEvent:{kind:'start'}};
      publish(match);return match;
    },action:act,
    automatic(room){
      const match=room.match,id=activeId(match),player=room.players.get(id),cards=playableCards(match,id);
      const card=[...cards].sort((a,b)=>(a.color==='wild')-(b.color==='wild')||cardPoints(b)-cardPoints(a))[0];
      const color=COLORS.reduce((best,color)=>hand(match,id).filter(item=>item.color===color).length>hand(match,id).filter(item=>item.color===best).length?color:best,COLORS[0]);
      return act({room,player,role:'player',type:card?'play':match.awaitingPass?'pass':'draw',payload:{revision:match.revision,cardId:card?.id,color,announce:true}});
    },
  };
}

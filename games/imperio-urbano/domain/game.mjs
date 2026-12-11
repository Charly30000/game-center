import {createMatch,perform} from './engine.mjs';
import {decide,MANAGEMENT_LIMIT} from './bot.mjs';
import {requireThat} from './errors.mjs';
import {personalView,publicView} from './presentation.mjs';
import {canRepeatBotOffer,tvPendingTrades} from './trades.mjs';
import {BOARD,DISTRICTS} from '../public/board-data.js';

export function resultOf(s) {
  if (!s.winner) return null;
  return {winners:[s.winner],scores:{[s.winner]:1}};
}
function refresh(match) {
  match.publicData=publicView(match.engine);
  match.tvData={...match.publicData,events:match.engine.events,pendingTrades:tvPendingTrades(match.engine)};
  match.privateData=Object.fromEntries(match.engine.players.filter(p=>!p.bot).map(p=>[p.id,personalView(match.engine,p)]));
}
export function autoStep(s,memory,controlled,publicData) {
  if (s.phase==='finished')return false;
  if (memory.window!==s.tradeWindow) {
    memory.window=s.tradeWindow;memory.proposed=new Set();memory.managed=new Map();
  }
  const actors=new Set(controlled);
  const candidates=[...new Set([s.debt?.debtor,s.auction?.turnId,...s.offers.map(o=>o.to),s.turnId])];
  let g=publicData;
  for (const id of candidates) {
    if (!actors.has(id))continue;
    const p=s.players.find(q=>q.id===id);
    if (!p || p.bankrupt)continue;
    g??=publicView(s);
    const managed=memory.managed.get(id)??0;
    const result=decide(g,personalView(s,p),id,{
      managementLeft:MANAGEMENT_LIMIT-managed,
      proposed:memory.proposed.has(id),
      allowOffer:offer=>canRepeatBotOffer(s,id,offer),
    });
    if(!result)continue;
    if(result.type==='end-turn'&&s.offers.some(o=>o.from===id))continue;
    perform(s,id,result.type,result.input,{automated:true});
    if(result.type==='offer')memory.proposed.add(id);
    if(result.type==='build-district')memory.managed.set(id,managed+DISTRICTS[BOARD[result.input.tile].group].length);
    else if(result.type==='build'||result.type==='redeem')memory.managed.set(id,managed+1);
    return true;
  }
  return false;
}
export function botProfile(index,name,avatar=0){
  return {id:'bot-'+(index+1),name,avatar,bot:true};
}

export function createRules({random}={}) {
  return {
    initialSettings:()=>({botCount:0}),
    updateSettings(current,changes) {
      requireThat(Object.keys(changes).every(k=>k==='botCount'),'Configuración desconocida.');
      if ('botCount' in changes) requireThat(Number.isInteger(changes.botCount)&&changes.botCount>=0&&changes.botCount<=7,'Elige de cero a siete rivales automáticos.');
      return {...current,...changes};
    },
    start({players,settings,randomTokenIndex,bots=Array.from({length:settings.botCount??0},(_,i)=>botProfile(i,`CPU ${i+1}`))}) {
      requireThat(players.length>=1,'Hace falta una persona preparada y conectada.');
      const match={engine:createMatch([...players,...bots],{random,randomTokenIndex}),memory:{}};
      refresh(match);return match;
    },
    action({room,player,role,type,payload}) {
      requireThat(role==='player'&&player?.playing,'Esta acción corresponde a un participante.','FORBIDDEN');
      const match=room.match;
      requireThat(payload.revision===match.engine.revision,'La situación ha cambiado. Revisa el tablero.','STALE_STATE');
      perform(match.engine,player.id,type,payload);refresh(match);
      return resultOf(match.engine);
    },
    tick({room,controlledIds=[]}) {
      const match=room.match;
      const ids=match.engine.players.filter(p=>p.bot).map(p=>p.id).concat([...controlledIds]);
      const changed=autoStep(match.engine,match.memory,ids,match.publicData);
      if(changed)refresh(match);
      return {changed,result:resultOf(match.engine)};
    },
  };
}

import {randomInt} from 'node:crypto';
import {requireThat} from './errors.mjs';
import {defaults,updateSettings} from './settings.mjs';
import {createMatch,legalMoves,rollDice,movePiece,chooseBotMove,publicView} from './engine.mjs';
import {rollStartingOrder,settleStartingOrder} from './starting-order.mjs';
export function createRules({now=Date.now,die=()=>randomInt(1,7),orderDie=()=>randomInt(1,7),seed=()=>randomInt(0,2147483647),random=()=>randomInt(0,1000000)/1000000}={}){
  const publish=m=>{
    const live={...publicView(m),orderRound:m.orderRound||null};
    m.publicData=m.rollReveal?{...m.rollReveal.before,die:live.die,revision:live.revision,phase:'rolling',notBefore:m.rollReveal.at,animation:null,orderRound:live.orderRound}:live;
  };
  function perform(m,type,payload){
    const time=now();requireThat(time>=m.notBefore,'Espera a que termine el movimiento.');
    requireThat(!['ordering'].includes(m.phase)&&!m.rollReveal,'Espera a que termine el dado.');
    if(type==='roll'){const before=structuredClone(publicView(m)),v=payload.impulse||{},clamp=x=>Number.isFinite(x)?Math.max(-1,Math.min(1,x)):0;rollDice(m,{value:die(),seed:seed(),now:time,impulse:{x:clamp(v.x),y:clamp(v.y)}});m.rollReveal={at:time+m.die.duration,before};}
    else if(type==='move')movePiece(m,payload.pieceId,time);else requireThat(false,'Acción desconocida.');
    if(type==='move'&&m.result)m.pendingResult=true;
    publish(m);return m.pendingResult?null:m.result;
  }
  return {
    initialSettings:()=>({...defaults}),updateSettings,
    start({players,settings}){requireThat(players.length>=2,'Conecta otro jugador o añade un bot.');requireThat(players.length<=settings.board,'Hay más jugadores que colores.');requireThat(!settings.teams||new Set(players.map(p=>p.team)).size>=2,'Tiene que haber al menos dos equipos distintos.');const seats=players.map((p,i)=>p.seat??i);requireThat(new Set(seats).size===seats.length&&seats.every(s=>Number.isInteger(s)&&s>=0&&s<settings.board),'Revisad los casilleros del tablero.');const m=createMatch(players,settings,now());rollStartingOrder(m,{die:orderDie,seed,now:now()});publish(m);return m;},
    privateView(m,id){return {legalMoves:!m.rollReveal&&m.players[m.turn].id===id?legalMoves(m):[]};},
    action({room,player,role,type,payload}){requireThat(role==='player'&&player?.id===room.match.players[room.match.turn].id,'Es el turno de otro jugador.','FORBIDDEN');requireThat(payload.revision===room.match.revision,'El turno ha cambiado.','STALE_TURN');return perform(room.match,type,payload);},
    tick({room,observed,now:time}){
      const m=room.match,p=m.players[m.turn],identity=room.players.get(p.id);if(!observed)return null;
      if(m.rollReveal){if(time<m.rollReveal.at)return null;m.rollReveal=null;publish(m);return {changed:true};}
      if(time<m.notBefore)return null;
      if(m.pendingResult){m.pendingResult=false;publish(m);return {changed:true,result:m.result};}
      if(m.phase==='ordering'){settleStartingOrder(m,{die:orderDie,seed,now:time});publish(m);return {changed:true};}
      if(!p.bot&&!identity?.clientId)m.disconnectedSince??=time;else m.disconnectedSince=null;
      const disconnected=m.disconnectedSince!==null&&time-m.disconnectedSince>=20000;
      if(!(p.bot||disconnected||m.settings.autoRoll&&m.phase==='roll')||time<m.deadline)return null;
      const move=m.phase==='move'?chooseBotMove(m,p.level||'normal',random):null;
      const result=perform(m,move?'move':'roll',move?{pieceId:move.pieceId}:{});return {changed:true,result};
    },
  };
}

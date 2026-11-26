import {requireThat} from './errors.mjs';
import {recordCaptureChance,statisticalScore} from './statistics.mjs';
import {validateFinishSettings} from './settings.mjs';
import {movementAnimation} from './movement.mjs';
import {resolveFinish} from './results.mjs';
const mod=(n,d)=>(n%d+d)%d;
export const ringSize=g=>g.settings.board*17;
export const lastSafe=g=>ringSize(g)-5;
export const goal=g=>ringSize(g)+3;
const direction=g=>g.settings.counterclockwise?1:-1;
const allied=(g,a,b)=>a===b||(g.settings.teams&&g.players.find(p=>p.id===a).team===g.players.find(p=>p.id===b).team);
const active=g=>g.players[g.turn];
const owned=(g,id)=>g.pieces.filter(p=>p.owner===id);
const finished=(g,id)=>owned(g,id).every(p=>p.step===goal(g));
export function cellAt(g,p,step=p.step){
  if(step<0)return `h${p.seat}-${p.index}`;
  if(step===goal(g))return `g${p.seat}`;
  if(step>lastSafe(g))return `l${p.seat}-${step-lastSafe(g)-1}`;
  return `t${mod(p.seat*17+12+direction(g)*step,ringSize(g))}`;
}
export const safeCell=(cell,g)=>cell.startsWith('t')&&(g?.settings.counterclockwise===false?[0,5,12]:[2,7,12]).includes(Number(cell.slice(1))%17);
const at=(g,cell,except)=>g.pieces.filter(p=>p!==except&&p.step>=0&&p.step<goal(g)&&cellAt(g,p)===cell);
const barrier=(g,cell,ps)=>ps.length>=2&&(!cell.startsWith('l')||g.settings.laneBridges)&&(ps[0].owner===ps[1].owner||safeCell(cell,g)&&g.settings.mixedBarrier);
function exitMove(g,p){
  const ps=at(g,cellAt(g,p,0),p),others=ps.filter(o=>o.owner!==p.owner).sort((a,b)=>b.arrived-a.arrived);
  const captured=ps.length===2?(g.settings.exitLastOnly?others.slice(0,1):others):[];
  if(ps.length-captured.length>=2)return null;
  return {pieceId:p.id,to:0,path:[cellAt(g,p,0)],captures:captured.map(o=>o.id),exit:true};
}
function travelMove(g,p,steps){
  if(p.step<0||p.step>=goal(g)||p.step+steps>goal(g))return null;
  const to=p.step+steps;
  if(g.settings.mustStopSafe&&p.step<lastSafe(g)&&to>lastSafe(g))return null;
  const path=[];
  for(let step=p.step+1;step<=to;step++){
    const cell=cellAt(g,p,step),ps=at(g,cell,p);
    if(barrier(g,cell,ps)&&(!g.settings.jumpUnsafe||safeCell(cell,g)||cell.startsWith('l')||step===to))return null;
    path.push(cell);
  }
  const cell=path.at(-1),ps=at(g,cell,p);
  if(to!==goal(g)&&ps.length>=2)return null;
  return {pieceId:p.id,to,path,captures:!safeCell(cell,g)&&cell.startsWith('t')?ps.filter(o=>!allied(g,o.owner,p.owner)).map(o=>o.id):[],exit:false};
}
export function legalMoves(g){
  if(g.phase!=='move')return [];
  const id=active(g).id,ps=owned(g,id),bonus=g.bonuses[0];
  let moves=ps.map(p=>travelMove(g,p,bonus||g.steps)).filter(Boolean);
  if(!bonus&&g.die.value===5){const exits=ps.filter(p=>p.step<0).map(p=>exitMove(g,p)).filter(Boolean);if(exits.length&&!g.settings.optionalFive)return exits;moves.push(...exits);}
  if(!bonus&&g.die.value===6){
    const bridges=ps.filter(p=>p.step>=0&&p.step<goal(g)&&(p.step<=lastSafe(g)?!g.settings.jumpUnsafe||safeCell(cellAt(g,p),g):g.settings.laneBridges)&&at(g,cellAt(g,p),null).filter(o=>o.owner===p.owner).length>=2);
    if(bridges.length)moves=moves.filter(m=>bridges.some(p=>p.id===m.pieceId));
  }
  return moves;
}
function dieSteps(g,id,value){
  const pieces=owned(g,id),steps=value===6&&pieces.every(p=>p.step>=0)?g.settings.emptyHomeSix:value;
  // Preserve the setting's wire name while cancelling any extra movement of a six.
  return steps>6&&g.settings.stopTwelveAfterGoal&&pieces.some(p=>p.step===goal(g))?6:steps;
}
function canCapture(g,move){
  if(move.captures.length)return true;
  if(!move.exit)return false;
  const player=active(g),homeCount=owned(g,player.id).filter(p=>p.step<0).length;
  const twice=g.settings.doubleAlways||g.settings.doubleAllHome&&homeCount===g.settings.pieces||g.settings.doubleFirst&&!g.firstExit[player.id];
  if(!twice)return false;
  const projected={...g,pieces:g.pieces.map(p=>({...p,step:p.id===move.pieceId?0:p.step}))};
  const other=owned(projected,player.id).find(p=>p.step<0);
  return Boolean(other&&exitMove(projected,other)?.captures.length);
}
export function captureFaces(g){
  const id=active(g).id;
  return [1,2,3,4,5,6].filter(value=>{
    if(value===6&&g.sixes===2&&g.settings.threeSixes!=='continue')return false;
    const projected={...g,phase:'move',die:{value},bonuses:[],steps:dieSteps(g,id,value)};
    return legalMoves(projected).some(move=>canCapture(projected,move));
  });
}
export function createMatch(players,settings,now){
  validateFinishSettings(settings);
  const g={settings:{...settings},players:players.map((p,index)=>({...p,seat:p.seat??index,team:settings.teams?p.team:(p.seat??index)+1})),pieces:[],turn:0,phase:'roll',revision:0,sixes:0,bonuses:[],die:null,steps:0,lastMoved:null,lastDie:null,firstExit:{},rankings:[],finishEvents:[],sequence:0,startedAt:now,turnStartedAt:now,notBefore:now,deadline:now+900,log:[],stats:{},result:null,disconnectedSince:null};
  for(const p of g.players){g.stats[p.id]={rolls:0,histogram:[0,0,0,0,0,0],moves:0,distance:0,captures:0,lost:0,goals:0,penalties:0,timeMs:0,opportunities:0,taken:0,predictedCaptures:0,predictionOutcomes:0,threatOpportunities:0,capturingActions:0,capturesByOwner:Object.fromEntries(g.players.map(other=>[other.id,0])),history:[settings.startOutside?100/(settings.pieces*(goal(g)+1)):0]};for(let index=0;index<settings.pieces;index++)g.pieces.push({id:`${p.id}:${index}`,owner:p.id,seat:p.seat,index,step:settings.startOutside&&index===0?0:-1,arrived:0});g.firstExit[p.id]=settings.startOutside;}
  return g;
}
function log(g,text){g.log.unshift(text);g.log.length=Math.min(g.log.length,8);}
function nextTurn(g,now){
  g.stats[active(g).id].timeMs+=Math.max(0,now-g.turnStartedAt);
  do{g.turn=(g.turn+1)%g.players.length;}while(finished(g,active(g).id)&&!g.players.every(p=>finished(g,p.id)));
  g.phase='roll';g.sixes=0;g.lastMoved=null;g.lastDie=null;g.bonuses=[];g.turnStartedAt=now;g.deadline=now+900;g.disconnectedSince=null;
}
const continueTurn=(g,now)=>{g.phase='roll';g.deadline=now+900;};
function settle(g,now){
  while(g.phase==='move'&&!legalMoves(g).length){
    if(g.bonuses.length){log(g,`No se puede contar ${g.bonuses.shift()}.`);if(g.bonuses.length)continue;}
    if(g.die.value===6&&!finished(g,active(g).id))continueTurn(g,now);else nextTurn(g,now);
  }
}
export function rollDice(g,{value,seed,now,impulse={x:0,y:0}}){
  requireThat(g.phase==='roll','Primero mueve una ficha.');requireThat(Number.isInteger(value)&&value>=1&&value<=6,'Dado inválido.');
  const player=active(g),stats=g.stats[player.id];recordCaptureChance(stats,captureFaces(g).length,6);stats.rolls++;stats.histogram[value-1]++;g.sixes=value===6?g.sixes+1:0;
  g.die={id:++g.sequence,value,seed,startedAt:now,duration:1100,impulse};g.notBefore=now+1100;g.revision++;log(g,`${player.name} ha sacado ${value}.`);
  if(g.sixes===3&&g.settings.threeSixes!=='continue'){
    const p=g.pieces.find(p=>p.id===g.lastDie);
    if(g.settings.threeSixes!=='skip'&&p&&p.step>=0&&p.step<=lastSafe(g)&&!(g.settings.protectLastSafe&&safeCell(cellAt(g,p),g))){
      const beforePieces=g.pieces.map(piece=>({...piece,cell:cellAt(g,piece)})),track={pieceId:p.id,from:p.step,to:-1,fromCell:cellAt(g,p),path:[cellAt(g,p,-1)],captures:[],motion:'direct'};
      p.step=-1;stats.penalties++;log(g,`${player.name}: ficha a casa por tres seises.`);
      g.animation=movementAnimation({id:g.sequence,tracks:[track],beforePieces,startedAt:g.notBefore});g.notBefore=g.animation.startedAt+g.animation.duration;
    }
    nextTurn(g,g.notBefore);return;
  }
  g.steps=dieSteps(g,player.id,value);
  g.phase='move';g.bonuses=[];g.deadline=g.notBefore+850;g.captureOpportunity=legalMoves(g).some(m=>m.captures.length);if(g.captureOpportunity)stats.opportunities++;settle(g,g.notBefore);
}
export function movePiece(g,pieceId,now){
  const move=legalMoves(g).find(m=>m.pieceId===pieceId);requireThat(move,'Esa ficha no puede moverse.');
  const p=g.pieces.find(p=>p.id===pieceId),player=active(g),stats=g.stats[player.id],bonus=g.bonuses.length>0;if(bonus)g.bonuses.shift();
  const old=p.step,homeCount=owned(g,player.id).filter(p=>p.step<0).length,beforePieces=g.pieces.map(piece=>({...piece,cell:cellAt(g,piece)}));
  const tracks=[{pieceId:p.id,from:old,fromCell:cellAt(g,p,old),to:move.to,path:[...move.path],captures:[...move.captures]}];
  const capture=target=>{target.step=-1;stats.captures++;stats.capturesByOwner[target.owner]++;g.stats[target.owner].lost++;};
  for(const id of move.captures)capture(g.pieces.find(p=>p.id===id));
  if(!bonus&&g.captureOpportunity&&move.captures.length)stats.taken++;
  p.step=move.to;p.arrived=++g.sequence;stats.moves++;stats.distance+=Math.max(0,p.step-Math.max(0,old));g.lastMoved=p.id;if(!bonus)g.lastDie=p.id;
  if(move.exit){
    const twice=g.settings.doubleAlways||g.settings.doubleAllHome&&homeCount===g.settings.pieces||g.settings.doubleFirst&&!g.firstExit[player.id];g.firstExit[player.id]=true;
    if(twice){const other=owned(g,player.id).find(p=>p.step<0),second=other&&exitMove(g,other);if(second){tracks.push({pieceId:other.id,from:other.step,fromCell:cellAt(g,other),to:second.to,path:[...second.path],captures:[...second.captures]});for(const id of second.captures){capture(g.pieces.find(p=>p.id===id));move.captures.push(id);}other.step=0;other.arrived=++g.sequence;g.lastMoved=other.id;g.lastDie=other.id;}}
  }
  if(move.captures.length&&(!move.exit||g.settings.exitCaptureBonus)){g.bonuses.push(20);log(g,`${player.name} captura y cuenta 20.`);}
  if(move.captures.length){stats.capturingActions++;g.lastEvent={id:`capture:${g.sequence}`,kind:'capture',playerId:player.id,victims:[...new Set(move.captures.map(id=>g.pieces.find(p=>p.id===id).owner))],count:move.captures.length,startedAt:now,duration:1900};}
  if(p.step===goal(g)){stats.goals++;g.bonuses.push(10);log(g,`${player.name} llega a meta y cuenta 10.`);}
  for(const player of g.players){const s=g.stats[player.id];s.history.push(owned(g,player.id).reduce((sum,p)=>sum+Math.max(0,p.step+1),0)/(g.settings.pieces*(goal(g)+1))*100);if(s.history.length>120)s.history.shift();}
  g.animation=movementAnimation({id:g.sequence,tracks,beforePieces,startedAt:now});
  if(move.captures.length)g.lastEvent.startedAt=now+Math.max(...g.animation.tracks.filter(track=>track.captures.length).map(track=>track.offset+track.duration));
  g.revision++;g.notBefore=now+g.animation.duration;g.deadline=g.notBefore+850;
  if(resolveFinish(g,now))return;
  if(finished(g,player.id)){nextTurn(g,g.notBefore);return;}
  if(!g.bonuses.length){if(g.die.value===6)continueTurn(g,g.notBefore);else nextTurn(g,g.notBefore);}else settle(g,g.notBefore);
  if(g.phase==='move'&&g.bonuses.length)recordCaptureChance(stats,legalMoves(g).some(m=>canCapture(g,m))?1:0,1);
}
export function chooseBotMove(g,level,random){
  const moves=legalMoves(g);if(!moves.length)return null;
  if(level==='beginner'&&random()<.85||level==='normal'&&random()<.3)return moves[Math.floor(random()*moves.length)];
  const score=m=>{
    const p=g.pieces.find(p=>p.id===m.pieceId),cell=cellAt(g,p,m.to),captureScore=m.captures.reduce((sum,id)=>sum+(allied(g,g.pieces.find(piece=>piece.id===id).owner,p.owner)?-100:100),0);let score=captureScore+(m.to===goal(g)?160:0)+(m.exit?22:0)+m.to*.3+(safeCell(cell,g)?14:0);
    if(level==='advanced'&&cell.startsWith('t')&&!safeCell(cell,g))for(const enemy of g.pieces.filter(p=>!allied(g,p.owner,active(g).id)&&p.step>=0&&p.step<=lastSafe(g))){const distance=mod((Number(cell.slice(1))-Number(cellAt(g,enemy).slice(1)))*direction(g),ringSize(g));if(distance>=1&&distance<=12)score-=distance<=6?24:8;}
    return score;
  };
  return [...moves].sort((a,b)=>score(b)-score(a))[0];
}
export function publicView(g){return {revision:g.revision,players:g.players.map(({id,name,avatar,seat,team,bot,level})=>({id,name,avatar,seat,team,bot,level})),pieces:g.pieces.map(p=>({...p,cell:cellAt(g,p)})),turnId:active(g).id,turnStartedAt:g.turnStartedAt,phase:g.phase,die:g.die,steps:g.bonuses[0]||g.steps,bonus:Boolean(g.bonuses.length),sixes:g.sixes,stats:Object.fromEntries(g.players.map(p=>[p.id,{...g.stats[p.id],score:statisticalScore(g,p.id)}])),rankings:g.rankings,finishEvents:g.finishEvents,log:g.log,animation:g.animation||null,lastEvent:g.lastEvent||null,startedAt:g.startedAt,notBefore:g.notBefore};}


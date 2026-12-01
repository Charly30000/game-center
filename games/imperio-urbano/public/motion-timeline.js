import {MOVE_MAX_MS,MOVE_STEP_MS} from './tv-space.js';

export const MOTION_LEAD_MS=320;
const DICE_MS=1200;
const GUARD_MS=1150;
const CARD_MS=5200;
export const DICE_SETTLED=.78;
export const TRANSFER_SETTLED=.73;
const BANK_MS=1050;
const PLAYER_PAYMENT_MS=2400;
const BOARD_SIZE=40;
const clamp=value=>Math.max(0,Math.min(1,value));
export const easeMotion=value=>value*value*(3-2*value);
const cell=value=>((value%BOARD_SIZE)+BOARD_SIZE)%BOARD_SIZE;

export function planMotion(events,now){
  const clips=[],transfers=[],crossings=[];
  let at=now+MOTION_LEAD_MS;
  let batch=[];
  function flushTransfers(){
    if(!batch.length)return;
    const direct=batch.find(event=>event.payer&&event.recipient);
    const duration=direct?PLAYER_PAYMENT_MS:BANK_MS;
    const main=direct??batch[0];
    clips.push({seq:main.seq,type:'transfer',actor:main.actor,at,duration});
    for(const event of batch)transfers.push({...event,at,duration,settlesAt:at+duration*TRANSFER_SETTLED});
    at+=duration;
    batch=[];
  }
  for(const event of events){
    if(event.type==='transfer'){
      if(event.source==='start'&&event.moveSeq!=null)crossings.push(event);
      else batch.push(event);
      continue;
    }
    let duration;
    let linked=[];
    if(['roll','utility-roll'].includes(event.type))duration=DICE_MS;
    else if(event.type==='card')duration=CARD_MS;
    else if(event.type==='move'&&event.steps)duration=Math.min(Math.abs(event.steps)*MOVE_STEP_MS,MOVE_MAX_MS);
    else if(event.type==='jail'&&event.from!==event.to)duration=GUARD_MS;
    else if(event.developments?.length&&['build','sell'].includes(event.type)){
      duration=event.developments.some(change=>change.to===5)?3300:2700;
      linked=batch.filter(transfer=>transfer.source===event.type&&transfer.tile===event.tile&&transfer.actor===event.actor);
      batch=batch.filter(transfer=>!linked.includes(transfer));
    }
    else continue;
    flushTransfers();
    const {seq,type,actor,from,to,steps,dice,tile,deck,cardName,instruction,developments}=event;
    clips.push({seq,type,actor,from,to,steps,dice,tile,deck,cardName,instruction,developments,at,duration});
    for(const transfer of linked)transfers.push({...transfer,at,duration,settlesAt:at+duration*TRANSFER_SETTLED});
    at+=duration;
  }
  flushTransfers();
  for(const event of crossings){
    const move=clips.find(clip=>clip.seq===event.moveSeq);
    if(!move||move.steps<=0)continue;
    const distance=BOARD_SIZE-move.from;
    const crossing=move.at+move.duration*Math.min(1,distance/move.steps);
    transfers.push({...event,at:crossing,settlesAt:crossing,duration:BANK_MS});
  }
  return clips.length?{clips,transfers:transfers.sort((a,b)=>a.at-b.at),until:at}:null;
}

export function frameOfMotion(motion,now){
  if(!motion||now>=motion.until)return null;
  const clip=motion?.clips.find(item=>now<item.at+item.duration);
  if(!clip)return null;
  if(now<clip.at)return {clip,waiting:true,progress:0};
  const progress=clamp((now-clip.at)/clip.duration);
  if(!Number.isInteger(clip.from))return {clip,progress};
  if(clip.type==='jail')return {clip,progress,from:clip.from,to:clip.to,fraction:easeMotion(progress)};
  const travelled=progress*Math.abs(clip.steps);
  const index=Math.floor(travelled),direction=Math.sign(clip.steps);
  return {clip,progress,from:cell(clip.from+index*direction),to:cell(clip.from+(index+1)*direction),fraction:travelled-index};
}

export function positionsDuringMotion(game,now){
  const positions=new Map(game.players.map(player=>[player.id,player.position]));
  if(!(game.motion?.until>now))return positions;
  const firstPending=new Set();
  for(const clip of game.motion?.clips??[]){
    if(clip.from===undefined||firstPending.has(clip.actor)||now>=clip.at+clip.duration)continue;
    positions.set(clip.actor,clip.from);
    firstPending.add(clip.actor);
  }
  return positions;
}

export function dicePresentation(game,now){
  if(!game)return {values:null,roll:null};
  const frame=frameOfMotion(game.motion,now);
  if(frame?.clip.dice&&!frame.waiting){
    return {roll:frame,values:frame.progress>=DICE_SETTLED?frame.clip.dice:null};
  }
  const next=frame?.clip.seq??Infinity;
  const values=game.events.findLast(event=>event.dice&&event.seq<next)?.dice??(!frame?game.dice:null);
  return {values,roll:null};
}

export function revealedEvents(game,now){
  const frame=frameOfMotion(game.motion,now);
  if(!frame)return game.events;
  const {clip,waiting,progress}=frame;
  const cutoff=waiting||clip.dice&&progress<DICE_SETTLED?clip.seq-1:clip.seq;
  const settlements=new Map(game.motion.transfers?.map(event=>[event.seq,event.settlesAt]));
  return game.events.filter(event=>settlements.has(event.seq)?settlements.get(event.seq)<=now:event.seq<=cutoff);
}

export function visiblePlayers(game,now){
  const frame=frameOfMotion(game.motion,now);
  if(!frame)return game.players;
  const positions=positionsDuringMotion(game,now);
  const balances=new Map();
  for(const {payer,recipient,amount,settlesAt} of game.motion.transfers??[]){
    if(now<settlesAt)continue;
    if(payer)balances.set(payer,(balances.get(payer)??0)-amount);
    if(recipient)balances.set(recipient,(balances.get(recipient)??0)+amount);
  }
  return game.players.map(player=>{
    const prior=game.motion.before?.find(p=>p.id===player.id);
    const change=balances.get(player.id)??0;
    return {...player,...prior,cash:(prior?.cash??player.cash)+(prior?change:0),
      position:frame.clip.actor===player.id&&frame.from!==undefined?frame.from:positions.get(player.id)};
  });
}

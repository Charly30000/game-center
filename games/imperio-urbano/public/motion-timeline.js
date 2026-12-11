import {MOVE_MAX_MS,MOVE_STEP_MS} from './tv-space.js';
import {actionTitles} from './action-artwork.js';

export const MOTION_LEAD_MS=320;
const DICE_MS=1200;
const GUARD_MS=1150;
const CARD_MS=5200;
export const DICE_SETTLED=.78;
export const TRANSFER_SETTLED=.73;
const BANK_MS=1050;
const PLAYER_PAYMENT_MS=2400;
const ANNOUNCEMENT_MS=3500;
const DEBT_LIQUIDATION_MS=4000;
const BANKRUPTCY_MS=7500;
const BANKRUPTCY_SETTLE_MS=1400;
const BOARD_SIZE=40;
const clamp=value=>Math.max(0,Math.min(1,value));
export const easeMotion=value=>value*value*(3-2*value);
const cell=value=>((value%BOARD_SIZE)+BOARD_SIZE)%BOARD_SIZE;

export function mortgageDrop(progress){
  if(progress<.23)return null;
  const fall=clamp((progress-.23)/.38);
  const bounce=clamp((progress-.61)/.21);
  return {
    height:2.1*(1-fall*fall)+.72*bounce*(1-bounce),
    tilt:.14*(1-fall)+.10*Math.sin(2*Math.PI*bounce)*(1-bounce),
  };
}

export const isMortgageMotion=clip=>clip?.type==='mortgage'||clip?.type==='redeem';

export function mortgageLaunch(progress){
  if(progress>=.76)return null;
  const lift=clamp((progress-.22)/.54);
  return {
    height:3.1*lift*(2-lift),
    tilt:.70*lift,
    turn:Math.PI*1.25*lift,
    scale:1-.85*easeMotion(clamp((lift-.68)/.32)),
  };
}

export function planMotion(events,now){
  const clips=[],transfers=[],crossings=[];
  let at=now+MOTION_LEAD_MS;
  let batch=[];
  function scheduleTransfer(event,clip){
    const settlesAt=clip.settlesAt??clip.at+Math.min(clip.duration,PLAYER_PAYMENT_MS)*TRANSFER_SETTLED;
    transfers.push({...event,at:clip.at,duration:clip.duration,settlesAt});
  }
  function flushAnnouncements(){
    if(!batch.length)return;
    const bankruptcy=batch.find(event=>event.liquidation);
    const debtLiquidation=batch.find(event=>event.debtLiquidation);
    const card=batch.find(event=>event.type==='card');
    const jail=batch.find(event=>event.type==='jail');
    const works=batch.find(event=>event.developments?.length);
    const payments=batch.filter(event=>event.type==='transfer');
    const onlyDirect=batch.every(event=>event.payer&&event.recipient);
    const main=bankruptcy??debtLiquidation??jail??works??card??batch.find(event=>event.type!=='transfer')??batch[0];
    const {seq,type,actor,from,to,tile,deck,cardName,instruction,developments,liquidation}=main;
    const duration=bankruptcy?BANKRUPTCY_MS
      :debtLiquidation?DEBT_LIQUIDATION_MS
      :card?CARD_MS
      :onlyDirect?PLAYER_PAYMENT_MS:ANNOUNCEMENT_MS;
    const clip={seq,type,actor,from,to,tile,deck,cardName,instruction,developments,at,duration,announcements:batch.map(event=>event.seq)};
    if(liquidation){clip.liquidation=liquidation;clip.settlesAt=at+BANKRUPTCY_SETTLE_MS;}
    clips.push(clip);
    for(const event of payments)scheduleTransfer(event,clip);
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
    if(['roll','utility-roll'].includes(event.type))duration=DICE_MS;
    else if(event.type==='move'&&event.steps)duration=Math.min(Math.abs(event.steps)*MOVE_STEP_MS,MOVE_MAX_MS);
    else {
      if(Object.hasOwn(actionTitles,event.type))batch.push(event);
      continue;
    }
    flushAnnouncements();
    const {seq,type,actor,from,to,steps,dice,tile}=event;
    clips.push({seq,type,actor,from,to,steps,dice,tile,at,duration});
    at+=duration;
  }
  flushAnnouncements();
  for(const event of crossings){
    const move=clips.find(clip=>clip.seq===event.moveSeq);
    if(!move||move.steps<=0)continue;
    const distance=BOARD_SIZE-move.from;
    const crossing=move.at+move.duration*Math.min(1,distance/move.steps);
    transfers.push({...event,at:crossing,settlesAt:crossing,duration:BANK_MS});
  }
  return clips.length?{clips,transfers:transfers.sort((a,b)=>a.at-b.at),firstSeq:events[0].seq,until:at}:null;
}

export function frameOfMotion(motion,now){
  if(!motion||now>=motion.until)return null;
  const clip=motion?.clips.find(item=>now<item.at+item.duration);
  if(!clip)return null;
  if(now<clip.at)return {clip,waiting:true,progress:0};
  const progress=clamp((now-clip.at)/clip.duration);
  if(!Number.isInteger(clip.from))return {clip,progress};
  if(clip.type==='jail')return {clip,progress,from:clip.from,to:clip.to,fraction:easeMotion(clamp((now-clip.at)/GUARD_MS))};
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
  const next=frame?.clip.announcements?.[0]??frame?.clip.seq??Infinity;
  const values=game.events.findLast(event=>event.dice&&event.seq<next)?.dice??(!frame?game.dice:null);
  return {values,roll:null};
}

export function revealedEvents(game,now){
  const frame=frameOfMotion(game.motion,now);
  if(!frame)return game.events;
  const {clip,waiting,progress}=frame;
  const cutoff=waiting||clip.dice&&progress<DICE_SETTLED?(clip.announcements?.[0]??clip.seq)-1:(clip.announcements?.at(-1)??clip.seq);
  const settlements=new Map(game.motion.transfers?.map(event=>[event.seq,event.settlesAt]));
  return game.events.filter(event=>{
    if(event.seq>=game.motion.firstSeq&&(event.type==='turn'||event.type==='win'))return false;
    return settlements.has(event.seq)?settlements.get(event.seq)<=now:event.seq<=cutoff;
  });
}

export function visibleTurn(game,now){
  const motion=game.motion;
  return (motion?.until>now?motion.turnBefore:motion?.turnAfter)??{turnId:game.turnId,turn:game.turn};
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

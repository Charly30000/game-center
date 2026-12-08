const sounds={
  start:'turno',turn:'turno',roll:'dados','utility-roll':'dados',card:'carta',
  buy:'compra',auction:'subasta',build:'obra',sell:'derribo',mortgage:'hipoteca',
  redeem:'rescate',jail:'guardia',release:'rescate',bankrupt:'bancarrota',
  'trade-open':'turno','trade-counter':'turno',trade:'trato',
};
const operationSounds=new Set(['buy','build','sell','mortgage','redeem','trade','bankrupt','jail']);
export const soundEffects=[...new Set([...Object.values(sounds),'paso','salida','pago','cobro','victoria','derrota'])];

export function audioCues(state,after,now){
  const {game,role,me}=state;
  if(state.phase!=='playing'||!game||(role!=='tv'&&role!=='player'))return [];
  const clips=game.motion?.clips??[];
  const bySeq=new Map(clips.flatMap(clip=>(clip.announcements??[clip.seq]).map(seq=>[seq,clip])));
  const cues=[];
  const add=(sound,at,volume=1)=>cues.push({sound,at,volume});

  for(const event of game.events){
    if(event.seq<=after)continue;
    const tradePrompt=event.type==='trade-open'||event.type==='trade-counter';
    if(tradePrompt&&role==='player'&&(!me||me.id!==event.fromPlayer&&me.id!==event.toPlayer))continue;
    const clip=bySeq.get(event.seq);
    if(event.type==='move'&&clip){
      const count=Math.abs(clip.steps);
      for(let step=1;step<=count;step++)add('paso',clip.at+step*clip.duration/count,step===count?.70:.4);
      continue;
    }
    const sound=sounds[event.type];
    if(!sound)continue;
    if(event.type==='turn'&&event.seq>=game.motion?.firstSeq){add(sound,game.motion.until);continue;}
    const boundary=clips.find(item=>item.seq>event.seq)?.at??game.motion?.until??now;
    const at=clip?.at??boundary;
    if(event.type==='jail'&&clip)add(sound,at+clip.duration*.86);
    else if(['build','sell'].includes(event.type)&&clip)add(sound,at+clip.duration*.18);
    else add(sound,at,tradePrompt?.62:1);
  }

  const transfers=new Set();
  for(const event of game.motion?.transfers??[]){
    if(event.seq<=after||operationSounds.has(event.source))continue;
    const personalReceipt=role==='player'&&event.recipient===me?.id;
    const sound=event.source==='start'?'salida':event.payer&&!personalReceipt?'pago':'cobro';
    const key=`${sound}:${event.settlesAt}`;
    if(transfers.has(key))continue;
    transfers.add(key);add(sound,event.settlesAt);
  }
  return cues.sort((a,b)=>a.at-b.at);
}

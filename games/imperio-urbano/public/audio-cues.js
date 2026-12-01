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
  if(state.phase!=='playing'||!game)return [];
  const clips=game.motion?.clips??[];
  const bySeq=new Map(clips.map(clip=>[clip.seq,clip]));
  const audible=id=>role==='tv'||(me&&id===me.id);
  const cues=[];
  const add=(sound,at,volume=1)=>cues.push({sound,at,volume});

  for(const event of game.events){
    if(event.seq<=after||!audible(event.actor??game.turnId)&&!audible(event.fromPlayer)&&!audible(event.toPlayer))continue;
    const clip=bySeq.get(event.seq);
    if(event.type==='move'&&clip){
      const count=Math.abs(clip.steps);
      for(let step=1;step<=count;step++)add('paso',clip.at+step*clip.duration/count,step===count?.70:.4);
      continue;
    }
    const sound=sounds[event.type];
    if(!sound)continue;
    const boundary=clips.find(item=>item.seq>event.seq)?.at??game.motion?.until??now;
    const at=clip?.at??boundary;
    if(event.type==='jail'&&clip)add(sound,at+clip.duration*.86);
    else if(['build','sell'].includes(event.type)&&clip)add(sound,at+clip.duration*.18);
    else add(sound,at,event.type.startsWith('trade-')?.62:1);
  }

  const transfers=new Set();
  for(const event of game.motion?.transfers??[]){
    if(event.seq<=after||!audible(event.payer)&&!audible(event.recipient)||operationSounds.has(event.source))continue;
    const sound=event.source==='start'?'salida':event.payer&&(role==='tv'||event.payer===me?.id)?'pago':'cobro';
    const key=`${sound}:${event.settlesAt}`;
    if(transfers.has(key))continue;
    transfers.add(key);add(sound,event.settlesAt);
  }
  return cues.sort((a,b)=>a.at-b.at);
}

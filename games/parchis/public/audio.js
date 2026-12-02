import {createAudioTimeline,isGameAudioState} from './audio-events.js';
import {createAudioPlayer} from './audio-player.js';
export function createGameAudio({button,root=document,now=()=>performance.now(),player=createAudioPlayer({now})}={}){
  let enabled=true,state=null,offset=0,online=true,baseline=true,disposed=false;
  const timeline=createAudioTimeline(),key='parchis.soundEnabled';
  try{enabled=localStorage.getItem(key)!=='false';}catch{}
  const visible=()=>!root.hidden;
  function show(){if(!button)return;button.setAttribute('aria-pressed',String(enabled));button.setAttribute('aria-label',enabled?'Silenciar sonidos':'Activar sonidos');button.title=enabled?'Silenciar sonidos':'Activar sonidos';}
  player.setEnabled(enabled);show();
  function tick(){
    if(disposed||!state||!online)return;
    const cues=timeline.update(state,now()+offset,{baseline:baseline||!visible()});baseline=false;
    if(!enabled||!visible()||!isGameAudioState(state))return;
    for(const cue of cues)void player.play(cue.sound,{
      volume:cue.volume,
      expiresAt:cue.expiresAt-offset,
      alignEndAt:cue.alignEndAt===undefined?undefined:cue.alignEndAt-offset,
    });
  }
  function interact(event){
    if(!event.isTrusted||!enabled||!visible())return;void player.unlock();
  }
  function toggle(event){event.stopPropagation();enabled=!enabled;try{localStorage.setItem(key,String(enabled));}catch{}player.setEnabled(enabled);show();if(enabled)void player.unlock();}
  function visibility(){player.stop();baseline=true;}
  button?.addEventListener('click',toggle);root.addEventListener('pointerdown',interact,true);root.addEventListener('keydown',interact,true);root.addEventListener('click',interact,true);root.addEventListener('visibilitychange',visibility);
  const timer=setInterval(tick,80);
  return {
    update(next){if(state&&(!isGameAudioState(next)||state.room?.id!==next.room?.id||state.roundId!==next.roundId||state.role!==next.role))player.stop();state=next;offset=next?.serverClockOffset??(next?next.serverNow-now():0);tick();},
    setOnline(value){online=value;if(!online){player.stop();baseline=true;}},
    error(){if(enabled&&online&&visible()&&isGameAudioState(state))void player.play('error');},
    dispose(){disposed=true;clearInterval(timer);button?.removeEventListener('click',toggle);root.removeEventListener('pointerdown',interact,true);root.removeEventListener('keydown',interact,true);root.removeEventListener('click',interact,true);root.removeEventListener('visibilitychange',visibility);player.dispose();},
  };
}

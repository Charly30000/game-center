const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 14 7-7 7 7m-14 6 7-7 7 7"/></svg>';

export function createBotSettings(host,{action,maxPlayers=8}){
  host.innerHTML=`<div class="setting-quantity"><div><strong id="botCount-label">Bots</strong><small data-bot-capacity></small></div><div class="setting-stepper" role="group" aria-labelledby="botCount-label"><button type="button" data-bot-step="1" aria-label="Aumentar bots">${arrow}</button><output data-bot-count aria-live="polite" aria-atomic="true"></output><button type="button" data-bot-step="-1" aria-label="Reducir bots" class="step-down">${arrow}</button></div></div>`;
  let state,pending=false,disposed=false,online=true;
  function update(next){
    state=next;
    const humans=state.players.filter(player=>!player.bot).length,value=state.settings.botCount??0,max=Math.min(7,maxPlayers-humans);
    host.querySelector('[data-bot-count]').value=value;
    host.querySelector('[data-bot-capacity]').textContent=`${humans} personas · ${value} bots · máximo ${maxPlayers} plazas.`;
    host.querySelector('.setting-stepper').setAttribute('aria-busy',String(pending));
    for(const button of host.querySelectorAll('[data-bot-step]')){
      const nextValue=value+Number(button.dataset.botStep);
      button.disabled=!online||nextValue<0||nextValue>max;
      button.setAttribute('aria-disabled',String(button.disabled||pending));
    }
  }
  async function click(event){
    const button=event.target.closest('[data-bot-step]');
    if(!button||button.disabled||pending||!state)return;
    const value=(state.settings.botCount??0)+Number(button.dataset.botStep);
    pending=true;update(state);
    try{await action('settings',{botCount:value});}
    finally{pending=false;if(!disposed)update(state);}
  }
  host.addEventListener('click',click);
  return {update,setOnline(value){online=value;if(state)update(state);},dispose(){disposed=true;host.removeEventListener('click',click);host.replaceChildren();}};
}

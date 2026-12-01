export function createGameSettings(host,{action}){
  host.innerHTML='<fieldset class="cpu-settings"><legend>Rivales automáticos</legend><div class="stepper"><button type="button" data-minus aria-label="Quitar un rival automático"><span class="ui-icon" data-icon="minus" aria-hidden="true"></span></button><output aria-live="polite"></output><button type="button" data-plus aria-label="Añadir un rival automático"><span class="ui-icon" data-icon="plus" aria-hidden="true"></span></button></div><small></small></fieldset>';
  const minus=host.querySelector('[data-minus]'),plus=host.querySelector('[data-plus]');
  let count=0;
  minus.onclick=()=>action('settings',{botCount:count-1});
  plus.onclick=()=>action('settings',{botCount:count+1});
  return {
    update(state){
      count=state.settings.botCount??0;
      const humans=state.players.filter(p=>p.online&&p.ready&&!p.bot).length;
      minus.disabled=count===0;
      plus.disabled=count>=8-Math.max(1,humans);
      host.querySelector('output').textContent=String(count);
      host.querySelector('small').textContent=count+humans>8?'Reduce los rivales para dejar sitio a todos.':'De dos a ocho plazas entre personas y CPU.';
    },
    dispose(){host.replaceChildren();},
  };
}

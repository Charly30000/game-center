const quantitySettings={drawLimit:{label:'Límite de cartas',min:1,max:108},botCount:{label:'Bots',min:0,max:9}};
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 14 7-7 7 7m-14 6 7-7 7 7"/></svg>';
function quantityControl(key,description){
  const {label}=quantitySettings[key];
  return `<div class="setting-quantity" ${key==='drawLimit'?'data-limit':''}><div><strong id="${key}-label">${label}</strong><small ${key==='botCount'?'data-capacity':''}>${description}</small></div><div class="setting-stepper" role="group" aria-labelledby="${key}-label"><button type="button" data-quantity="${key}" data-step="1" aria-label="Aumentar ${label.toLowerCase()}">${arrow}</button><output data-quantity-value="${key}" aria-live="polite" aria-atomic="true"></output><button type="button" data-quantity="${key}" data-step="-1" aria-label="Reducir ${label.toLowerCase()}" class="step-down">${arrow}</button></div></div>`;
}
export function createGameSettings(host,{action}){
  host.innerHTML=`<p class="settings-intro">Vuestras cartas. Vuestras reglas.</p>
    <label>Acumular penalizaciones<select data-setting="stackMode"><option value="none">Sin acumulación</option><option value="same">+2 con +2 · +4 con +4</option><option value="mixed">Mixta: +2 y +4 entre sí</option></select><small>El siguiente paga la suma o responde con otra carta de robo permitida.</small></label>
    <label class="setting-check"><input type="checkbox" data-setting="penaltySkip"><span>Perder turno al pagar +2 / +4<small>Desactivado: roba la penalización y puede jugar.</small></span></label>
    <label>Cambio de color<select data-setting="colorChoice"><option value="manual">Lo elige quien juega</option><option value="random">Aleatorio, decidido por el servidor</option></select></label>
    <label>Si no puedes jugar<select data-setting="drawMode"><option value="limit">Robar hasta un límite</option><option value="until">Robar hasta tener una jugable</option></select></label>
    ${quantityControl('drawLimit','El robo se detiene al encontrar una carta jugable.')}
    ${quantityControl('botCount','')}
    <details><summary>Cómo jugar</summary><p>7 cartas por participante. Iguala color, número o símbolo. Bloqueo salta al siguiente; cambio de sentido invierte el orden. Con dos jugadores ambos te devuelven el turno.</p><p>El +4 normal exige no tener el color activo. Al acumular se permite responder con las penalizaciones configuradas sin exigir color.</p><p>Con dos cartas, activa «¡Última!» antes de jugar. Si lo olvidas, puedes avisar después o recibir dos cartas si te pillan antes de la siguiente jugada.</p><p>Gana quien vacía su mano. Las penalizaciones finales se cobran. La mesa se baraja conservando la carta superior cuando se termina el mazo.</p><p>Sin límite de tiempo para decidir. Solo se automatizan bots y jugadores desconectados (tras 8 segundos).</p></details>`;
  let state,disposed=false;
  const pending=new Set();
  const change=async event=>{
    const input=event.target,key=input.dataset.setting;if(!key)return;
    const value=input.type==='checkbox'?input.checked:input.value;
    if(!await action('settings',{[key]:value}))update(state);
  };
  host.addEventListener('change',change);
  const click=async event=>{
    const button=event.target.closest('[data-quantity]');
    if(!button||button.disabled||!state||pending.has(button.dataset.quantity))return;
    const key=button.dataset.quantity,value=state.settings[key]+Number(button.dataset.step);
    pending.add(key);update(state);
    try{await action('settings',{[key]:value});}
    finally{pending.delete(key);if(!disposed)update(state);}
  };
  host.addEventListener('click',click);
  function update(next){
    state=next;
    for(const input of host.querySelectorAll('[data-setting]')){
      const value=state.settings[input.dataset.setting];
      if(input.type==='checkbox')input.checked=value;else if(document.activeElement!==input)input.value=value;
    }
    host.querySelector('[data-limit]').hidden=state.settings.drawMode==='until';
    const humans=state.players.filter(player=>!player.bot).length;
    host.querySelector('[data-capacity]').textContent=`${humans} personas · ${state.settings.botCount} bots · máximo 10 plazas. Hace falta una persona y al menos dos participantes.`;
    for(const [key,{min,max}]of Object.entries(quantitySettings)){
      const value=state.settings[key],limit=key==='botCount'?Math.min(max,10-humans):max;
      host.querySelector(`[data-quantity-value="${key}"]`).value=value;
      host.querySelector(`[data-quantity-value="${key}"]`).parentElement.setAttribute('aria-busy',String(pending.has(key)));
      for(const button of host.querySelectorAll(`[data-quantity="${key}"]`)){
        const nextValue=value+Number(button.dataset.step);
        button.disabled=nextValue<min||nextValue>limit;
        button.setAttribute('aria-disabled',String(button.disabled||pending.has(key)));
      }
    }
  }
  return {update,dispose(){disposed=true;host.removeEventListener('change',change);host.removeEventListener('click',click);host.replaceChildren();}};
}

import {themes} from './board-assets.js';
const toggles=[
 ['autoRoll','Lanzamiento automático de dados'],
 ['startOutside','Iniciar con una ficha fuera'],['counterclockwise','Sentido antihorario'],
 ['exitLastOnly','Salida ocupada: enviar a casa solo la última ficha de otro color','Si hay dos fichas, afecta a la última de otro color en llegar, aunque sea aliada. Desactivado: enviar a casa ambas de otros colores.'],['exitCaptureBonus','Contar 20 al sacar ficha y capturar'],
 ['doubleFirst','Sacar dos fichas solo la primera vez'],['doubleAllHome','Sacar dos si todas están en casa'],['doubleAlways','Sacar dos fichas siempre'],['optionalFive','El cinco no obliga a sacar ficha'],
 ['mustStopSafe','Parar en el último seguro antes del pasillo'],['jumpUnsafe','Saltar barreras fuera de seguros','El seis obliga a romper los puentes en seguros y los del pasillo si están activados.'],['mixedBarrier','Distintos jugadores forman barrera en seguros'],
 ['laneBridges','Puentes en el pasillo de llegada','Dos fichas propias bloquean el paso también en el pasillo. Un seis obliga a abrir el puente.'],
 ['stopTwelveAfterGoal','Contar solo 6 tras la primera ficha en meta','Desde que una ficha propia alcance la meta, el seis contará 6 casillas, anulando cualquier avance extra de 7 o 12.'],
 ['protectLastSafe','Proteger las fichas en seguros frente a tres seises','Activada: la ficha penalizable no vuelve a casa si está en cualquier seguro del recorrido.'],
];
const arrow='<span class="ui-icon" data-icon="step" aria-hidden="true"></span>';
export function createGameSettings(host,{action,dialogs}){
 let state,open=false,pending=false,disposed=false;
 const modalHost=document.querySelector('#dialogs');
 const change=(key,value)=>action('settings',{[key]:value});
 host.innerHTML=`<div class="parchis-setup"><button type="button" data-open-rules>Reglas de la partida <span class="ui-icon" data-icon="settings" aria-hidden="true"></span></button><label>Colores del tablero<select data-setting="board">${[3,4,5,6].map(n=>`<option value="${n}">${n} colores · hasta ${n} jugadores</option>`).join('')}</select></label><label>Tablero tematizado<select data-setting="theme">${themes.map(t=>`<option value="${t.id}">${t.name}</option>`).join('')}</select></label><label class="switch-row"><input type="checkbox" data-setting="teams">Jugar por equipos</label><div class="setting-quantity"><div><strong id="bot-count-label">Bots</strong><small data-capacity></small></div><div class="setting-stepper" role="group" aria-labelledby="bot-count-label"><button type="button" data-bot-step="1" aria-label="Añadir bot">${arrow}</button><output data-bot-count></output><button type="button" data-bot-step="-1" class="step-down" aria-label="Quitar bot">${arrow}</button></div></div></div>`;
 function fields(){
  const s=state.settings;
  return '<div class="parchis-rule-fields">'+`<fieldset class="finish-settings"><legend>Final de la partida</legend><label class="switch-row"><input type="radio" name="parchis-finish" data-rule="finishFirst" ${s.finishFirst?'checked':''} required><span>Acabar cuando gana un jugador<small>El ganador suma 1 punto; en equipos, cada compañero suma 1.</small></span></label><label class="switch-row"><input type="radio" name="parchis-finish" data-rule="finishLast" ${s.finishLast?'checked':''} required><span>Acabar si solo queda un jugador<small>Puntos según el puesto, hasta 0 para el último. En equipos se suman los de sus integrantes.</small></span></label></fieldset>`+toggles.map(([key,label,help])=>`<label class="switch-row"><input type="checkbox" data-rule="${key}" ${s[key]?'checked':''}><span>${label}${help?`<small>${help}</small>`:''}</span></label>`).join('')+`<label>Un seis sin fichas en casa<select data-rule="emptyHomeSix">${[6,7,12].map(n=>`<option value="${n}" ${s.emptyHomeSix===n?'selected':''}>Avanzar ${n} casillas</option>`).join('')}</select></label><div class="pieces-setting" role="group" aria-labelledby="pieces-label"><span id="pieces-label">Número de fichas</span><div class="number-stepper"><button type="button" data-pieces-step="-1" aria-label="Una ficha menos"><span class="ui-icon" data-icon="back" aria-hidden="true"></span></button><output data-pieces-count>${s.pieces}</output><button type="button" data-pieces-step="1" aria-label="Una ficha más"><span class="ui-icon" data-icon="forward" aria-hidden="true"></span></button></div></div><label>Al sacar tres seises<select data-rule="threeSixes">${[['last-die','Devolver la última ficha movida con el dado'],['skip','Saltar turno sin devolver fichas'],['continue','Seguir jugando']].map(([v,t])=>`<option value="${v}" ${s.threeSixes===v?'selected':''}>${t}</option>`).join('')}</select><small>La penalización ignora las fichas movidas con premios de 10 o 20. Los pasillos y la meta están protegidos.</small></label><label class="switch-row"><input type="checkbox" data-rule="tvFollowMovement" ${s.tvFollowMovement?'checked':''}><span>Seguir la ficha con zoom en la TV<small>La cámara se acerca, sigue la ficha mientras se mueve y vuelve al tablero completo. Desactivada: la TV mantiene la vista completa.</small></span></label></div>`;
 }
 function updateRules(){
  if(!open)return;
  for(const input of modalHost.querySelectorAll('[data-rule]')){const value=state.settings[input.dataset.rule];if(input.type==='checkbox'||input.type==='radio')input.checked=value;else input.value=String(value);}
  const count=modalHost.querySelector('[data-pieces-count]');if(count)count.value=state.settings.pieces;
  for(const b of modalHost.querySelectorAll('button[data-pieces-step]'))b.disabled=pending||state.settings.pieces+Number(b.dataset.piecesStep)<1||state.settings.pieces+Number(b.dataset.piecesStep)>8;
 }
 function onRule(event){
  const input=event.target,key=input.dataset.rule;if(!key)return;
  if(input.type==='radio'){if(input.checked)action('settings',{finishFirst:key==='finishFirst',finishLast:key==='finishLast'});return;}
  change(key,input.type==='checkbox'?input.checked:key==='emptyHomeSix'?Number(input.value):input.value);
 }
 async function onPieceStep(event){
  const button=event.target.closest('button[data-pieces-step]');if(!button||button.disabled||pending)return;
  event.preventDefault();event.stopPropagation();pending=true;const value=state.settings.pieces+Number(button.dataset.piecesStep);updateRules();
  try{await change('pieces',value);}finally{pending=false;if(!disposed)updateRules();}
 }
 async function showRules(){
  if(open)return;open=true;const id=state.roundId;
  const done=dialogs.ask({kind:'rules',title:'Vuestra forma de jugar',body:fields(),confirm:'Listo',cancel:false,valid:()=>state.phase==='lobby'&&state.roundId===id});
  modalHost.querySelector('.modal')?.classList.add('parchis-rules-modal');updateRules();modalHost.addEventListener('change',onRule);modalHost.addEventListener('click',onPieceStep);
  await done;open=false;modalHost.removeEventListener('change',onRule);modalHost.removeEventListener('click',onPieceStep);
 }

 const onChange=event=>{const key=event.target.dataset.setting;if(key)change(key,event.target.type==='checkbox'?event.target.checked:key==='board'?Number(event.target.value):event.target.value);};
 const onClick=async event=>{
  if(event.target.closest('button[data-open-rules]'))return showRules();
  const button=event.target.closest('button[data-bot-step]');if(!button||button.disabled||pending)return;pending=true;
  const count=state.players.filter(p=>p.bot).length+Number(button.dataset.botStep);update(state);
  try{await action('set-bot-count',{count});}finally{pending=false;if(!disposed)update(state);}
 };
 host.addEventListener('change',onChange);host.addEventListener('click',onClick);
 function update(next){
  state=next;for(const input of host.querySelectorAll('[data-setting]')){const value=state.settings[input.dataset.setting];if(input.type==='checkbox'||input.type==='radio')input.checked=value;else input.value=String(value);}
  const bots=state.players.filter(p=>p.bot).length,humans=state.players.length-bots,limit=state.settings.board-humans;
  host.querySelector('[data-bot-count]').value=bots;host.querySelector('[data-capacity]').textContent=`${humans} personas · ${bots} bots · ${state.settings.board} plazas`;
  for(const b of host.querySelectorAll('button[data-bot-step]'))b.disabled=pending||bots+Number(b.dataset.botStep)<0||bots+Number(b.dataset.botStep)>limit;
  updateRules();
 }
 return {update,dispose(){disposed=true;if(open)dialogs.close();host.removeEventListener('change',onChange);host.removeEventListener('click',onClick);host.replaceChildren();}};
}




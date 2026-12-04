// Ventanas integradas con foco contenido; no dependen de window.confirm.
export function createDialogs(host){
  let pending,previous;
  function close(value=false){
    const resolve=pending?.resolve;pending=null;host.replaceChildren();
    if(previous?.isConnected)previous.focus({preventScroll:true});previous=null;resolve?.(value);
  }
  function update(){
    if(!pending)return;
    host.querySelector('.dialog-body').innerHTML=typeof pending.body==='function'?pending.body():pending.body||'';
    host.querySelector('#modal-confirm').disabled=pending.valid?!pending.valid():false;
  }
  function ask({title,body,confirm='Confirmar',valid,kind='confirm',cancel=true}){
    close();previous=document.activeElement;
    return new Promise(resolve=>{
      pending={body,valid,resolve,kind};
      host.innerHTML='<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title"></h2><div class="dialog-body"></div><div class="modal-actions"><button id="modal-cancel">Volver</button><button id="modal-confirm"></button></div></section></div>';
      host.querySelector('#modal-title').textContent=title;host.querySelector('#modal-confirm').textContent=confirm;
      if(cancel)host.querySelector('#modal-cancel').onclick=()=>close(false);else host.querySelector('#modal-cancel').remove();
      host.querySelector('#modal-confirm').onclick=()=>{if(!pending.valid||pending.valid())close(true);};
      update();host.querySelector(cancel?'#modal-cancel':'#modal-confirm').focus({preventScroll:true});
    });
  }
  host.addEventListener('keydown',event=>{
    if(!pending||event.key!=='Tab')return;
    const buttons=[...host.querySelectorAll('button:not(:disabled)')];
    if(event.shiftKey&&document.activeElement===buttons[0]){buttons.at(-1).focus();event.preventDefault();}
    else if(!event.shiftKey&&document.activeElement===buttons.at(-1)){buttons[0].focus();event.preventDefault();}
  });
  return {ask,update,close,get active(){return Boolean(pending);},get kind(){return pending?.kind;}};
}

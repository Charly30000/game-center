export function createGameView(host,{action}){
  let screen,loading=false,disposed=false,latest;
  async function mount(){
    loading=true;
    try{
      if(latest.role==='tv'){
        const {mountTV}=await import('./tv.js');
        if(!disposed)screen=mountTV(host,latest);
      }else{
        const {mountMobile}=await import('./mobile.js');
        if(!disposed)screen=mountMobile(host,{state:latest,action});
      }
    }catch(error){
      if(disposed)return;
      console.error('No se pudo abrir la pantalla de partida.',error);
      const retry=document.createElement('button');
      retry.textContent='Volver a cargar la partida';
      retry.onclick=()=>location.reload();
      host.replaceChildren(retry);
    }
  }
  return {
    update(state){
      latest=state;
      if(screen)screen.update(state.role==='tv'?state:{state,action});
      else if(!loading)void mount();
    },
    back:()=>screen?.back?.()||false,
    dispose(){disposed=true;screen?.dispose();host.replaceChildren();},
  };
}

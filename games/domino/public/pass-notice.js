export function createPassNotice({dialogs,action}){
  let state,active=false,online=false,seen=null,pendingKey=null,sending=false;
  const key=()=>state?.game?`${state.roundId}:${state.game.id}:${state.game.revision}:${state.me?.id}`:null;
  const canPass=()=>active&&online&&state?.role==='player'&&state.me?.playing&&state.phase==='playing'&&!state.game?.result&&state.game?.turnId===state.me.id&&state.me.privateData?.canPass;
  function show(force=false){
    if(!canPass()||sending||dialogs.active||!force&&seen===key())return;
    const current=key(),gameId=state.game.id,revision=state.game.revision;
    seen=current;pendingKey=current;
    const valid=()=>canPass()&&key()===current;
    dialogs.ask({kind:'pass',title:'No puedes colocar ninguna ficha',body:'<p>No tienes fichas que encajen y el pozo está vacío. Debes pasar el turno al siguiente jugador.</p>',confirm:'Pasar turno',cancel:false,valid})
      .then(async confirmed=>{if(pendingKey===current)pendingKey=null;if(confirmed&&valid()){sending=true;try{await action('pass',{gameId,revision});}finally{sending=false;}}});
  }
  return {
    update(next,options={}){
      state=next;active=Boolean(options.active);online=Boolean(options.online);
      if(dialogs.kind==='pass'&&(!canPass()||pendingKey!==key())){dialogs.close();pendingKey=null;seen=null;}
      show();
    },request(){show(true);},
  };
}

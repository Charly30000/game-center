const art = {
  buy:'compra', sell:'venta', mortgage:'hipoteca', redeem:'rescate', build:'obras',
  trade:'trato', 'trade-open':'trato', 'trade-counter':'trato','trade-reject':'trato',
  'trade-expire':'trato','trade-cancel':'trato', auction:'subasta', bid:'subasta',
  payment:'pago', cash:'cobro', bankrupt:'bancarrota',card:'cartas',
};
const city='./assets/city/';
export function actionArtwork(type,tile){
  if(art[type])return './assets/acciones/'+art[type]+'.webp';
  if(type==='win')return './assets/identidad/victoria.webp';
  if(type==='jail'||type==='release')return city+'tiles/10.webp';
  if(Number.isInteger(tile))return city+'tiles/'+tile+'.webp';
  if(type==='roll'||type==='utility-roll')return './assets/acciones/dados.webp';
  if(type==='start'||type==='order'||type==='turn')return city+'overview.webp';
  return '';
}

const illustratedActions=new Set(['buy','sell','build','mortgage','redeem','auction','bid','payment','cash','release','bankrupt']);

export function createFlatActionQueue(onCue){
  let lastSeq=null,queue=[],timer,active=false;
  function clear(){
    clearTimeout(timer);queue=[];active=false;onCue(null);
  }
  function advance(){
    const event=queue.shift();
    active=Boolean(event);onCue(event??null);
    if(event)timer=setTimeout(advance,event.type==='roll'?900:1500);
  }
  return {
    update(game,enabled){
      const events=game.events.filter(event=>event.seq>lastSeq&&illustratedActions.has(event.type));
      const initial=lastSeq===null;
      lastSeq=game.events.at(-1)?.seq??lastSeq;
      if(!enabled){if(active)clear();return;}
      if(initial||!events.length)return;
      queue=[...queue,...events].slice(-5);
      if(!active)advance();
    },
    dispose(){clearTimeout(timer);queue=[];},
  };
}

function element(tag,text){
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  return node;
}

export function mountOrderDraw(stage){
  const panel=element('section');
  panel.className='iu-order-draw';
  panel.hidden=true;panel.setAttribute('role','status');
  const header=element('header');
  const title=element('h3','Sorteo del Puerto');
  header.append(title);
  const subtitle=element('p'),rows=element('ol');
  panel.append(header,subtitle,rows);stage.append(panel);
  let started=false,timer;
  function hide(){clearTimeout(timer);panel.hidden=true;}
  return {
    update(game){
      if(started||!game.orderDraw)return;
      started=true;
      // La sala publica el resultado completo incluso cuando una TV llega después del sorteo.
      if(game.turn!==1||game.revision!==0)return;
      const {rounds,order,lottery}=game.orderDraw;
      const players=new Map(game.players.map(p=>[p.id,p]));
      const totals=new Map();
      let round=0;
      function drawList(ids,final){
        rows.replaceChildren(...ids.map((id,index)=>{
          const p=players.get(id),result=totals.get(id);
          const item=element('li');
          const img=element('img');
          img.src=city+'tokens/'+p.token+'.webp';img.alt='';
          const rank=element('span',final?String(index+1)+'.':'');
          const name=element('strong',p.name);
          const dice=element('b',result?result.dice.join(' + ')+' = '+result.total:'');
          item.append(rank,img,name,dice);return item;
        }));
      }
      panel.hidden=false;
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      function showFinal(){
        subtitle.textContent=(lottery?.length?'Se sortearon los empates persistentes. ':'')+'Orden de salida · Empieza '+players.get(order[0]).name+'.';
        drawList(order,true);timer=setTimeout(hide,3700);
      }
      function reveal(){
        const results=rounds[round];
        results.forEach(row=>totals.set(row.playerId,row));
        subtitle.textContent=round===0?'Tirada inicial de dos dados':'Desempate '+round;
        drawList(results.map(row=>row.playerId),false);
        if(!reduced)rows.animate?.([{opacity:.3,translate:'0 8px'},{opacity:1,translate:'0 0'}],{duration:280});
        round++;
        timer=setTimeout(round===rounds.length?showFinal:reveal,Math.min(1150,4400/Math.max(1,rounds.length)));
      }
      if(reduced){
        rounds.flat().forEach(row=>totals.set(row.playerId,row));
        showFinal();
      }else reveal();
    },
    dispose(){hide();panel.remove();},
  };
}

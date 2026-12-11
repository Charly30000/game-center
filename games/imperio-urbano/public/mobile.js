import {BOARD} from './board-data.js';
import {openGameDialog} from '/shared/host-view.js';
import {mountAuctionPresentation} from './auction-presentation.js';
import {createBoardMotion} from './board-motion.js';
import {diceFaces,mountMotionOverlay} from './motion-overlay.js';
import {mountFinancialPresentation} from './financial-presentation.js';
import {debtSummary} from './debt-summary.js';
import {createMapCamera} from './map-camera.js';
import {serverNow} from './server-clock.js';
import {dicePresentation,revealedEvents,visiblePlayers,visibleTurn} from './motion-timeline.js';
import {mapView, streetIndex, tileDetail, titleBook} from './mobile-city.js';
import {blank, button, escape, groupName, heading, icon, makeRenderer, money, playerById, rankLabel, tilesOf, tokenColor, tokenName, tokenPhoto} from './mobile-format.js';
import {account, auctionControls, jailChoices, news, playerDetail, playerList, titlePayment, turnPanel} from './mobile-panels.js';
import {canCompose, composer, draftFor, editDraft, tradesPanel} from './mobile-trades.js';

const sections = [['city','Ciudad'],['deeds','Títulos'],['cash','Caja'],['people','Jugadores'],['trade','Tratos']];
const noSecrets = {actions:[],properties:{},districtWorks:{},debtQuotes:{},cards:[],offers:[],targets:[],tradeable:{},ledger:[]};
const page = (tab, kind = '', id = '') => ({tab,kind,id,scroll:0});
const rollPromptKey = (game, player) => `${game.rollWindow.id}:${player.jailed}`;

export function mountMobile(host, initial) {
  let context = initial, stack = [page('city')], mode = 'balance';
  let draft, tradeNotice = '', bid = null, bidWindow, busy = false, disposed = false, confirm = false;
  const signal = new AbortController();
  host.innerHTML = `<div class="iu-mobile"><header class="iu-identity"></header><div class="iu-private-status"></div><div class="iu-content" tabindex="-1"></div><nav class="iu-nav" aria-label="Panel personal"></nav><dialog class="iu-trade-dialog" aria-label="Tratos"><button type="button" class="iu-close-trades" data-iu="close-trades" aria-label="Cerrar tratos"><span class="ui-icon" data-icon="close" aria-hidden="true"></span></button><div class="iu-trade-body"></div></dialog><dialog class="iu-roll-dialog" aria-label="Dados"><button type="button" class="iu-close-roll" data-iu="close-roll" aria-label="Cerrar dados"><span class="ui-icon" data-icon="close" aria-hidden="true"></span></button><button type="button" class="iu-roll-ready" data-iu="throw-dice" autofocus><span class="iu-roll-heading"></span><span class="iu-roll-ready-faces">${diceFaces}</span><strong>Toca para lanzar</strong></button></dialog></div>`;
  const root = host.firstElementChild, identity = root.querySelector('.iu-identity');
  const boardMotion = createBoardMotion(root);
  const camera=createMapCamera(root);
  const finance=mountFinancialPresentation({stage:host,rows:identity,compact:true,openDialog:dialog=>openGameDialog(dialog,context.state.host)});
  const playback=mountMotionOverlay(host,{onPhaseChange:()=>draw()});
  const content = root.querySelector('.iu-content'), status = root.querySelector('.iu-private-status');
  const tradeDialog=root.querySelector('.iu-trade-dialog'), tradeBody=tradeDialog.querySelector('.iu-trade-body');
  const rollDialog=root.querySelector('.iu-roll-dialog');
  const jailDialog=document.createElement('dialog');
  jailDialog.className='iu-work-dialog iu-jail-dialog';
  jailDialog.setAttribute('aria-labelledby','iu-jail-title');
  jailDialog.innerHTML=`<header><h2 id="iu-jail-title">Casa de Guardia</h2><button class="iu-jail-close" data-iu="close-jail" type="button" aria-label="Cerrar opciones de salida">${icon('close')}</button></header><div class="iu-jail-body"></div>`;
  root.append(jailDialog);
  const renderJail=makeRenderer(jailDialog.querySelector('.iu-jail-body'));
  const workDialog=document.createElement('dialog');
  workDialog.className='iu-work-dialog';workDialog.setAttribute('aria-labelledby','iu-work-title');root.append(workDialog);
  const debtDialog=document.createElement('dialog');
  debtDialog.className='iu-work-dialog iu-debt-dialog';
  debtDialog.setAttribute('aria-labelledby','iu-debt-title');
  root.append(debtDialog);
  const auction=mountAuctionPresentation(root,{
    openDialog:dialog=>openGameDialog(dialog,context.state.host),
    renderControls:auctionControls,
    onClose:()=>draw(),
  });
  let work,debtReview;
  rollDialog.querySelectorAll('.iu-die').forEach((face,index)=>face.dataset.value=index?5:3);
  const seenOffers=new Set();
  let lastTransfer, seenRoll, seenJail;
  const renderTrade=makeRenderer(tradeBody);
  const renderIdentity = makeRenderer(identity), renderStatus=makeRenderer(status), renderContent = makeRenderer(content), renderNav = makeRenderer(root.querySelector('.iu-nav'));
  const here = () => stack.at(-1);
  const moving=()=>context.state.game?.motion?.until>serverNow();
  function secret(){
    const {game,me}=context.state;
    const current={...noSecrets,...me?.privateData};
    if(!moving())return current;
    const previous=game.motion.before?.find(p=>p.id===me?.id);
    const firstSeq=game.motion.firstSeq;
    return {...current,actions:[],properties:{},districtWorks:{},targets:[],
      cards:current.cards.slice(0,previous?.cardCount??current.cards.length),
      ledger:current.ledger.filter(entry=>entry.seq<firstSeq)};
  }
  function navigate(next, replace = false) {
    here().scroll = content.scrollTop;
    if (replace) stack = [next]; else stack.push(next);
    confirm = false;
    draw();
    content.scrollTop = next.scroll;
    content.focus({preventScroll:true});
  }
  function back() {
    if(finance.dismiss())return true;
    if(auction.dismiss())return true;
    if(debtDialog.open){debtDialog.close();return true;}
    if(workDialog.open){workDialog.close();return true;}
    if(rollDialog.open){rollDialog.close();return true;}
    if(jailDialog.open){jailDialog.close();return true;}
    if(tradeDialog.open){
      if(draft){draft=null;draw();tradeBody.scrollTop=0;}
      else tradeDialog.close();
      return true;
    }
    if (confirm) { confirm = false; draw(); return true; }
    if (stack.length > 1) {
      stack.pop(); draw(); content.scrollTop = here().scroll; content.focus({preventScroll:true}); return true;
    }
    if (here().tab !== 'city') { navigate(page('city'),true); return true; }
    return false;
  }
  function showRoll(game,player){
    rollDialog.querySelector('.iu-roll-heading').textContent=player.jailed?'Intenta sacar dobles':game.rollWindow.extra?'¡Dobles! Vuelve a tirar':'¡Es tu turno!';
    seenRoll=rollPromptKey(game,player);
    openGameDialog(rollDialog, context.state.host);
  }
  function showJail(game){
    seenJail=game.rollWindow.id;
    openGameDialog(jailDialog,context.state.host);
  }
  function reviewDistrict(type,tile){
    const plan=secret().districtWorks[tile]?.[type];
    if(!plan||workDialog.open)return;
    const building=type==='build';
    work={type,tile,quote:JSON.stringify(plan)};
    workDialog.innerHTML=`<h2 id="iu-work-title">${building?'Construir':'Vender'} en ${escape(groupName(BOARD[tile]))}</h2><ul>${plan.developments.map(change=>`<li><strong>${escape(BOARD[change.tile].name)}</strong><small>${rankLabel(change.from)} → ${rankLabel(change.to)}</small></li>`).join('')}</ul><p>${building?'Coste total':'Ingreso total'} <strong>${money(Math.abs(plan.amount))}</strong></p><div class="iu-actions">${button('close-work','Cancelar')}${button('confirm-work',building?'Construir':'Vender',{primary:true})}</div>`;
    workDialog.querySelector('[data-iu="close-work"]').autofocus=true;
    openGameDialog(workDialog, context.state.host);
  }
  function reviewDebt(priority){
    const quotes=secret().debtQuotes;
    if(busy||moving()||!quotes.mortgage)return;
    const choice=priority||(!quotes.sell?'mortgage':null);
    const quote=quotes[choice];
    if(choice&&!quote)return;
    debtReview={priority:choice,revision:context.state.game.revision};
    const title=quote?'Confirmar liquidación automática':'Reunir fondos automáticamente';
    const body=quote
      ? debtSummary(context.state.game,quote,{preview:true})
      : '<p>Elige qué hacer primero. La operación empieza por los bienes de menor importe dentro de cada tipo.</p>';
    const actions=quote
      ? button('close-debt','Cancelar')+(quotes.sell?button('review-debt','Cambiar prioridad'):'')+
        button('confirm-debt','Confirmar',{primary:true,disabled:quote.cashAfter<quote.required})
      : button('review-debt','Vender construcciones primero',{value:'sell'})+
        button('review-debt','Hipotecar primero',{value:'mortgage'})+button('close-debt','Cancelar');
    debtDialog.innerHTML=`<h2 id="iu-debt-title">${title}</h2>${body}<div class="iu-actions">${actions}</div>`;
    const cancel=debtDialog.querySelector('[data-iu="close-debt"]');
    cancel.autofocus=true;
    if(debtDialog.open)cancel.focus();
    else openGameDialog(debtDialog,context.state.host);
  }
  function draw() {
    if (disposed || !context.state?.game?.players) return;
    const game = context.state.game, now=serverNow(), mine=secret();
    const display={...game,...visibleTurn(game,now),players:visiblePlayers(game,now),events:revealedEvents(game,now)};
    const state={...context.state,game:display}, p=playerById(display,state.me?.id),dice=dicePresentation(game,now).values;
    const canRoll=p&&game.rollWindow&&mine.actions.includes('roll');
    const jailTurn=canRoll&&p.jailed;
    if(rollDialog.open&&(!canRoll||seenRoll!==rollPromptKey(game,p)))rollDialog.close();
    if(jailDialog.open&&(!jailTurn||seenJail!==game.rollWindow.id))jailDialog.close();
    if(jailTurn)renderJail(jailChoices(p,mine,busy));
    const bankruptcy=game.motion?.clips.find(event=>event.liquidation&&now<event.at+event.duration);
    const payment=bankruptcy??game.motion?.transfers?.find(event=>event.payer&&event.recipient
      &&(event.payer===p?.id||event.recipient===p?.id)&&now<event.at+event.duration);
    if(payment&&lastTransfer!==payment.seq){
      lastTransfer=payment.seq;
      if(tradeDialog.open)tradeDialog.close();
    }
    const newOffer=mine.offers.find(offer=>offer.to===p?.id&&!seenOffers.has(offer.id));
    if(workDialog.open&&JSON.stringify(mine.districtWorks[work.tile]?.[work.type])!==work.quote)workDialog.close();
    if(debtDialog.open&&(moving()||debtReview.revision!==game.revision))debtDialog.close();
    if(newOffer&&!moving()&&!workDialog.open&&!debtDialog.open){
      seenOffers.add(newOffer.id);
      if(!tradeDialog.open)openGameDialog(tradeDialog, context.state.host);
    }
    if (draft && (draft.window !== game.tradeWindow || !canCompose(mine,draft.to,draft.replace))) {
      draft = null;
      tradeNotice = 'La oferta ya no está disponible. El borrador ha caducado.';tradeBody.scrollTop=0;
    }
    const nextBidWindow=game.auction&&`${game.auction.tile}:${game.auction.turnId}:${game.auction.bid}`;
    if(nextBidWindow!==bidWindow){bid=null;bidWindow=nextBidWindow;}
    if (confirm === 'bankrupt' && !mine.actions.includes('bankrupt')) confirm = false;
    if (confirm === 'group' && (!mine.properties.sell?.includes(here().id) || game.deeds[here().id]?.level !== 5 || game.bank.houses >= 4)) confirm = false;
    const selected = here(), incoming = mine.offers.filter(o => o.to === p?.id).length;
    const active = playerById(display,display.turnId);
    renderIdentity(p ? `<div class="iu-id-line" style="--owner:${tokenColor(p)}">${tokenPhoto(p,48)}<div><small>${escape(tokenName(p))}</small><strong>${escape(p.name)}</strong></div></div><button type="button" class="iu-purse" data-iu="balance" aria-label="Dinero disponible, ${money(p.cash)}. Abrir mi caja"><small>Disponible</small><b data-balance-id="${escape(p.id)}">${money(p.cash)}</b></button>` : `<strong>Vista de la mesa</strong>`);
    finance.update(game);
    const notification = incoming ? `Tienes ${incoming === 1 ? 'una oferta pendiente' : incoming + ' ofertas pendientes'}.` : '';
    const turnNotice = mine.actions.includes('buy') ? 'Hay un título disponible para comprar.' : game.debt?.debtor === p?.id && p ? 'Hay un pago pendiente.' : active?.id === p?.id ? 'Es tu turno.' : '';
    const outsideCity=selected.tab!=='city'||selected.kind;
    const auctionNotice=outsideCity&&game.auction&&!moving();
    const alert=notification?[notification,'trade']:outsideCity&&turnNotice?[turnNotice,'city']:null;
    const paymentStatus=selected.tab==='deeds'||(selected.kind==='tile'&&game.deeds[selected.id]?.owner===p?.id)
      ? titlePayment(display,p,mine,busy) : '';
    const notice=auctionNotice?`<button type="button" data-iu="show-auction" aria-haspopup="dialog">${mine.actions.includes('bid')?'Te toca pujar':'Ver subasta'}</button>`:alert&&(notification||!paymentStatus)
      ? `<button type="button" data-iu="tab" data-value="${alert[1]}" aria-live="polite">${escape(alert[0])}${icon('arrow')}</button>` : '';
    renderStatus(notice+paymentStatus);
    let body;
    if (selected.kind === 'tile') body = tileDetail(game,mine,BOARD[selected.id]);
    else if (selected.kind === 'index') body = streetIndex(game);
    else if (selected.kind === 'player') body = playerDetail(state,playerById(game,selected.id));
    else if (selected.tab === 'city') body = (moving()?`<section class="iu-turn" role="status"><h2>Resolviendo la jugada…</h2>${dice?`<p>${dice.join(' + ')} = ${dice[0]+dice[1]}</p>`:''}</section>`:turnPanel(state,p,mine,busy)) + mapView(game,p,camera.zoom) + news(display);
    else if (selected.tab === 'people') body = playerList(state,p);
    else if (!p) body = blank('people','Estás siguiendo la partida.');
    else if (selected.tab === 'deeds') body = heading('Mis títulos',`${tilesOf(game,p.id).length} propiedades · Banca: ${game.bank.houses} casas y ${game.bank.hotels} hoteles`) + titleBook(game,p);
    else if (selected.tab === 'cash') body = account(game,p,mine,mode);
    else body = '';
    const backButton = selected.kind ? `<button type="button" class="iu-back" data-iu="back">${icon('back')}Volver</button>` : '';
    const creditor=game.debt?.debtor===p?.id?playerById(game,game.debt?.creditor):null;
    const confirmation = confirm === 'bankrupt' ? `<section class="iu-confirm" role="alert"><strong>¿Declararte en bancarrota?</strong><p>${creditor?`${escape(creditor.name)} recibirá todos tus títulos, incluso los hipotecados, tu efectivo y tus salvoconductos. La banca comprará tus casas y hoteles por la mitad de lo que costaron y le entregará el importe.`:'Tus títulos pasarán a la banca para subastarse.'} Dejarás de participar en los turnos.</p><div class="iu-actions">${button('do-bankrupt','Confirmar bancarrota',{primary:true})}${button('back','Seguir jugando')}</div></section>` :
      confirm === 'group' ? `<section class="iu-confirm" role="alert"><strong>¿Liquidar las construcciones del barrio?</strong><p>La banca tiene menos de cuatro casas. La venta del hotel retirará todos los edificios del grupo por la mitad de su coste.</p><div class="iu-actions">${button('do-sell-group','Vender todo el grupo',{value:here().id,primary:true})}${button('back','Conservar edificios')}</div></section>` : '';
    renderContent(`<div class="iu-page" data-key="${selected.tab}-${selected.kind}-${escape(selected.id)}">${backButton}${confirmation}${body}</div>`);
    boardMotion.update(game);
    camera.update(game,p?.id);
    renderNav(sections.map(([tab,label]) => `<button type="button" data-iu="tab" data-value="${tab}" ${tab==='trade'?`aria-haspopup="dialog" aria-expanded="${tradeDialog.open}"`:`aria-current="${tab === selected.tab ? 'page' : 'false'}"`}>${icon(tab)}<span>${label}</span>${tab === 'trade' && incoming ? `<i aria-label="${incoming} ofertas recibidas">${incoming}</i>` : ''}</button>`).join(''));
    if(tradeDialog.open&&p){
      const body=draft?`${button('trade-list','Volver a tratos',{symbol:'back'})}${composer(game,p,mine,draft,busy)}`:tradesPanel(game,p,mine);
      renderTrade((tradeNotice?`<p role="status" class="iu-note">${escape(tradeNotice)}</p>`:'')+body);
    }
    auction.update(display,{
      auction:moving()?null:game.auction,canOpen:!moving()&&!tradeDialog.open&&!workDialog.open&&!debtDialog.open&&!rollDialog.open&&!jailDialog.open,
      own:p,actions:mine.actions,bid,busy,
    });
    if(canRoll&&!busy&&!tradeDialog.open&&!workDialog.open&&!debtDialog.open&&!auction.open&&!rollDialog.open&&!jailDialog.open){
      if(jailTurn&&seenJail!==game.rollWindow.id)showJail(game);
      else if(!jailTurn&&seenRoll!==rollPromptKey(game,p))showRoll(game,p);
    }
  }
  async function send(type, payload = {}, revision = context.state.game.revision) {
    if (busy || disposed || moving()) return false;
    busy = true; root.setAttribute('aria-busy','true'); draw();
    try { return await context.action(type,{...payload,revision}); }
    finally { busy = false; root.removeAttribute('aria-busy'); draw(); }
  }
  function openComposer(to, original) {
    if(!canCompose(secret(),to,original?.id))return;
    tradeNotice = ''; draft = {...draftFor(to,original),window:context.state.game.tradeWindow};
    showTrades();tradeBody.scrollTop=0;
    tradeBody.querySelector('[data-iu="trade-list"]')?.focus();
  }
  function showTrades(){
    if(!tradeDialog.open)openGameDialog(tradeDialog, context.state.host);
    draw();
  }
  tradeDialog.addEventListener('close',()=>{draft=null;tradeNotice='';draw();},{signal:signal.signal});
  workDialog.addEventListener('close',()=>draw(),{signal:signal.signal});
  debtDialog.addEventListener('close',()=>draw(),{signal:signal.signal});
  rollDialog.addEventListener('close',()=>draw(),{signal:signal.signal});
  jailDialog.addEventListener('close',()=>draw(),{signal:signal.signal});
  root.addEventListener('click', async event => {
    if(event.target===tradeDialog||event.target===rollDialog||event.target===jailDialog||event.target===workDialog||event.target===debtDialog){event.target.close();return;}
    const node = event.target.closest('button[data-iu]');
    if (!node || node.disabled) return;
    const {iu:type,value} = node.dataset;
    switch (type) {
      case 'back': back(); return;
      case 'tab': if(value==='trade')showTrades();else{jailDialog.close();navigate(page(value),true);}return;
      case 'roll': case 'try-doubles': {
        const {game,me}=context.state;
        if(busy||rollDialog.open||!secret().actions.includes('roll'))return;
        const player=playerById(game,me.id);
        if(type==='try-doubles'){
          if(!jailDialog.open||!player.jailed)return;
          jailDialog.close();showRoll(game,player);
        }else if(player.jailed)showJail(game);
        else showRoll(game,player);
        return;
      }
      case 'close-roll': rollDialog.close();return;
      case 'close-jail': jailDialog.close();return;
      case 'throw-dice': if(rollDialog.open&&secret().actions.includes('roll')){rollDialog.close();await send('roll');}return;
      case 'show-auction': auction.show();return;
      case 'close-trades': tradeDialog.close(); return;
      case 'trade-list': draft=null;draw();tradeBody.scrollTop=0;return;
      case 'balance': case 'cards': jailDialog.close(); mode = type === 'cards' ? 'cards' : 'balance'; navigate(page('cash'),true); return;
      case 'wallet': mode = value; draw(); return;
      case 'tile': navigate(page(here().tab,'tile',Number(value))); return;
      case 'index': navigate(page('city','index')); return;
      case 'player': navigate(page('people','player',value)); return;
      case 'compose': openComposer(value); return;
      case 'counter': {
        const offer = secret().offers.find(o => o.id === value);
        if (offer) openComposer(offer.from,offer);
        return;
      }
      case 'bankrupt': case 'sell-group': confirm = type === 'bankrupt' ? 'bankrupt' : 'group'; draw(); content.scrollTop = 0; content.querySelector('.iu-confirm [data-iu="back"]')?.focus({preventScroll:true}); return;
      case 'do-sell-group': confirm = false; await send('sell',{tile:Number(value)}); return;
      case 'do-bankrupt': confirm = false; await send('bankrupt'); return;
      case 'review-district': reviewDistrict(value,here().id);return;
      case 'review-debt': reviewDebt(value);return;
      case 'close-debt': debtDialog.close();return;
      case 'confirm-debt':
        if(debtDialog.open&&debtReview.priority){
          const {priority,revision}=debtReview;
          debtDialog.close();
          await send('auto-liquidate',{priority},revision);
        }
        return;
      case 'close-work': workDialog.close();return;
      case 'confirm-work':
        if(workDialog.open){
          const {type,tile,quote}=work;
          workDialog.close();
          if(JSON.stringify(secret().districtWorks[tile]?.[type])===quote)await send(`${type}-district`,{tile});
        }
        return;
      case 'build': case 'sell': case 'mortgage': case 'redeem': await send(type,{tile:Number(value)}); return;
      case 'accept': case 'reject': case 'cancel-offer': await send(type,{offerId:value}); return;
      case 'use-card': await send(type,{cardId:value}); return;
      case 'buy': case 'decline': case 'end-turn': case 'pay-jail': case 'pay-debt': case 'pass': await send(type); return;
    }
  },{signal:signal.signal});
  root.addEventListener('input',event => {
    if (event.target.matches('[data-bid]')) bid = event.target.value;
    if (event.target.dataset.side) { editDraft(draft,event.target); draw(); }
  },{signal:signal.signal});
  root.addEventListener('submit',async event => {
    event.preventDefault();
    if (!event.target.reportValidity()) return;
    if (event.target.dataset.iuForm === 'bid') {
      await send('bid',{amount:Number(event.target.querySelector('[data-bid]').value)}); return;
    }
    if (event.target.dataset.iuForm === 'offer' && draft) {
      const side = pack => ({...pack,cash:Number(pack.cash)});
      const sent = await send('offer',{to:draft.to,give:side(draft.give),want:side(draft.want),...(draft.replace ? {replace:draft.replace} : {})});
      if (sent && !disposed && tradeDialog.open) {draft=null;tradeNotice='';draw();tradeBody.scrollTop=0;}
    }
  },{signal:signal.signal});
  playback.update(context.state.game);
  draw();
  return {
    update(next) { context = next; playback.update(next.state.game); draw(); },
    back,
    dispose() { disposed = true; draft = null; signal.abort(); boardMotion.dispose(); camera.dispose(); playback.dispose(); finance.dispose(); auction.dispose(); host.replaceChildren(); },
  };
}

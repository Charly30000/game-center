import {BOARD,JAIL_FEE} from './board-data.js';
import {blank, button, escape, heading, icon, money, playerById, row, signed, tilesOf, tokenColor, tokenName, tokenPhoto} from './mobile-format.js';
import {titleBook} from './mobile-city.js';
import {activityText} from './action-notices.js';
import {auctionBidderCard,auctionLeaderCard} from './auction-presentation.js';

export function playerStatus(p, state) {
  if (p.bankrupt) return 'En bancarrota';
  if (p.jailed) return 'En la Casa de Guardia';
  if (p.bot) return 'Automático';
  if (state.players.find(member => member.id === p.id)?.online === false) return 'Sin conexión';
  return state.game.turnId === p.id ? 'En turno' : 'En juego';
}
export function playerList(state, own) {
  return heading('Jugadores', 'Por orden de turno') + `<div class="iu-list">${state.game.players.map(p => `<button type="button" class="iu-row iu-player-row" data-iu="player" data-value="${escape(p.id)}">${tokenPhoto(p)}<span><b>${escape(p.name)}${p.id === own?.id ? ' · Tú' : ''}</b><small>${escape(tokenName(p))} · ${escape(playerStatus(p,state))}</small></span><strong>${money(p.cash)}</strong>${icon('arrow')}</button>`).join('')}</div>`;
}
export function playerDetail(state, p) {
  const game = state.game;
  return `<section class="iu-player-sheet"><div class="iu-id-line" style="--owner:${tokenColor(p)}">${tokenPhoto(p,60)}<div><small>${escape(tokenName(p))} · Ficha ${p.token+1}</small><h2>${escape(p.name)}</h2><p>${escape(playerStatus(p,state))}</p></div></div>
    <dl class="iu-stats">${row('Dinero disponible',money(p.cash))}${row('Patrimonio estimado',money(p.worth))}${row('Casilla',BOARD[p.position].name)}${row('Salvoconductos',String(p.cardCount))}</dl>
    </section>
    <h3 class="iu-subheading">Propiedades</h3>${titleBook(game,p)}`;
}
export function account(game, own, secret, mode) {
  const controls = `<div class="iu-segment" aria-label="Contenido de la caja"><button data-iu="wallet" data-value="balance" aria-pressed="${mode==='balance'}">${icon('cash')}Balance</button><button data-iu="wallet" data-value="cards" aria-pressed="${mode==='cards'}">${icon('cards')}Cartas · ${secret.cards.length}</button></div>`;
  const leave=own.bankrupt?'':`<div class="iu-account-bankruptcy">${button('bankrupt','Declarar bancarrota',{disabled:!secret.actions.includes('bankrupt')})}</div>`;
  if (mode === 'cards') return heading('Mi caja') + controls + (secret.cards.length ? secret.cards.map(card => `<article class="iu-pass">${icon('cards')}<small>Permiso de salida</small><h3>${escape(card.name)}</h3><p>Te libera de la Casa de Guardia antes de lanzar los dados. Puedes incluirlo en un intercambio.</p>
    ${secret.actions.includes('use-card') ? button('use-card','Utilizar salvoconducto',{value:card.id,primary:true}) : ''}</article>`).join('') : blank('cards','Sin cartas guardadas','Los salvoconductos se conservan hasta que los usas o los intercambias.'))+leave;
  const owned = tilesOf(game,own.id), gross = owned.reduce((v,t) => v + t.price,0);
  const buildings = owned.reduce((v,t) => v + t.buildCost * game.deeds[t.id].level,0);
  const liens = owned.reduce((v,t) => v + (game.deeds[t.id].mortgaged ? t.mortgage : 0),0);
  return heading('Mi caja') + controls + `<section class="iu-balance"><div class="iu-section-title"><div>${icon('cash')}<h3>Dinero disponible</h3></div></div><strong class="iu-big-number">${money(own.cash)}</strong><dl class="iu-lines">${row('Valor de los títulos',money(gross))}${row('Valor de construcciones',money(buildings))}${row('Títulos hipotecados',money(liens))}${row('Patrimonio estimado',money(own.worth))}${game.debt?.debtor === own.id ? row('Deuda pendiente',money(game.debt.amount)) : ''}</dl></section>
    ${leave}<section class="iu-group"><h3>Últimos movimientos</h3>${secret.ledger.length ? `<ul class="iu-ledger">${[...secret.ledger].reverse().map(entry => `<li><span>${escape(entry.text)}</span><strong class="${entry.amount > 0 ? 'iu-income' : 'iu-expense'}">${signed(entry.amount)}</strong></li>`).join('')}</ul>` : '<p class="iu-note">Todavía no hay cobros ni pagos.</p>'}</section>`;
}

export function auctionControls(auction,{own,actions,bid,busy}) {
  if(!actions.includes('bid'))return '';
  const min = auction.bid + 1;
  const bidValue = bid === null ? min : bid;
  return `<form class="iu-bid" data-iu-form="bid"><label>Tu puja <small>Mínimo ${money(min)}</small><input type="number" data-key="bid-${auction.tile}" data-bid value="${escape(bidValue)}" inputmode="numeric" min="${min}" max="${own.cash}" step="1" required></label><button type="submit" class="iu-btn iu-primary" ${busy ? 'disabled' : ''}>${icon('trade')}Pujar</button></form>
    ${actions.includes('pass')?`<div class="iu-actions">${button('pass','Retirarme',{disabled:busy})}</div>`:''}`;
}

const automaticFunds=(actions,busy)=>actions.includes('auto-liquidate')
  ? button('review-debt','Reunir fondos automáticamente',{disabled:busy,symbol:'cash'})
  : '';

export function titlePayment(game,own,secret,busy) {
  if (!own||own.bankrupt) return '';
  const debt=game.debt?.debtor===own.id ? game.debt : null;
  const isTurn=game.turnId===own.id;
  const voluntary=isTurn&&own.jailed&&['roll','end'].includes(game.phase);
  const purchase=isTurn&&game.phase==='purchase'?BOARD[own.position]:null;
  if (!debt&&!voluntary&&(!purchase||own.cash>=purchase.price)) return '';
  const amount=debt?.amount??purchase?.price??JAIL_FEE, shortage=Math.max(0,amount-own.cash);
  const action=debt?'pay-debt':voluntary?'pay-jail':null;
  const creditor=playerById(game,debt?.creditor);
  const reason=purchase?`Compra de ${purchase.name}`:voluntary||debt?.source==='jail'?'Fianza de la guardia':`Deuda con ${creditor?.name??'la banca'}`;
  const detail=shortage?`Te faltan ${money(shortage)}`:`Disponible ${money(own.cash)}`;
  return `<section class="iu-title-payment" aria-label="${escape(reason)}"><div aria-live="polite"><strong>${escape(reason)} · ${money(amount)}</strong><small>${detail}</small></div>${secret.actions.includes(action)?button(action,'Pagar',{disabled:busy,primary:true}):automaticFunds(secret.actions,busy)}</section>`;
}

export function jailChoices(own,secret,busy) {
  const canPay=secret.actions.includes('pay-jail');
  const shortage=Math.max(0,JAIL_FEE-own.cash);
  return `<p>Intento ${own.attempts+1} de 3. Paga la fianza o lanza los dados para intentar sacar dobles.</p>
    ${shortage?`<p class="iu-note">Te faltan ${money(shortage)} para pagar la fianza.</p>`:''}
    <div class="iu-actions">
      ${button('pay-jail',`Pagar fianza · ${money(JAIL_FEE)}`,{disabled:busy||!canPay,symbol:'cash'})}
      ${button('try-doubles','Intentar sacar dobles',{disabled:busy,primary:true,symbol:'dice'})}
      ${shortage?button('tab','Gestionar títulos',{value:'deeds',disabled:busy}):''}
      ${secret.actions.includes('use-card')?button('cards','Usar salvoconducto',{disabled:busy,symbol:'cards'}):''}
    </div>`;
}

export function turnPanel(state, own, secret, busy) {
  const game = state.game, active = playerById(game,game.turnId);
  const actions = secret.actions, isTurn = own && own.id === game.turnId;
  if (game.auction) {
    const tile=BOARD[game.auction.tile];
    return `<section class="iu-turn iu-auction"><div class="iu-turn-kicker"><span class="iu-light"></span>Subasta abierta</div><h2>${escape(tile.name)}</h2><div class="iu-auction-people">${auctionLeaderCard(game,game.auction)}${auctionBidderCard(game,game.auction,own?.id)}</div><div class="iu-actions">${button('show-auction','Ver subasta',{primary:true})}${button('tile','Ver título',{value:tile.id})}</div></section>`;
  }
  const make = (key,label,opts={}) => actions.includes(key) ? button(key,label,{disabled:busy,...opts}) : '';
  let title = isTurn ? BOARD[own.position].name : `Turno de ${active?.name ?? 'la mesa'}`;
  let copy = '', controls = '', image = '';
  if (game.phase === 'purchase' && active) {
    const tile = BOARD[active.position];
    image = `<img class="iu-purchase-image" src="./assets/city/tiles/${tile.id}.webp" alt="">`;
    title = tile.name;
    copy = isTurn ? `Precio ${money(tile.price)} · Alquiler base ${tile.type === 'utility' ? tile.rents[0] + ' × dados' : money(tile.rents[0])}` : `${active.name} decide si compra por ${money(tile.price)}.`;
    if(isTurn&&!actions.includes('buy'))copy+=` · Te faltan ${money(tile.price-own.cash)}`;
    controls = make('buy',`Comprar · ${money(tile.price)}`,{primary:true}) + make('decline','No comprar') + button('tile','Ver título',{value:tile.id});
    if (isTurn && !actions.includes('buy') && (secret.properties.mortgage?.length || secret.properties.sell?.length)) {
      controls += button('tab','Reunir fondos',{value:'deeds'}) + automaticFunds(actions,busy);
    }
  } else if (game.debt) {
    const d = game.debt, debtor = playerById(game,d.debtor), creditor = playerById(game,d.creditor);
    title = `${debtor?.id === own?.id ? 'Debes' : (debtor?.name ?? 'Un jugador') + ' debe'} ${money(d.amount)}`;
    copy = `${d.label ?? 'Pago pendiente'} · A favor de ${creditor?.name ?? 'la banca'}.`;
    if (debtor?.id === own?.id){
      if(d.source==='jail')copy='Tercer intento sin dobles. Paga la fianza o usa un salvoconducto para avanzar con tu tirada.';
      controls=make('pay-debt',`Pagar ${money(d.amount)}`,{primary:true,symbol:'cash'})+
        (actions.includes('use-card')?button('cards','Usar salvoconducto',{symbol:'cards'}):'')+
        button('tab','Gestionar títulos',{value:'deeds',primary:!actions.includes('pay-debt')})+
        automaticFunds(actions,busy)+
        make('bankrupt','Declarar bancarrota');
    }
  } else if (own?.bankrupt) {
    title = 'Sigues en la mesa'; copy = 'Estás en bancarrota. Puedes seguir la ciudad y los turnos.';
  } else if (isTurn) {
    if (own.jailed) {
      title = 'Casa de Guardia';
      if(game.phase==='roll'){
        copy=`Intento ${own.attempts + 1} de 3. Puedes intentar sacar dobles o pagar la fianza de ${money(JAIL_FEE)}.`;
        if(own.cash<JAIL_FEE)copy+=secret.properties.mortgage?.length||secret.properties.sell?.length
          ? ` Te faltan ${money(JAIL_FEE-own.cash)}. Puedes reunirlos en Títulos.`
          : ` Te faltan ${money(JAIL_FEE-own.cash)} y ahora mismo no tienes títulos que hipotecar ni edificios que vender.`;
      }else copy=`Podrás pagar ${money(JAIL_FEE)} o intentar sacar dobles al comenzar tu próximo turno.`;
    } else if (game.phase === 'end') {
      title = 'Cierra tu turno'; copy = 'Puedes revisar tus títulos y negociar antes de continuar.';
    }
    const additional=game.rollWindow?.extra;
    controls = make('roll',own.jailed?'Opciones de salida':additional?'Volver a tirar':'Lanzar dados',{primary:true,symbol:'dice'}) +
      make('end-turn','Finalizar turno',{primary:true,symbol:'arrow'}) +
      (own.jailed&&game.phase==='end'&&own.cash<JAIL_FEE?button('tab','Gestionar títulos',{value:'deeds'}):'');
  } else {
    copy = game.events.at(-1)?.text ?? 'Puedes consultar la ciudad y tus títulos.';
  }
  return `<section class="iu-turn">${image}<div class="iu-turn-kicker"><span class="iu-light"></span>${isTurn ? 'Tu turno' : 'En la mesa'}${game.dice?.length ? `<i></i>${icon('dice')} ${game.dice.join(' + ')}` : ''}</div><h2>${escape(title)}</h2>${copy ? `<p>${escape(copy)}</p>` : ''}${controls ? `<div class="iu-actions">${controls}</div>` : ''}</section>`;
}

export function news(game) {
  if (!game.events.length) return '';
  return `<section class="iu-group"><h3>Crónica de la ciudad</h3><ol class="iu-news">${[...game.events].reverse().map(event => `<li><span class="iu-dot"></span>${escape(activityText(event,game))}</li>`).join('')}</ol></section>`;
}

import {BOARD} from './board-data.js';
import {blank, button, escape, heading, icon, money, playerById, row, signed, tokenPhoto} from './mobile-format.js';
import {titleCard} from './title-cards.js';

const passNames = {'chance-pass':'Salvoconducto de la redacción','chest-pass':'Salvoconducto del vecindario'};
const emptySide = () => ({cash:0, tiles:[], cards:[]});
const copySide = side => ({cash:side.cash, tiles:[...side.tiles], cards:[...side.cards]});
export function draftFor(to, original) {
  return {to, give:original ? copySide(original.want) : emptySide(), want:original ? copySide(original.give) : emptySide(), replace:original?.id};
}
function assets(game, side) {
  const content = [];
  if(Number(side.cash))content.push(`<span class="iu-trade-credit">${escape(money(side.cash))}</span>`);
  for(const id of side.tiles)content.push(titleCard(game,BOARD[id],{compact:true}));
  for(const card of side.cards)content.push(`<span class="iu-trade-credit">${escape(passNames[card]??'Salvoconducto')}</span>`);
  return content.length?`<div class="iu-trade-assets">${content.join('')}</div>`:'<p>Sin bienes</p>';
}
function acquisitionFees(game, side) {
  return side.tiles.reduce((sum, id) => sum + (game.deeds[id]?.mortgaged ? BOARD[id].interest : 0), 0);
}
function balancePreview(game, give, want) {
  const fees = acquisitionFees(game, want);
  return `<dl class="iu-lines iu-trade-total">${fees ? row('Intereses al adquirir',money(fees)) : ''}${row('Cambio en tu saldo',signed(Number(want.cash) - Number(give.cash) - fees))}</dl>`;
}
function bundleChooser(game, player, draft, side, options) {
  const chosen = draft[side];
  const props = options?.tiles ?? [], cards = options?.cards ?? [];
  const choice = (kind, id, name) => {
    const body=kind==='tiles'?titleCard(game,BOARD[id],{compact:true}):`<span>${escape(name)}</span>`;
    return `<label class="${kind==='tiles'?'iu-trade-title-choice':'iu-choice'}"><input type="checkbox" aria-label="${escape(name)}" data-side="${side}" data-field="${kind}" value="${escape(id)}"${chosen[kind].includes(id) ? ' checked' : ''}>${body}</label>`;
  };
  return `<fieldset class="iu-bundle"><legend>${side === 'give' ? 'Tú entregas' : 'Tú recibes'}</legend>
    <label class="iu-amount"><span>Créditos <small>Disponible · ${money(player.cash)}</small></span>
    <input data-key="${side}-cash" type="number" inputmode="numeric" step="1" min="0" max="${player.cash}" data-field="cash" data-side="${side}" value="${escape(chosen.cash)}" aria-label="Créditos que ${side === 'give' ? 'entregas' : 'recibes'}"></label>
    ${props.map(id => choice('tiles',id,BOARD[id].name + (game.deeds[id].mortgaged ? ' · hipotecada' : ''),BOARD[id].color)).join('')}
    ${cards.map(id => choice('cards',id,passNames[id] ?? 'Salvoconducto')).join('')}
  </fieldset>`;
}

export function editDraft(draft, input) {
  const {side, field} = input.dataset;
  if (!draft?.[side] || !['cash','tiles','cards'].includes(field)) return;
  if (field === 'cash') { draft[side].cash = input.value; return; }
  const id = field === 'tiles' ? Number(input.value) : input.value;
  draft[side][field] = draft[side][field].filter(value => value !== id);
  if (input.checked) draft[side][field].push(id);
}
function validDraft(draft, own, other, secret) {
  if (!canCompose(secret,draft.to,draft.replace)) return false;
  if (secret.offers.some(o => o.from === own.id && o.to === other.id)) return false;
  const filled = side => Number(side.cash) > 0 || side.tiles.length || side.cards.length;
  if (!filled(draft.give) && !filled(draft.want)) return false;
  return [[own, draft.give], [other,draft.want]].every(([player, side]) => {
    const available = secret.tradeable?.[player.id];
    return Number.isSafeInteger(Number(side.cash)) && Number(side.cash) >= 0 && Number(side.cash) <= player.cash &&
      side.tiles.every(id => available?.tiles.includes(id)) && side.cards.every(id => available?.cards.includes(id));
  });
}
export function canCompose(secret,to,replace){
  if(replace)return secret.actions.includes('counter-offer')&&secret.offers.some(offer=>offer.id===replace&&offer.from===to);
  return secret.actions.includes('offer')&&secret.targets.includes(to);
}
export function composer(game, own, secret, draft, busy) {
  const other = playerById(game,draft.to);
  if (!other) return blank('trade','El destinatario ha salido.');
  return heading(draft.replace ? 'Contraoferta' : 'Preparar oferta', `Trato con ${other.name}`) +
    `<form class="iu-form" data-iu-form="offer">
    ${bundleChooser(game,own,draft,'give',secret.tradeable?.[own.id])}
    ${bundleChooser(game,other,draft,'want',secret.tradeable?.[other.id])}
    ${balancePreview(game,draft.give,draft.want)}<p class="iu-note">Las condiciones se muestran en la televisión al enviar.</p>
    <button type="submit" class="iu-btn iu-primary" ${busy || !validDraft(draft,own,other,secret) ? 'disabled' : ''}>${icon('trade')}${draft.replace ? 'Enviar contraoferta' : 'Enviar oferta'}</button>
    </form>`;
}
function offerCard(game, own, secret, offer) {
  const received = offer.to === own.id, other = playerById(game, received ? offer.from : offer.to);
  const give = received ? offer.want : offer.give, want = received ? offer.give : offer.want;
  const permitted = secret.actions;
  const available = received ? [['accept','Aceptar'],['reject','Rechazar']] : [['cancel-offer','Retirar oferta']];
  return `<article class="iu-offer" data-key="${escape(offer.id)}"><div class="iu-section-title"><div>${icon('trade')}<h3>${escape(other?.name)}</h3></div><span>${received ? 'Recibida' : 'Enviada'}</span></div>
    <div class="iu-exchange"><div><strong>Recibes</strong>${assets(game,want)}</div><div><strong>Entregas</strong>${assets(game,give)}</div></div>
    ${balancePreview(game,give,want)}<div class="iu-actions">${available.filter(([type]) => permitted.includes(type)).map(([type,label]) => button(type,label,{value:offer.id,primary:type === 'accept'})).join('')}
    ${received && canCompose(secret,other?.id,offer.id) ? button('counter','Contraofertar',{value:offer.id}) : ''}</div>
    </article>`;
}
export function tradesPanel(game, own, secret) {
  const pending = new Set(secret.offers.map(o => o.from === own.id ? o.to : o.from));
  const targets = secret.targets.filter(id => !pending.has(id)).map(id => playerById(game,id)).filter(Boolean);
  const who = playerById(game,game.turnId);
  const canChoose=targets.length&&secret.actions.includes('offer');
  const when=game.phase!=='end'?'Puedes proponer un trato después de resolver tu tirada.':
    who?.id===own.id?'Elige con quién quieres hacer el trato.':
    `Es el turno de ${who?.name??'otro jugador'}. Aquí puedes responder a sus ofertas.`;
  return heading(canChoose?'¿Con quién quieres tratar?':'Tratos',when) +
    (canChoose ? `<div class="iu-list">${targets.map(p => `<button type="button" class="iu-row" data-iu="compose" data-value="${escape(p.id)}">${tokenPhoto(p,36)}<span><b>${escape(p.name)}</b></span>${icon('arrow')}</button>`).join('')}</div>` : '') +
    (secret.offers.length ? secret.offers.map(offer => offerCard(game,own,secret,offer)).join('') : !canChoose?blank('trade','Sin ofertas pendientes'):'');
}

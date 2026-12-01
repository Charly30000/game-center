import {BOARD, DISTRICTS} from './board-data.js';
import {boardMap} from './board-map.js';
import {blank, button, escape, groupName, heading, icon, money, playerById, rankLabel, rentText, row, tileLink, tilesOf, tokenColor, tokenName} from './mobile-format.js';
import {mortgageIcon,titleCard,titleRentTable} from './title-cards.js';

const tileNotes = {
  start:'Cobras el sueldo al cruzar esta puerta en el sentido de la marcha.',
  jail:'Aquí se encuentran quienes visitan la guardia y quienes deben cumplir una estancia.',
  'go-jail':'La guardia te lleva directamente a la cárcel.',
  rest:'Descansa hasta tu siguiente turno.',
  chance:'Al llegar se revela una noticia. El servidor resuelve su efecto.',
  chest:'Al llegar se revela una carta de la Caja del Barrio.',
};
const typeNames = {start:'Salida',jail:'Visita y cárcel','go-jail':'Traslado',rest:'Descanso',chance:'Noticias',chest:'Caja del Barrio',tax:'Impuesto'};
export function mapView(game, own, zoom) {
  return `<section class="iu-map-card">
    <div class="iu-section-title"><div>${icon('city')}<h2>Plano</h2></div><div class="iu-map-tools"><div class="iu-zoom"><button type="button" aria-label="Alejar plano" data-map-camera="out">${icon('minus')}</button><output aria-label="Escala">${zoom}×</output><button type="button" aria-label="Ampliar plano" data-map-camera="in">${icon('plus')}</button></div><button class="iu-icon-button" data-iu="index" aria-label="Buscar casilla en el callejero" title="Callejero">${icon('list')}</button></div></div>
    <div class="iu-map-scroll" tabindex="0" aria-label="Plano. Usa dos dedos o la rueda para ampliar y arrastra para desplazarte">${boardMap(game,{zoom,interactive:true})}</div>
    <div class="iu-map-bar"><button type="button" data-map-camera="locate" class="iu-locate" title="Centrar tu ficha">${icon('pin')}<span>${escape(own ? BOARD[own.position].name : 'Vista general')}</span></button>
    <button type="button" class="iu-map-reset" data-map-camera="center" aria-label="Centrar plano" title="Ver plano completo">${icon('focus')}<span>Centrar</span></button>
    <label class="iu-map-follow"><input type="checkbox" data-map-follow checked><span>Seguir ficha</span></label></div>
  </section>`;
}

export function streetIndex(game) {
  return heading('Callejero', '40 casillas en orden de recorrido') + `<div class="iu-list">${BOARD.map(tile => {
    const owner = playerById(game, game.deeds[tile.id]?.owner);
    const detail = tile.price ? groupName(tile) : typeNames[tile.type];
    return tileLink(tile, `${tile.id + 1} · ${detail}`, owner?.name ?? (tile.price ? money(tile.price) : ''));
  }).join('')}</div>`;
}

const management = {
  build:['Construir','house'], sell:['Vender construcción','house'],
  mortgage:['Hipotecar','cash'], redeem:['Levantar hipoteca','deeds'],
};
export function tileDetail(game, secret, tile) {
  const deed = game.deeds[tile.id];
  const owner = playerById(game, deed?.owner);
  const visitors = game.players.filter(p => !p.bankrupt && p.position === tile.id);
  const type = tile.price ? groupName(tile) : typeNames[tile.type];
  const actions = Object.entries(management).filter(([key]) => secret.properties?.[key]?.includes(tile.id));
  const district=Object.entries(secret.districtWorks?.[tile.id]??{});
  return `<article class="iu-title-card${deed?.mortgaged?' iu-title-mortgaged':''}" style="--swatch:${tile.color}">
    <div class="iu-tile-art"><img src="./assets/city/tiles/${tile.id}.webp" alt="${escape(tile.name)}"><span>${escape(type)}</span></div>
    <div class="iu-title-content"><h2>${escape(tile.name)}</h2>
    ${tile.price ? `<p class="iu-tile-owner">${owner ? `Título de ${escape(owner.name)}` : 'Título disponible'}</p>
      ${deed?.mortgaged? `<div class="iu-mortgage-notice">${mortgageIcon()}<div><strong>Propiedad hipotecada</strong><p>Alquiler suspendido hasta levantar la hipoteca.</p></div></div>` : ''}
      <dl class="iu-stats">${row('Precio',money(tile.price))}${row('Hipoteca',money(tile.mortgage))}
      ${owner ? row('Alquiler actual',deed.mortgaged ? money(0) : rentText(tile,deed.rent ?? tile.rents[0])) : ''}
      ${tile.buildCost ? row('Construcción',money(tile.buildCost)) + row('Edificación',rankLabel(deed?.level)) : ''}
      ${deed?.mortgaged ? row('Estado','Hipotecada') + row('Levantar hipoteca',money(deed.redeemCost)) : ''}</dl>
      ${actions.length||district.length ? `<div class="iu-actions">${actions.filter(([key])=>!(key==='sell'&&deed.level===5&&game.bank.houses<4&&secret.districtWorks?.[tile.id]?.sell)).map(([key,[label,symbol]]) => button(key === 'sell' && deed.level === 5 && game.bank.houses < 4 ? 'sell-group' : key, key === 'redeem' ? `${label} · ${money(deed.redeemCost)}` : label, {value:tile.id,symbol})).join('')}${district.map(([type])=>button('review-district',type==='build'?'Construir en el barrio':'Vender en el barrio',{value:type,symbol:'house'})).join('')}</div>` : ''}
      <h3>Alquileres</h3>${titleRentTable(tile,deed)}
      ${tile.type === 'street' ? '<p class="iu-footnote">El grupo completo duplica el alquiler base de sus solares sin construir.</p>' : ''}`
      : `<p>${escape(tile.type === 'tax' ? `Se abonan ${money(tile.tax)} al ayuntamiento.` : tileNotes[tile.type])}</p>`}
    ${visitors.length ? `<h3>En esta casilla</h3><ul class="iu-occupants">${visitors.map(p => `<li><i style="background:${tokenColor(p)}"></i>${escape(p.name)} · ${escape(tokenName(p))}</li>`).join('')}</ul>` : ''}
    </div></article>`;
}

export function titleBook(game, player) {
  const owned = tilesOf(game, player.id);
  if (!owned.length) return blank('deeds', 'Aún no hay títulos', 'Las propiedades adquiridas aparecerán aquí.');
  const groups = [...DISTRICTS,BOARD.filter(t => t.type === 'station'),BOARD.filter(t => t.type === 'utility')];
  return groups.map(group => {
    const held = group.filter(tile => game.deeds[tile.id]?.owner === player.id);
    if (!held.length) return '';
    return `<section class="iu-group"><div class="iu-section-title"><div><i class="iu-color" style="background:${held[0].color}"></i><h3>${escape(groupName(held[0]))}</h3></div><span>${held.length === group.length ? 'Grupo completo' : `${held.length} de ${group.length}`}</span></div><div class="iu-deed-grid">${held.map(tile=>titleCard(game,tile,{interactive:true,compact:false})).join('')}</div></section>`;
  }).join('');
}

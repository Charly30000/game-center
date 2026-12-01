import {escape, groupName, money, n, rankLabel, rentText} from './mobile-format.js';

export function mortgageIcon() {
  return '<svg class="iu-mortgage-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg>';
}

export function titleCard(game, tile, {interactive = false, compact = true} = {}) {
  const deed = game.deeds[tile.id];
  const tag = interactive ? 'button' : 'span';
  const attributes = interactive ? `type="button" data-iu="tile" data-value="${tile.id}"` : '';
  const details = tile.type === 'street' ? rankLabel(deed?.level) : (tile.type === 'station' ? 'Estación' : 'Servicio');
  const rent = deed?.owner ? rentText(tile,deed.rent??tile.rents[0]) : money(tile.price);
  return `<${tag} ${attributes} class="iu-deed-stamp${compact ? ' iu-deed-compact' : ''}${deed?.mortgaged ? ' iu-deed-mortgaged' : ''}" style="--deed-color:${tile.color}">
    <span class="iu-deed-band">${escape(groupName(tile))}</span>
    <img src="./assets/city/tiles/${tile.id}.webp" width="144" height="94" loading="lazy" decoding="async" alt="">
    <strong>${escape(tile.name)}</strong>
    <span class="iu-deed-footer">${deed?.mortgaged
      ? `<span class="iu-deed-seal">${mortgageIcon()} Hipotecada</span>`
      : `<span>${escape(details)}</span><b>${deed?.owner && !compact ? 'Alquiler ' : ''}${escape(rent)}</b>`}</span>
  </${tag}>`;
}

export function titleRentTable(tile,deed) {
  const candidates = tile.type === 'street'
    ? [
      ['Sin casas',tile.rents[0]], ['Barrio completo',tile.rents[0]*2],
      ...tile.rents.slice(1).map((rent,index) => [index===4?'Con hotel':'Con '+n(index+1,'casa','casas'),rent]),
    ]
    : tile.rents.map((rent,index) => [tile.type === 'utility'
      ? (index ? 'Los dos servicios' : 'Un servicio')
      : n(index+1,'estación','estaciones'),rent]);
  // El alquiler calculado por el servidor es la referencia para servicios y estaciones.
  const active = !deed?.owner||deed.mortgaged ? -1
    : tile.type!=='street' ? candidates.findIndex(([,rent]) => rent===deed.rent)
    : deed.level ? deed.level+1 : Number(deed.rent===tile.rents[0]*2);
  return `<dl class="iu-lines iu-rent-table">${candidates.map(([label,amount],index) =>
    `<div${active===index?' class="iu-rent-active" data-current-rent="true"':''}><dt>${escape(label)}${active===index?'<small>Alquiler vigente</small>':''}</dt><dd>${escape(rentText(tile,amount))}</dd></div>`).join('')}</dl>`;
}

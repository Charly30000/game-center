import {BOARD, GROUPS, TOKEN_COLORS} from './board-data.js';
import {TOKEN_NAMES} from './tv-space.js';
import {escape} from './views.js';

export {escape};
export const money = value => `${Number(value || 0).toLocaleString('es-ES')} ¤`;
export const signed = value => `${value > 0 ? '+' : ''}${money(value)}`;
export const playerById = (game, id) => game.players.find(player => player.id === id);
export const tilesOf = (game, id) => BOARD.filter(tile => game.deeds[tile.id]?.owner === id);
export const groupName = tile => GROUPS[tile.group]?.[0] ?? (tile.type === 'station' ? 'Estaciones' : tile.type === 'utility' ? 'Servicios' : 'Ciudad');
export const tokenName = player => TOKEN_NAMES[player.token] ?? 'Ficha';
export const tokenColor = player => TOKEN_COLORS[player.token] ?? '#aaa';
export const rankLabel = (level = 0) => level === 5 ? 'Hotel' : level ? `${level} casa${level === 1 ? '' : 's'}` : 'Sin construir';
export const tokenPhoto = (player, size = 42) => `<img class="iu-token" src="./assets/city/tokens/${Number(player.token)}.webp" width="${size}" height="${size}" alt="${escape(tokenName(player))}">`;
export const rentText = (tile, amount) => tile.type === 'utility' ? `${amount} × dados` : money(amount);

const icons = {
  city:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
  deeds:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 7h8M8 11h5"/><circle cx="15.5" cy="15" r="1.5"/>',
  cash:'<path d="M3 7h16l2 2v10H3zM3 7V5l13-2v4m5 5h-6v4h6"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2m0-15a3 3 0 0 1 0 6m2 3a6 6 0 0 1 4 5"/>',
  trade:'<path d="M3 7h16m-4-4 4 4-4 4m6 6H5m4-4-4 4 4 4"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3.5" d="M7.5 7.5h.05M16.5 7.5h.05M12 12h.05M7.5 16.5h.05M16.5 16.5h.05"/>',
  arrow:'<path d="m9 5 7 7-7 7"/>', back:'<path d="m15 5-7 7 7 7"/>',
  pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
  focus:'<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1"/><path d="M12 2v4m10 6h-4m-6 10v-4M2 12h4"/>',
  cards:'<rect x="7" y="3" width="13" height="17" rx="2"/><path d="m4 7-2 13 12 2m-1-15 3 4-3 4-3-4z"/>',
  house:'<path d="m2 11 10-8 10 8m-3-1v11H5V10m5 11v-7h4v7"/>',
  list:'<path d="M7 6h14M7 12h14M7 18h14M3 6h.01M3 12h.01M3 18h.01"/>',
};
export function icon(name) {
  return `<svg class="iu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${icons[name] ?? ''}</svg>`;
}
export const button = (verb, label, {value = '', primary = false, symbol = '', disabled = false} = {}) =>
  `<button type="button" class="iu-btn${primary ? ' iu-primary' : ''}" data-iu="${escape(verb)}" data-value="${escape(value)}"${disabled ? ' disabled' : ''}>${symbol ? icon(symbol) : ''}${escape(label)}</button>`;
export const heading = (title, subtitle = '') => `<div class="iu-heading"><h2>${escape(title)}</h2>${subtitle ? `<p>${escape(subtitle)}</p>` : ''}</div>`;
export const row = (label, value) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`;
export const n = (value, one, many) => `${value} ${value === 1 ? one : many}`;
export function tileLink(tile, detail = '', value = '') {
  return `<button class="iu-row" data-iu="tile" data-value="${tile.id}" type="button"><span class="iu-swatch" style="--swatch:${tile.color}"></span><span><b>${escape(tile.name)}</b>${detail ? `<small>${escape(detail)}</small>` : ''}</span><strong>${escape(value)}</strong>${icon('arrow')}</button>`;
}
export const blank = (symbol, title, note = '') => `<section class="iu-blank">${icon(symbol)}<strong>${escape(title)}</strong>${note ? `<p>${escape(note)}</p>` : ''}</section>`;

// Conservar los controles al editar importes, navegar con teclado o desplazar el plano.
// Los fragmentos exclusivamente textuales se comparan para evitar trabajo en estados repetidos.
export function makeRenderer(host) {
  let previous = '';
  function reconcile(parent, fresh) {
    const existing = Array.from(parent.childNodes);
    for (let i = 0; i < fresh.childNodes.length; i++) {
      const next = fresh.childNodes[i], node = existing[i];
      if (!node) { parent.appendChild(next.cloneNode(true)); continue; }
      if (node.nodeName !== next.nodeName || (node.nodeType === 1 && node.dataset.key !== next.dataset.key)) {
        node.replaceWith(next.cloneNode(true)); continue;
      }
      if (node.nodeType !== 1) {
        if (node.textContent !== next.textContent) node.textContent = next.textContent;
        continue;
      }
      for (const attr of Array.from(node.attributes)) if (!next.hasAttribute(attr.name)) node.removeAttribute(attr.name);
      for (const attr of next.attributes) if (node.getAttribute(attr.name) !== attr.value) node.setAttribute(attr.name, attr.value);
      if (node.tagName === 'INPUT') {
        if (node.type === 'checkbox') node.checked = next.checked;
        else if (node !== document.activeElement && node.value !== next.value) node.value = next.value;
      }
      reconcile(node, next);
      if (node.tagName === 'SELECT' && node.value !== next.value) node.value = next.value;
    }
    for (const extra of existing.slice(fresh.childNodes.length)) extra.remove();
  }
  return html => {
    if (html === previous) return;
    previous = html;
    const template = document.createElement('template');
    template.innerHTML = html;
    reconcile(host, template.content);
  };
}

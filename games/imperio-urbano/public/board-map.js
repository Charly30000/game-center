import {BOARD} from './board-data.js';
import {TOKEN_COLORS} from './tokens.js';
import {MAP_WIDTH, STEP} from './tv-space.js';
import {escape} from './views.js';
import {mortgageIcon} from './title-cards.js';

const boardSpan = STEP * (Math.max(...BOARD.map(t => t.x)) - Math.min(...BOARD.map(t => t.x)) + 1);
const unit = 100 * STEP / boardSpan;
const edgeDepth = 1.42*unit;
const lotWidth = (100-2*edgeDepth)/9;
const inward=[{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];
const edgePoint=axis=>50+(Math.abs(axis)===5?Math.sign(axis)*(50-edgeDepth/2):axis*lotWidth);
export const boardPoint = tile => [edgePoint(tile.x),edgePoint(tile.z)];
const portrait = token => `./assets/city/tokens/${token}.webp`;
const specials = {
  start:['Salida','<path d="M21 12H4m7-7-7 7 7 7"/>'],
  chest:['Caja del barrio','<path d="m3 8 9-5 9 5v11H3zm0 0 9 5 9-5m-9 5v6"/>'],
  chance:['Noticias','<path d="M3 5h15v14H3zm15 4h3v10h-3M6 9h4v4H6zm7 0h2m-2 4h2m-9 3h9"/>'],
  jail:['Guardia','<path d="M3 21h18M5 20V7h14v13M3 7l9-5 9 5M8 10v7m4-7v7m4-7v7"/>'],
  'go-jail':['A la guardia','<path d="M4 4h9v5H4m1 0v9m6-3 4 4 6-8"/>'],
  rest:['Parque','<path d="m7 3-5 9h3l-3 5h10l-3-5h3zm0 14v4m7-7h7m-6 0v6m5-6v6"/>'],
  tax:['Tributo','<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 7h8M8 11h6m-6 4h4"/>'],
  station:['Estación','<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14m-7-8v8m-4 4h.1m7 0h.1m-7 3-3 3m11-3 3 3"/>'],
  utility:['Servicios','<path d="m14 2-9 12h6l-1 8 9-13h-6z"/>'],
};
function shorter(tile) {
  if (tile.type === 'station') return 'Est. ' + tile.name.split(' ').at(-1);
  if (tile.type === 'utility') return tile.id === 12 ? 'Central de Luz' : 'Agua';
  if (tile.type === 'tax') return tile.id === 38 ? 'Tasa de lujo' : 'Tributo';
  if (specials[tile.type]) return specials[tile.type][0];
  return tile.name.replace(/^(?:Calle|Paseo|Plaza|Galería|Pasaje|Taller|Cuesta|Mirador|Terraza|Avenida) (?:del |de la |de )?/,'');
}
function glyph(tile) {
  if (!specials[tile.type]) return '';
  const path = tile.id === 28 ? '<path d="M12 2c-3 5-7 9-7 13a7 7 0 0 0 14 0c0-4-4-8-7-13z"/>' : specials[tile.type][1];
  return `<svg class="iu-lot-glyph" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${path}</svg>`;
}
function lotStyle(tile, side, corner) {
  const [x,y]=boardPoint(tile);
  const width=corner||side%2?edgeDepth:lotWidth, height=corner||!(side%2)?edgeDepth:lotWidth;
  return `--lot:${tile.color};left:${x}%;top:${y}%;width:${width}%;height:${height}%`;
}

function ownerMarker(tile,side,owner,color){
  const [x,y]=boardPoint(tile),direction=inward[side];
  const innerX=x+direction.x*edgeDepth/2,innerY=y+direction.y*edgeDepth/2;
  // Distribuye los retratos por el borde interior y conecta cada uno con su título,
  // dejando sitio en las esquinas para los retratos de ambos lados.
  const dx=direction.x*.425*unit-(direction.y?tile.x/4:0)*.69*unit;
  const dy=direction.y*.425*unit-(direction.x?tile.z/4:0)*.69*unit;
  return `<span class="iu-lot-owner-stem" data-key="stem-${tile.id}" style="--piece:${color};left:${innerX}%;top:${innerY}%;width:${Math.hypot(dx,dy)}%;transform:rotate(${Math.atan2(dy,dx)}rad)"></span><span class="iu-lot-owner" data-key="owner-${tile.id}" style="--piece:${color};left:${innerX+dx}%;top:${innerY+dy}%"><img src="${portrait(owner.token)}" alt="" draggable="false"></span>`;
}

export function boardMap(game, {zoom = 1, interactive = false} = {}) {
  const players = new Map(game.players.map(p => [p.id,p]));
  const active = players.get(game.turnId), element = interactive ? 'button' : 'div';
  const markers=[];
  const cells = BOARD.map(tile => {
    const side = Math.floor(tile.id/10), corner = tile.id%10 === 0;
    const d = game.deeds[tile.id], owner = players.get(d?.owner);
    const occupants = game.players.filter(p => !p.bankrupt && p.position === tile.id);
    const label = [tile.name, owner && 'Propiedad de '+owner.name, d?.mortgaged && 'Hipotecada', d?.level && (d.level === 5 ? 'Hotel' : d.level+' casas'), ...occupants.map(p => p.name)].filter(Boolean).join('. ');
    const info = interactive ? `type="button" data-iu="tile" data-value="${tile.id}"` : 'role="listitem"';
    const pieceColor=owner?TOKEN_COLORS[owner.token]:null;
    if(owner)markers.push(ownerMarker(tile,side,owner,pieceColor));
    return `<${element} ${info} data-map-tile="${tile.id}" class="iu-lot iu-cell iu-side-${side}${corner ? ' iu-corner' : ''}${tile.type === 'street' ? ' iu-street' : ' iu-special'}${active?.position === tile.id ? ' iu-active-lot' : ''}" style="${lotStyle(tile,side,corner)}" aria-label="${escape(label)}" title="${escape(label)}">
      ${tile.type === 'street' ? '<span class="iu-lot-band"></span>' : glyph(tile)}
      <span class="iu-lot-name">${escape(shorter(tile))}</span>
      ${tile.price ? `<span class="iu-lot-price">${tile.price}</span>` : ''}
      ${owner ? `<span class="iu-lot-owner-edge" style="--piece:${pieceColor}" aria-hidden="true"></span>` : ''}
      ${d?.mortgaged ? `<span class="iu-lot-building iu-mortgaged" aria-hidden="true">${mortgageIcon()}</span>` : d?.level ? `<span class="iu-lot-building">${d.level === 5 ? '★' : '⌂'+d.level}</span>` : ''}
    </${element}>`;
  }).join('');
  const tokens = game.players.filter(player => !player.bankrupt).map(player => {
    const [x,y] = boardPoint(BOARD[player.position]);
    return `<span class="iu-board-token${player.id === game.turnId ? ' iu-turn-token' : ''}" data-board-token="${escape(player.id)}" data-key="token-${escape(player.id)}" style="--piece:${TOKEN_COLORS[player.token]};left:${x}%;top:${y}%"><img src="${portrait(player.token)}" alt="" draggable="false"></span>`;
  }).join('');
  const inset = edgeDepth, cropWidth = MAP_WIDTH/boardSpan*100/(1 - inset/50);
  return `<div class="iu-atlas iu-map-surface" style="width:${zoom*100}%;--inset:${inset}%;--crop:${cropWidth}%" ${interactive ? 'role="group"' : 'role="list"'} aria-label="Tablero de Imperio Urbano, 40 casillas"><div class="iu-atlas-plaza" aria-hidden="true"><img src="./assets/city/map.webp" draggable="false" alt=""><span>Imperio Urbano</span></div>${cells}<div class="iu-board-ownership" aria-hidden="true">${markers.join('')}</div><div class="iu-board-dice" hidden></div><div class="iu-board-tokens" aria-hidden="true">${tokens}</div></div>`;
}

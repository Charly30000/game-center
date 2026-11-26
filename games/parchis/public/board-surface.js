import {colors} from './board-layout.js';
import {boardImage} from './board-assets.js';

const segments=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abfgcd'];
const paths={a:'M0 0H4',b:'M4 0V3',c:'M4 3V6',d:'M0 6H4',e:'M0 3V6',f:'M0 0V3',g:'M0 3H4'};
function number(value,x,y,ink){return `<g transform="translate(${x} ${y}) scale(1.25)" fill="none" stroke="${ink}" stroke-width=".65" stroke-linecap="round">${String(value).split('').map((n,i)=>`<path transform="translate(${i*5.5} 0)" d="${segments[Number(n)].split('').map(s=>paths[s]).join('')}"/>`).join('')}</g>`;}

// One illustration per theme. Every board size uses the exact same mapped SVG geometry.
export function boardSurface(settings,layout){
  const dark=['night','halloween'].includes(settings.theme),paper=dark?'#e3e6e6':'#fff8e7',ink=dark?'#223447':'#4e4838';
  const houses=layout.homes.map(h=>`<g><circle cx="${h.x}" cy="${h.y}" r="${h.radius}" fill="${colors[h.seat]}" stroke="${paper}" stroke-width="2"/><circle cx="${h.x}" cy="${h.y}" r="${h.radius*.49}" fill="${paper}"/><circle cx="${h.x}" cy="${h.y}" r="${h.radius*.88}" fill="none" stroke="${paper}" stroke-width="2" opacity=".65"/></g>`).join('');
  const goals=layout.goals.map(g=>`<polygon points="${g.vertices.map(p=>`${p.x},${p.y}`).join(' ')}" fill="${colors[g.seat]}" stroke="${ink}" stroke-width="1.3"/>`).join('');
  const cells=layout.cells.map(c=>`<g class="play-cell" data-cell="${c.id}" transform="translate(${c.x} ${c.y}) rotate(${c.angle})"><rect x="${-c.width/2}" y="${-c.height/2}" width="${c.width}" height="${c.height}" fill="${c.lane||c.exit?colors[c.seat]:paper}" stroke="${ink}" stroke-width="1.1"/>${c.safe?`<circle r="12" fill="${ink}" fill-opacity=".24" stroke="${ink}" stroke-width=".8" stroke-dasharray="1 1"/>`:''}${c.number?number(c.number,-c.width/2+3,-c.height/2+3,ink):''}</g>`).join('');
  return `<image class="board-art-image" width="1000" height="1000" href="${boardImage(settings)}"/><g class="board-play-surface" pointer-events="none">${houses}${goals}${cells}</g>`;
}

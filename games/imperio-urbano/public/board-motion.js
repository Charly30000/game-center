import {BOARD} from './board-data.js';
import {boardPoint} from './board-map.js';
import {plot} from './tv-space.js';
import {dicePresentation,frameOfMotion,positionsDuringMotion} from './motion-timeline.js';
import {writeDice} from './motion-overlay.js';
import {serverNow} from './server-clock.js';

const markerMargin = 2.5;
const blend = (start, end, ratio) => start + (end-start)*ratio;
const anchors = BOARD.map(tile => {
  const [x,y] = boardPoint(tile);
  const {along,inward} = plot(tile);
  return {x:x+inward[0]*2.9,y:y+inward[1]*2.9,along,inward};
});

function fitCluster(values) {
  const min = Math.min(...values), max = Math.max(...values);
  return Math.max(0,markerMargin-min)-Math.max(0,max-(100-markerMargin));
}

export function createBoardMotion(host) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let table, game, frame;
  let visible = true;

  function stop() {
    cancelAnimationFrame(frame);
    frame = undefined;
  }

  function paint(now,motion) {
    if (!table) return;
    const dice=table.parentElement.querySelector('.iu-board-dice');
    const {values,roll}=dicePresentation(game,now);
    const result=roll?null:values;
    if(dice){
      dice.hidden=!result;
      if(result&&dice.dataset.result!==result.join('-')){
        dice.dataset.result=result.join('-');
        dice.setAttribute('aria-label','Dados: '+result.join(' y '));
        writeDice(dice,result);
      }
    }
    const positions=positionsDuringMotion(game,motion?now:Infinity);
    const active=reduced.matches||motion?.from===undefined?null:motion;
    const markers = table.querySelectorAll('[data-board-token]');
    const groups = new Map();
    for (const marker of markers) {
      const id = marker.dataset.boardToken;
      if (id === active?.clip.actor) continue;
      const tile = positions.get(id);
      if (!groups.has(tile)) groups.set(tile,[]);
      groups.get(tile).push(marker);
    }
    for (const [tile,group] of groups) {
      const {x,y,along,inward} = anchors[tile];
      const columns = Math.min(4,group.length);
      const points = group.map((_,index) => {
        const lateral = (index%columns-(columns-1)/2)*3.65;
        const depth = Math.floor(index/columns)*3.75;
        return {x:x+lateral*along[0]+depth*inward[0],y:y+lateral*along[1]+depth*inward[1]};
      });
      const shiftX = fitCluster(points.map(point=>point.x)), shiftY = fitCluster(points.map(point=>point.y));
      group.forEach((marker,index) => {
        place(marker,points[index].x+shiftX,points[index].y+shiftY,tile);
        marker.toggleAttribute('data-crowded',group.length>1);
        marker.removeAttribute('data-moving');
      });
    }
    if (!active) {
      highlight(positions.get(game.turnId));
      return;
    }
    const marker = [...markers].find(node => node.dataset.boardToken === active.clip.actor);
    if (!marker) {
      highlight(positions.get(game.turnId));
      return;
    }
    const {from,to,fraction}=active;
    const a = anchors[from],b = anchors[to];
    const currentTile = fraction>=1?to:from;
    place(marker,blend(a.x,b.x,fraction),blend(a.y,b.y,fraction)-.75*Math.sin(fraction*Math.PI),currentTile);
    marker.removeAttribute('data-crowded');
    marker.toggleAttribute('data-moving',true);
    highlight(active.clip.actor===game.turnId?currentTile:positions.get(game.turnId));
  }

  function highlight(tile) {
    if (tile === undefined) return;
    const board = table.parentElement;
    const next = board.querySelector('[data-map-tile="'+tile+'"]');
    const previous = board.querySelector('.iu-active-lot');
    if (next===previous) return;
    previous?.classList.remove('iu-active-lot');
    next?.classList.add('iu-active-lot');
  }

  function place(marker,x,y,tile) {
    marker.style.left = Math.max(markerMargin,Math.min(100-markerMargin,x))+'%';
    marker.style.top = Math.max(markerMargin,Math.min(100-markerMargin,y))+'%';
    marker.dataset.boardPosition = String(tile);
  }

  function redraw() {
    stop();
    if (!game||!visible||!table||document.hidden)return;
    const now=serverNow();
    const motion=frameOfMotion(game.motion,now);
    paint(now,motion);
    if(motion)frame=requestAnimationFrame(redraw);
  }

  document.addEventListener('visibilitychange',redraw);
  reduced.addEventListener('change',redraw);
  return {
    update(next,{visible:show = true} = {}) {
      game = next;
      visible = show;
      table = host.querySelector('.iu-board-tokens');
      redraw();
    },
    dispose() {
      stop();
      document.removeEventListener('visibilitychange',redraw);
      reduced.removeEventListener('change',redraw);
    },
  };
}

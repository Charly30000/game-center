import {escape} from './views.js';
import {config} from './game-config.js';
import {colors} from './board-layout.js';
import {boardSurface} from './board-surface.js';
import {pieceLayout} from './piece-layout.js';
import {playerNameLabel,homeNameOptions} from './board-labels.js';
import {homeAvatarSize,createAvatarClip} from './board-avatars.js';
import {createStepMotion} from './step-motion.js';
import {medalMarkup,podiumPlace} from './podium.js';
export function createBoardLayer(board,{onCameraFrame}={}){
  const avatarClip=createAvatarClip();
  const stepMotion=createStepMotion(board,onCameraFrame);
  return {
    render({state,layout,selectedId,now,reduced,followMovement=state.role==='tv'&&state.settings.tvFollowMovement}){
      const g=state.game,points=layout.points,positions=pieceLayout(g.pieces,state.settings,layout);
      const moves=state.role==='player'&&g.phase==='move'&&now>=g.notBefore?state.me?.privateData?.legalMoves||[]:[];
      const focus=board.querySelector(':focus')?.dataset.piece;
      const movingOwner=g.animation?.style==='step'&&now<g.animation.startedAt+g.animation.duration?g.pieces.find(p=>p.id===g.animation.pieceId)?.owner:null;
      const homes=layout.homes.map(h=>{const p=g.players.find(p=>p.seat===h.seat),active=p?.id===(movingOwner||g.turnId)&&!['ordering','rolling'].includes(g.phase),size=homeAvatarSize(h);return `<g>${active?`<circle cx="${h.x}" cy="${h.y}" r="${h.radius+7}" class="active-home"/>`:''}${p?`<image class="board-avatar" clip-path="url(#${avatarClip.id})" href="${escape(config.avatars[p.avatar])}" x="${h.x-size/2}" y="${h.y-size/2}" width="${size}" height="${size}"/>${playerNameLabel(p.name,homeNameOptions(h,state.settings.board,active))}${podiumPlace(g,p.id,now)?medalMarkup(podiumPlace(g,p.id,now),{x:h.x+size*.15,y:h.y-size*.65,width:46,height:56}):''}`:''}</g>`;}).join('');
      const move=moves.find(m=>m.pieceId===selectedId),piece=g.pieces.find(p=>p.id===selectedId);
      let hint='';
      if(move&&piece){const start=positions.get(piece.id),route=[start,...move.path.map(c=>points.get(c))].filter(Boolean),end=route.at(-1);hint=`<g class="move-preview" pointer-events="none"><polyline points="${route.map(p=>`${p.x},${p.y}`).join(' ')}" fill="none" stroke="#ffe08a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${end.x}" cy="${end.y}" r="22" fill="${colors[piece.seat]}" fill-opacity=".45" stroke="#fff" stroke-width="4"/></g>`;}
      const pieces=g.pieces.map(p=>{
        const pos=positions.get(p.id),r=pos.radius,can=moves.some(m=>m.pieceId===p.id),selected=can&&p.id===selectedId;
        return `<g class="board-piece ${can?'movable':''} ${selected?'selected-piece':''}" data-piece="${escape(p.id)}" transform="translate(${pos.x} ${pos.y})" ${can?'role="button" tabindex="0"':''} aria-pressed="${selected}" aria-label="Ficha ${p.index+1} de ${escape(g.players.find(o=>o.id===p.owner).name)}"><circle r="${r+9}" fill="transparent"/>${can?`<circle class="piece-halo" r="${r+5}"/>`:''}<ellipse class="counter-shadow" cy="3" rx="${r+2}" ry="${r}" fill="#10233199"/><g class="counter-disc"><circle r="${r+1}" fill="#fff8da" stroke="#142a35" stroke-width="2"/><circle class="counter-body" r="${r-2}" fill="${colors[p.seat]}" stroke="#263640" stroke-width="1"/><ellipse cy="${-r*.35}" rx="${r*.55}" ry="${r*.25}" fill="#ffffff80"/><circle cy="-1" r="${r*.65}" fill="none" stroke="#fff9" stroke-width="1"/></g></g>`;
      }).join('');
      board.innerHTML=`${avatarClip.markup}${boardSurface(state.settings,layout)}${homes}${hint}${pieces}`;
      if(focus)for(const element of board.querySelectorAll('[data-piece]'))if(element.dataset.piece===focus)element.focus({preventScroll:true});
      const movement=g.animation;
      stepMotion.render({movement,layout,positions,beforePositions:movement?.beforePieces?pieceLayout(movement.beforePieces,state.settings,layout):positions,now,follow:followMovement&&!reduced,reduced});
    },
    pause(){stepMotion.pause();},dispose(){stepMotion.dispose();board.replaceChildren();},
  };
}



import {escape} from './views.js';
import {colors} from './board-layout.js';
import {progressOf,percentageOf} from './progress.js';
export const statisticsPages=settings=>['progress',...(settings.teams?['teams']:[]),'dice','captures','probability','history'];
const percent=n=>n.toFixed(2).replace('.',',')+' %';
const ratio=(a,b)=>`${a}/${b} = ${percent(percentageOf(a,b))}`;
function progressRow(name,pieces,color,goal,score){
  const {percent:value,goals}=progressOf(pieces,goal);
  return `<div class="progress-row"><span title="${escape(name)}">${escape(name)}</span><div class="progress-track" role="progressbar" aria-label="Progreso de ${escape(name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}"><span style="width:${value}%;background:${color}"></span></div><b>${percent(value)}</b><small>${goals}/${pieces.length} en meta${score===undefined?'':' · '+score+' pts'}</small></div>`;
}
const captureCounter=player=>`<i class="capture-counter" style="--counter-color:${colors[player.seat]}" aria-hidden="true"></i>`;
function captureRow(game,player){
  const stats=game.stats[player.id];
  const victims=game.players.filter(other=>other.id!==player.id).map(other=>{
    const count=stats.capturesByOwner?.[other.id]||0,label=`${player.name} ha comido ${count} ${count===1?'ficha':'fichas'} a ${other.name}`;
    return `<span class="capture-victim${count?'':' is-empty'}" role="img" aria-label="${escape(label)}" title="${escape(label)}"><b aria-hidden="true">${count}</b>${captureCounter(other)}</span>`;
  }).join('');
  return `<div class="capture-stat-row"><span class="capture-player">${captureCounter(player)}<strong title="${escape(player.name)}">${escape(player.name)}</strong></span><b>${stats.captures} comidas · ${stats.lost} perdidas</b><span class="capture-victims">${victims}</span></div>`;
}
export function statisticsMarkup(state,index){
  const game=state.game,pages=statisticsPages(state.settings),page=pages[index%pages.length],goal=state.settings.board*17+3;
  let title,body;
  if(page==='progress'){
    title='Progreso de la partida';body=game.players.map(p=>progressRow(p.name,game.pieces.filter(t=>t.owner===p.id),colors[p.seat],goal,game.stats[p.id].score)).join('');
  }else if(page==='teams'){
    title='Progreso de los equipos';body=[...new Set(game.players.map(p=>p.team))].map(team=>{const ids=game.players.filter(p=>p.team===team).map(p=>p.id);return progressRow('Equipo '+team,game.pieces.filter(p=>ids.includes(p.owner)),'#358f81',goal);}).join('');
  }else if(page==='dice'){
    title='Estadísticas de los dados';
    body=`<div class="dice-stat-table" role="table" aria-label="Dados por jugador"><div class="dice-stat-row dice-stat-head" role="row"><span>Jugador</span>${[1,2,3,4,5,6].map(n=>`<b>${n}</b>`).join('')}<b>Σ</b></div>${game.players.map(p=>{const s=game.stats[p.id];return `<div class="dice-stat-row" role="row"><span title="${escape(p.name)}">${escape(p.name)}</span>${s.histogram.map(n=>`<b title="${ratio(n,s.rolls)}">${n}<i style="height:${Math.max(1,n/Math.max(1,...s.histogram)*28)}px;background:${colors[p.seat]}"></i><small>${percent(percentageOf(n,s.rolls))}</small></b>`).join('')}<strong>${s.rolls}</strong></div>`;}).join('')}</div>`;
  }else if(page==='captures'){
    title='Fichas comidas';body=game.players.map(p=>captureRow(game,p)).join('');
  }else if(page==='probability'){
    title='Probabilidad de captura';body='<div class="probability-head"><span>Jugador</span><span>Prevista</span><span>Realizada</span></div>'+game.players.map(p=>{const s=game.stats[p.id];return `<div class="probability-row"><strong title="${escape(p.name)}">${escape(p.name)}</strong><span>${ratio(s.predictedCaptures||0,s.predictionOutcomes||0)}</span><span>${ratio(s.capturingActions||0,s.threatOpportunities||0)}</span></div>`;}).join('')+'<small>Prevista: resultados que permiten comer entre los posibles cuando hay amenaza. Realizada: acciones con captura entre ocasiones de amenaza.</small>';
  }else{
    title='Evolución del recorrido';body='<svg class="progress-history" viewBox="0 0 500 160" role="img" aria-label="Progreso de los jugadores"><path d="M30 10V140H490 M30 75H490" fill="none" stroke="#9aafa3"/><text x="0" y="17">100</text><text x="10" y="143">0</text>'+game.players.map(p=>{const h=game.stats[p.id].history;return `<polyline points="${h.map((n,i)=>`${30+i*460/Math.max(1,h.length-1)},${140-n*1.3}`).join(' ')}" fill="none" stroke="${colors[p.seat]}" stroke-width="3"/>`;}).join('')+'</svg><div class="chart-legend">'+game.players.map(p=>`<span style="--seat:${colors[p.seat]}">${escape(p.name)}</span>`).join('')+'</div>';
  }
  const contents=state.role==='tv'?`<div class="statistics-entries${page==='captures'?' capture-statistics':''}">${body}</div>`:body;
  return `<strong>${title}</strong><div class="statistics-content${page==='captures'&&state.role!=='tv'?' capture-statistics':''}">${contents}</div><small>${state.role==='tv'?'Estadísticas automáticas':'Toca para cambiar'} · ${index+1}/${pages.length}</small>`;
}



import test from 'node:test';
import assert from 'node:assert/strict';
import {resultsScreen,escape} from '../games/bingo/public/views.js';
import {resultsContent} from '../games/domino/public/results.js';
import {createViews as colorsViews} from '../games/four-colors/public/views.js';
import {createViews as parchisViews} from '../games/parchis/public/views.js';
import {createViews as templateViews} from '../templates/game/public/views.js';
import {resultGames,resultState,resultConfig} from './fixtures/results-roster.mjs';

const renderers={bingo:resultsScreen,domino:state=>resultsContent(state,{escape,image:()=>'',button:()=>''}),'four-colors':colorsViews(resultConfig).results,parchis:parchisViews(resultConfig).results,template:templateViews(resultConfig).results};

for(const id of resultGames)test(`${id}: resultados completos con ceros, desconectados, bots y empates`,()=>{
  for(const role of ['tv','winner','player'])for(const winners of [['p0'],['p0','p1']]){
    const state=resultState(id,{role,winners}),html=renderers[id](state);
    assert.equal((html.match(/<article class="player-card /g)||[]).length,3);
    for(const player of state.players.filter(p=>p.playing))assert.ok(html.includes(player.name),player.name);
    assert.ok(!html.includes('Espectador anterior'),'Un espectador con puntos anteriores no pertenece al reparto');
    assert.equal((html.match(/winner-card/g)||[]).length,winners.length,'Solo se destacan los ganadores actuales');
  }
});

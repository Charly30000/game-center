import {readFile} from 'node:fs/promises';
import {BingoGame} from '../../games/bingo/domain/game.mjs';
import {GameHub as Domino} from '../../games/domino/domain/hub.mjs';
import {GameHub as Colors} from '../../games/four-colors/domain/hub.mjs';
import {GameHub as Parchis} from '../../games/parchis/domain/hub.mjs';
import {GameHub as Imperio} from '../../games/imperio-urbano/domain/hub.mjs';
import {GameHub as Artistisimos} from '../../games/artistisimos/domain/hub.mjs';
import {GameHub as Template} from '../../templates/game/domain/hub.mjs';

const json = path => readFile(new URL(path, import.meta.url), 'utf8').then(JSON.parse);
const template = {title:'Plantilla', avatars:['./assets/avatars/0.svg'], minPlayers:1, maxPlayers:8, orientation:'landscape'};
export const hostGames = [
  ['bingo', BingoGame, {rooms:false, minPlayers:1}],
  ['domino', Domino],
  ['four-colors', Colors],
  ['parchis', Parchis],
  ['imperio-urbano', Imperio],
  ['artistisimos', Artistisimos],
  ['template-room', Template, {...template, rooms:true}],
  ['template-main', Template, {...template, rooms:false}],
];

export async function makeHostGame([id, Hub, initialConfig], options = {}) {
  const config = {...(initialConfig ?? await json(`../../games/${id}/game.json`)), id};
  const hub = id === 'bingo'
    ? new Hub({...options, tickets:await json('../../games/bingo/data/tickets.json'), schedule:()=>0, unschedule:()=>{}})
    : new Hub(config, options);
  const roomId = config.rooms ? hub.rooms.keys().next().value : null;

  function finish(winners) {
    if (id === 'bingo') {
      hub.finish(winners.map(winner => hub.players.get(winner)));
      hub.emit();
      return;
    }
    const room = hub.rooms.get(roomId ?? 'main');
    if (id === 'domino') {
      room.game.result = {
        reason:'blocked', winners, points:1,
        totals:room.game.seats.map(seat => ({id:seat.id, pips:0})),
      };
      hub.syncPhase(room);
      hub.emit();
      return;
    }
    hub.complete(room.id, {winners}, room.roundId);
  }
  return {id, config, hub, roomId, finish};
}

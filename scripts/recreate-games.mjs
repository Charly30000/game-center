import {games} from '../server/catalog.mjs';
import {GameManager} from '../server/game-manager.mjs';
import {recreateGames} from '../server/game-maintenance.mjs';

await recreateGames(new GameManager(),games,{
  onRetired:id=>console.log(`Retirado ${id}.`),
  onCreated:id=>console.log(`Recreado ${id}, detenido hasta abrirlo desde el catálogo.`),
});

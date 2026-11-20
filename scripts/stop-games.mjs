import { DockerEngine } from '../server/docker.mjs';
import { retireGames } from '../server/game-maintenance.mjs';
const docker = new DockerEngine(process.env.DOCKER_SOCKET);
const owner = `${process.env.GAME_NAMESPACE || 'gamecenter'}-local`;
await retireGames({docker,owner,onRetired:id=>console.log(`Retirado ${id}.`)});

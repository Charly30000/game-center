import { listenGame } from '../../server/game-process.mjs';
import { readFile } from 'node:fs/promises';
import { createGameServer } from './transport/server.mjs';
const config = JSON.parse(await readFile(new URL('./game.json',import.meta.url),'utf8'));
listenGame(createGameServer(config));

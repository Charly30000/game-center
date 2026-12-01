import http from 'node:http';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {serveFile} from '../../../../server/static.mjs';
import {createGameServer} from '../../transport/server.mjs';
import {createRules} from '../../domain/game.mjs';
import {seeded} from '../simulation.mjs';

export async function assertBoardGeometry(board){
  const {tiles,owners}=await board.evaluate(element=>{
    function measure(selector){
      return [...element.querySelectorAll(selector)].map(node=>({
        id:node.dataset.mapTile??node.dataset.key,rect:node.getBoundingClientRect().toJSON(),
      }));
    }
    return {tiles:measure('.iu-lot'),owners:measure('.iu-lot-owner')};
  });
  assert.equal(tiles.length,40);
  for(const items of [tiles,owners])for(const [i,a] of items.entries())for(const b of items.slice(i+1)){
    const width=Math.min(a.rect.right,b.rect.right)-Math.max(a.rect.left,b.rect.left);
    const height=Math.min(a.rect.bottom,b.rect.bottom)-Math.max(a.rect.top,b.rect.top);
    assert.ok(width<=1||height<=1,`Las piezas ${a.id} y ${b.id} se solapan ${width.toFixed(2)} × ${height.toFixed(2)} px`);
  }
}

// Servidor real del juego y rutas públicas del centro dentro de un único contenedor sin red.
export async function openFixture(seed=19){
  const config=JSON.parse(await readFile(new URL('../../game.json',import.meta.url)));
  const backend=createGameServer(config);
  backend.hub.rules=createRules({random:seeded(seed)});
  const files=[
    ['/games/imperio-urbano/','games/imperio-urbano/public'],
    ['/shared/','public/shared'],
    ['/vendor/three/addons/','/node_modules/three/examples/jsm'],
    ['/vendor/three/','/node_modules/three/build'],
    ['/fonts/fredoka/','/node_modules/@fontsource/fredoka/files'],
    ['/fonts/space-mono/','/node_modules/@fontsource/space-mono/files'],
  ];
  const server=http.createServer((req,res)=>{
    const path=new URL(req.url,'http://qa').pathname;
    if(path==='/api/connection'){res.setHeader('Content-Type','application/json');res.end('{}');return;}
    const match=files.find(([prefix])=>path.startsWith(prefix));
    if(match)return serveFile(res,match[1],path.slice(match[0].length)||'index.html');
    res.writeHead(404).end();
  });
  server.on('upgrade',(req,socket,head)=>{
    if(req.url!=='/ws/imperio-urbano')return socket.destroy();
    req.url='/socket';
    backend.emit('upgrade',req,socket,head);
  });
  backend.listen(0,'127.0.0.1');await once(backend,'listening');
  server.listen(0,'127.0.0.1');await once(server,'listening');
  return {
    url:`http://127.0.0.1:${server.address().port}/games/imperio-urbano/`,
    hub:backend.hub,
    async close(){await Promise.all([server,backend].map(s=>new Promise(resolve=>s.close(resolve))));},
  };
}

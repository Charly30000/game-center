import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {themes,boardImage} from '../public/board-assets.js';
import {boardLayout} from '../public/board-layout.js';
import {boardSurface} from '../public/board-surface.js';
import {cellAt,goal,safeCell} from '../domain/engine.mjs';
const assets=new URL('../public/assets/',import.meta.url);

test('los cinco fondos propios siguen los temas y se sirven como WebP optimizado',async()=>{
 const hashes=new Set();
 for(const theme of themes){const file=await readFile(new URL(`backgrounds/${theme.id}.webp`,assets)),meta=await sharp(file).metadata();assert.equal(meta.width,1440);assert.equal(meta.height,1440);assert.ok(file.length<450000);hashes.add(createHash('sha256').update(file).digest('hex'));}
 assert.equal(hashes.size,5);
});
test('una imagen por tema y geometría SVG compartida en todos los tamaños y sentidos',async()=>{
 assert.equal((await readdir(new URL('backgrounds/',assets))).filter(f=>f.endsWith('.webp')).length,5);
 for(const theme of themes)for(const board of [3,4,5,6])for(const counterclockwise of [true,false]){
  const settings={theme:theme.id,board,counterclockwise,pieces:8},layout=boardLayout(settings),svg=boardSurface(settings,layout);
  assert.equal(boardImage(settings),`./assets/backgrounds/${theme.id}.webp`);assert.equal((svg.match(/class="play-cell"/g)||[]).length,board*24);assert.equal((svg.match(/<image /g)||[]).length,1);
  for(const cell of layout.cells)assert.ok(svg.includes(`data-cell="${cell.id}"`));
 }
 await assert.rejects(readdir(new URL('boards/',assets)),{code:'ENOENT'});
});
test('los ocho mapas exportados reproducen todos los caminos del servidor y las coordenadas de la imagen',async()=>{
 for(const board of [3,4,5,6])for(const counterclockwise of [true,false]){
  const settings={board,counterclockwise,pieces:8},map=JSON.parse(await readFile(new URL(`maps/${board}-${counterclockwise?'ccw':'cw'}.json`,assets),'utf8')),layout=boardLayout(settings),model={settings};
  assert.equal(map.version,2);assert.equal(map.routes.length,board);
  for(const goal of layout.goals)for(const vertex of goal.vertices)assert.ok(vertex.x>=0&&vertex.x<=1000&&vertex.y>=0&&vertex.y<=1000,'Las metas quedan dentro del tablero');
  for(const route of map.routes){assert.equal(route.cells.length,goal(model)+1);for(let step=0;step<=goal(model);step++){const id=cellAt(model,{seat:route.seat,index:0},step);assert.equal(route.cells[step],id);assert.deepEqual(map.points[id],layout.points.get(id));}}
  for(const cell of map.cells.filter(c=>!c.lane))assert.equal(cell.safe,safeCell(cell.id,model));
  for(let pieces=1;pieces<=8;pieces++)for(const [id,p] of boardLayout({...settings,pieces}).points)if(id.startsWith('h'))assert.deepEqual(map.homeLayouts[pieces][id],p);
 }
});


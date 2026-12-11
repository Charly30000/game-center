import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {BOARD} from '../public/board-data.js';
import {GUARD_CENTER,GUARD_SLOTS,GUARD_TILE,guardVisitPosition,guardVisitRoute,plot} from '../public/tv-space.js';
import {TOKEN_COLORS,TOKEN_MODELS,TOKEN_NAMES} from '../public/tokens.js';
import {actionArtwork} from '../public/action-artwork.js';

const assets=new URL('../public/assets/city/',import.meta.url);
async function model(name){
  const data=gunzipSync(await readFile(new URL(name+'.glb.gz',assets)));
  assert.equal(data.toString('ascii',0,4),'glTF');
  assert.equal(data.readUInt32LE(8),data.length);
  return JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
}
test('la maqueta contiene las 40 cartelas y los retratos corresponden a todos los solares y fichas',async()=>{
  const city=await model('harbor');
  const labels=city.meshes.find(mesh=>mesh.name==='Cuarenta parcelas');
  assert(labels,'Falta el borde rotulado');
  assert.equal(city.accessors[labels.primitives[0].indices].count,BOARD.length*6);
  const material=city.materials[labels.primitives[0].material];
  const texture=city.textures[material.pbrMetallicRoughness.baseColorTexture.index];
  assert(Number.isInteger(city.images[texture.source].bufferView));
  const stops=new Set();
  for(const tile of BOARD){
    assert(city.nodes.some(node=>node.name==='solar_'+String(tile.id).padStart(2,'0')));
    stops.add(plot(tile).stop.join(','));
  }
  assert.equal(stops.size,BOARD.length);
  assert.equal(TOKEN_NAMES.length,20);
  assert.equal(new Set(TOKEN_NAMES).size,TOKEN_NAMES.length);
  assert.equal(new Set(TOKEN_COLORS).size,TOKEN_NAMES.length);
  assert.equal(new Set(TOKEN_MODELS).size,TOKEN_NAMES.length);
  const accessories=['die','house','hotel'];
  const modelFiles=await readdir(new URL('pieces/',assets));
  assert.deepEqual(modelFiles.filter(file=>file.endsWith('.glb.gz')).sort(),
    [...TOKEN_MODELS,...accessories].map(name=>name+'.glb.gz').sort());
  await Promise.all(TOKEN_NAMES.map(async(name,i)=>{
    const key=TOKEN_MODELS[i];
    assert.match(key,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    const piece=await model('pieces/'+key);
    assert.deepEqual(piece.nodes.map(node=>node.name),[key],name);
    assert.equal(piece.meshes.length,1);
    const position=piece.meshes[piece.nodes[0].mesh].primitives[0].attributes.POSITION;
    const {min,max}=piece.accessors[position];
    assert.equal(min[1],0);
    assert(max[1]>.6&&max[1]<1.4);
  }));
  await Promise.all(accessories.map(async name=>{
    const accessory=await model('pieces/'+name);
    assert.deepEqual(accessory.nodes.map(node=>node.name),[name]);
    assert.equal(accessory.meshes.length,1);
  }));
  const files=['map','overview',...BOARD.map(t=>'tiles/'+t.id),...TOKEN_NAMES.map((_,i)=>'tokens/'+i)];
  for(const file of files){
    const image=await readFile(new URL(file+'.webp',assets));
    assert.equal(image.toString('ascii',8,12),'WEBP',file);
  }
});

test('cinco mallas de obras incluyen una geometría distinta por cada cantidad de casas y hotel',async()=>{
  const buildings=await model('developments');
  const levels=[1,2,3,4,'hotel'].map(level=>{
    const node=buildings.nodes.find(node=>node.name==='development-'+level);
    assert(node);
    return buildings.accessors[buildings.meshes[node.mesh].primitives[0].indices].count;
  });
  for(let i=1;i<4;i++)assert(levels[i]>levels[i-1]);
  assert(!levels.slice(0,4).includes(levels.at(-1)));
});

test('la celda de guardia exportada incluye zócalo, barrotes y cerrojo',async()=>{
  const cell=await model('guard-cell');
  for(const name of ['Zócalo de piedra','Barrotes y puerta','Remates y cerrojo'])assert(cell.nodes.some(node=>node.name===name));
  const bars=cell.meshes.find(mesh=>mesh.name==='Barrotes y puerta');
  assert(cell.accessors[bars.primitives[0].indices].count>1000);
});

test('las visitas a la Guardia tienen posiciones reservadas y rodean la celda',async()=>{
  const cell=await model('guard-cell');
  const base=cell.meshes.find(mesh=>mesh.name==='Zócalo de piedra');
  const {min,max}=cell.accessors[base.primitives[0].attributes.POSITION];
  const [x,z]=GUARD_CENTER;
  const margin=.48;
  const positions=new Set();
  const {maxPlayers}=JSON.parse(await readFile(new URL('../game.json',import.meta.url)));
  assert.equal(GUARD_SLOTS,maxPlayers);
  for(let slot=0;slot<GUARD_SLOTS;slot++){
    const stop=guardVisitPosition(slot);
    assert(stop[1]>z+max[2]+margin);
    positions.add(stop.join(','));
    for(const neighbor of [GUARD_TILE-1,GUARD_TILE+1]){
      const route=[plot(BOARD[neighbor]).stop,...guardVisitRoute(neighbor,slot)];
      assert.deepEqual(route.at(-1),stop);
      for(let i=1;i<route.length;i++){
        const [ax,az]=route[i-1],[bx,bz]=route[i];
        for(let step=0;step<=20;step++){
          const visitX=ax+(bx-ax)*step/20,visitZ=az+(bz-az)*step/20;
          assert(visitX<x+min[0]-margin||visitX>x+max[0]+margin||visitZ<z+min[2]-margin||visitZ>z+max[2]+margin);
        }
      }
    }
  }
  assert.equal(positions.size,GUARD_SLOTS);
});

test('el cartel hipotecario cabe en un solar y usa una sola malla con colores',async()=>{
  const sign=await model('mortgage-sign');
  const node=sign.nodes.find(node=>node.name==='mortgage-sign');
  assert(node);
  const primitives=sign.meshes[node.mesh].primitives;
  assert.equal(primitives.length,1);
  const {POSITION,COLOR_0}=primitives[0].attributes;
  const {min,max,count}=sign.accessors[POSITION];
  assert.equal(sign.accessors[COLOR_0].count,count);
  assert(max[0]-min[0]<3);
  assert(max[1]-min[1]<1);
  assert(max[2]-min[2]<1.1);
});

test('cada tarjeta de acción identifica una ilustración WebP disponible',async()=>{
  const actions=['buy','sell','mortgage','redeem','build','trade-open','auction','cash','payment','bankrupt','card','roll'];
  const urls=actions.map(type=>actionArtwork(type));
  assert.equal(new Set(urls).size,actions.length);
  for(const url of urls){
    const image=await readFile(new URL('../public/'+url,import.meta.url));
    assert.equal(image.toString('ascii',8,12),'WEBP',url);
  }
});

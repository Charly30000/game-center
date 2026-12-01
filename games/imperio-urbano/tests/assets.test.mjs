import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {BOARD} from '../public/board-data.js';
import {TOKEN_NAMES,plot} from '../public/tv-space.js';
import {actionArtwork} from '../public/tv-presentation.js';

const assets=new URL('../public/assets/city/',import.meta.url);
async function model(name){
  const data=gunzipSync(await readFile(new URL(name+'.glb.gz',assets)));
  assert.equal(data.toString('ascii',0,4),'glTF');
  assert.equal(data.readUInt32LE(8),data.length);
  return JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
}
test('la maqueta contiene las 40 cartelas y los retratos corresponden a todos los solares y fichas',async()=>{
  const [city,kit]=await Promise.all([model('harbor'),model('pieces')]);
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
  for(const [i] of TOKEN_NAMES.entries())assert(kit.nodes.some(node=>node.name==='token_'+i));
  for(const name of ['die','house','hotel'])assert(kit.nodes.some(node=>node.name===name));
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

test('cada tarjeta de acción de TV identifica una ilustración WebP disponible',async()=>{
  const actions=['buy','sell','mortgage','redeem','build','trade-open','auction','cash','payment','bankrupt','card','roll'];
  const urls=actions.map(type=>actionArtwork(type));
  assert.equal(new Set(urls).size,actions.length);
  for(const url of urls){
    const image=await readFile(new URL('../public/'+url,import.meta.url));
    assert.equal(image.toString('ascii',8,12),'WEBP',url);
  }
});

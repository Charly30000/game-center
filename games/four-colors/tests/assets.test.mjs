import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createDeck} from '../domain/cards.mjs';

test('las 54 caras y el reverso tienen SVG, PNG 2D y 3D y GLB independientes',async()=>{
  const faces=[...new Set(createDeck().map(card=>card.face)),'back'];
  for(const face of faces){
    for(const mode of ['2d','3d']){
      const png=await readFile(new URL(`../public/assets/cards/${mode}/${face}.png`,import.meta.url));
      assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),256);assert.equal(png.readUInt32BE(20),384);
    }
    const svg=await readFile(new URL(`../public/assets/cards/svg/${face}.svg`,import.meta.url),'utf8');assert.ok(svg.includes('<svg'));
    const bytes=await readFile(new URL(`../public/assets/models/${face}.glb`,import.meta.url));assert.equal(bytes.subarray(0,4).toString(),'glTF');assert.equal(bytes.readUInt32LE(4),2);
    const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
    assert.ok(gltf.meshes.length>=6);assert.ok(!gltf.nodes.some(node=>node.name==='Cube'),'No incluye objetos de la escena del usuario');
    assert.ok(!gltf.images?.some(image=>image.uri&&!image.uri.startsWith('data:')),'Sin texturas externas');
  }
  assert.equal((await readdir(new URL('../public/assets/models/',import.meta.url))).length,55);
});

function accessorBytes(gltf,binary,index){
  const accessor=gltf.accessors[index],view=gltf.bufferViews[accessor.bufferView];
  const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[accessor.type],bytes={5121:1,5123:2,5125:4,5126:4}[accessor.componentType];
  const width=components*bytes,stride=view.byteStride||width,start=(view.byteOffset||0)+(accessor.byteOffset||0);
  return Buffer.concat(Array.from({length:accessor.count},(_,i)=>binary.subarray(start+i*stride,start+i*stride+width)));
}

test('las esquinas de bloqueo y sentido reutilizan exactamente la geometría central en los cuatro colores',async()=>{
  for(const color of ['red','yellow','green','blue'])for(const value of ['skip','reverse']){
    const face=`${color}-${value}`,svg=await readFile(new URL(`../public/assets/cards/svg/${face}.svg`,import.meta.url),'utf8');
    assert.equal((svg.match(new RegExp(`href="#fc-${value}"`,'g'))||[]).length,3,'Centro y dos esquinas referencian el mismo símbolo SVG');
    assert.equal((svg.match(/data-symbol-role="corner"/g)||[]).length,2);assert.ok(!svg.includes('<text'),'Las acciones no usan X ni <> como sustitutos');
    const bytes=await readFile(new URL(`../public/assets/models/${face}.glb`,import.meta.url)),jsonSize=bytes.readUInt32LE(12);
    const gltf=JSON.parse(bytes.subarray(20,20+jsonSize).toString()),binary=bytes.subarray(28+jsonSize);
    assert.ok(!gltf.nodes.some(node=>node.name?.startsWith('FC indice')));
    const center=gltf.nodes.filter(node=>node.extras?.fc_symbol_role==='center'),corners=gltf.nodes.filter(node=>node.extras?.fc_symbol_role==='corner');
    assert.equal(center.length,2);assert.equal(corners.length,4);
    for(const corner of ['upper','lower']){
      const parts=corners.filter(node=>node.extras.fc_corner===corner);assert.equal(parts.length,2);
      for(const node of parts){
        assert.equal(node.extras.fc_action,value);assert.ok(node.scale.every(scale=>Math.abs(scale-.3)<1e-6));
        assert.ok(Math.abs(node.translation[0]-(corner==='upper'?-.64:.64))<1e-6);
        assert.ok(Math.abs(node.translation[2]-(corner==='upper'?-1.17:1.17))<1e-6);
        assert.ok(Math.abs(node.translation[1]-.0385)<1e-6);
        if(corner==='lower')assert.ok(Math.abs(Math.abs(node.rotation[1])-1)<1e-6,'La esquina inferior gira media vuelta');
        const original=center.find(item=>item.extras.fc_symbol_part===node.extras.fc_symbol_part);assert.ok(original);
        const reference=gltf.meshes[original.mesh].primitives,copy=gltf.meshes[node.mesh].primitives;assert.equal(copy.length,reference.length);
        for(let i=0;i<copy.length;i++){
          assert.deepEqual(accessorBytes(gltf,binary,copy[i].attributes.POSITION),accessorBytes(gltf,binary,reference[i].attributes.POSITION),'Mismos vértices que el centro');
          assert.deepEqual(accessorBytes(gltf,binary,copy[i].indices),accessorBytes(gltf,binary,reference[i].indices),'Mismas caras que el centro');
        }
      }
    }
  }
});

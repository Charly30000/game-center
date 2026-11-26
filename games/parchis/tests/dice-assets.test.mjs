import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {themes} from '../public/board-assets.js';
test('cinco dados GLB originales de Blender, compactos y sin objetos de otra escena',async()=>{
  const hashes=new Set();
  for(const theme of themes){
    const bytes=await readFile(new URL(`../public/assets/dice/${theme.id}.glb`,import.meta.url));assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(4),2);assert.ok(bytes.length<210000);
    const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));assert.match(gltf.asset.generator,/Blender/);assert.equal(gltf.scenes.length,1);assert.equal(gltf.meshes.length,1);assert.equal(gltf.nodes.filter(n=>n.mesh!==undefined).length,1);assert.equal(gltf.nodes.find(n=>n.mesh!==undefined).extras.theme,theme.id);
    assert.equal(gltf.materials.length,3);for(const accessor of gltf.accessors.filter(a=>a.type==='VEC3'&&a.min&&a.max)){assert.ok(accessor.min.every(n=>n>=-1.1));assert.ok(accessor.max.every(n=>n<=1.1));}
    hashes.add(createHash('sha256').update(bytes).digest('hex'));
  }assert.equal(hashes.size,5);
});

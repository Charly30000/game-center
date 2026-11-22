import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {FOUR_COLORS_AUDIO} from '../public/audio-assets.js';

test('17 WAV publicados, íntegros, con procedencia y distintos de los audios de Bingo y Dominó',async()=>{
  const root=new URL('../public/assets/audio/',import.meta.url),manifest=JSON.parse(await readFile(new URL('manifest.json',root),'utf8'));
  const otherHashes=new Set();
  for(const game of ['bingo','domino']){
    const folder=new URL(`../../${game}/public/assets/audio/`,import.meta.url);
    for(const file of await readdir(folder))if(file.endsWith('.wav'))otherHashes.add(createHash('sha256').update(await readFile(new URL(file,folder))).digest('hex'));
  }
  assert.equal(manifest.files.length,17);assert.equal(new Set(manifest.files.map(item=>item.sha256)).size,17);
  assert.deepEqual(manifest.files.map(item=>item.file).sort(),Object.values(FOUR_COLORS_AUDIO).sort());
  for(const entry of manifest.files){
    const data=await readFile(new URL(entry.file,root)),hash=createHash('sha256').update(data).digest('hex');
    assert.equal(hash,entry.sha256);assert.ok(!otherHashes.has(hash),entry.file);
    assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WAVE');
    assert.equal(data.readUInt16LE(20),1);assert.equal(data.readUInt16LE(22),1);assert.equal(data.readUInt32LE(24),24000);assert.equal(data.readUInt16LE(34),16);
    assert.equal(data.readUInt32LE(40),data.length-44);assert.ok(entry.duration>0&&entry.duration<(['victory','finished'].includes(entry.kind)?12:1.2));
    assert.ok(['CC0-1.0','original-project-asset'].includes(entry.license));assert.ok(entry.author&&entry.source);
  }
  assert.equal(manifest.files.filter(item=>item.license==='CC0-1.0').length,10);
  assert.deepEqual((await readdir(root)).filter(file=>file.endsWith('.wav')).sort(),Object.values(FOUR_COLORS_AUDIO).sort());
});

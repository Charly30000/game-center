import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {defaults,updateSettings} from '../domain/settings.mjs';
import {createMatch} from '../domain/engine.mjs';
import {GameHub} from '../domain/hub.mjs';

test('las condiciones de finalización son excluyentes y cambiar una ajusta su alternativa',()=>{
  assert.equal(defaults.finishFirst,true);assert.equal(defaults.finishLast,false);
  for(const current of [{...defaults},{...defaults,finishFirst:false,finishLast:true}]){
    for(const key of ['finishFirst','finishLast'])for(const value of [true,false]){
      const next=updateSettings(current,{[key]:value});assert.equal(next[key],value);assert.notEqual(next.finishFirst,next.finishLast);assert.notEqual(current.finishFirst,current.finishLast);
    }
    for(const value of [true,false]){assert.throws(()=>updateSettings(current,{finishFirst:value,finishLast:value}),/una sola condición/);assert.throws(()=>createMatch([],{...current,finishFirst:value,finishLast:value},0),/una sola condición/);}
    for(const finishFirst of [true,false])assert.equal(updateSettings(current,{finishFirst,finishLast:!finishFirst}).finishFirst,finishFirst);
  }
});
test('dos TV reciben el cambio atómico y las solicitudes inválidas no alteran la sala',async()=>{
  const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8')),hub=new GameHub(config),roomId=[...hub.rooms.keys()][0];
  hub.connect('tv1',{role:'tv',roomId});hub.connect('tv2',{role:'tv',roomId});
  const change=payload=>hub.action('tv1','settings',{roundId:hub.view('tv1').roundId,...payload});
  change({finishFirst:false,finishLast:true});assert.equal(hub.view('tv2').settings.finishFirst,false);assert.equal(hub.view('tv2').settings.finishLast,true);
  const before=structuredClone(hub.view('tv1').settings);
  for(const value of [true,false]){assert.throws(()=>change({finishFirst:value,finishLast:value}),/una sola condición/);assert.deepEqual(hub.view('tv1').settings,before);}
  change({finishFirst:true});assert.equal(hub.view('tv2').settings.finishFirst,true);assert.equal(hub.view('tv2').settings.finishLast,false);
});

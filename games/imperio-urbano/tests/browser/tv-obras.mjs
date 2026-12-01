import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {openFixture} from './fixture.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const output=(process.env.CAPTURES||'/captures')+'/tv-obras';
await mkdir(output,{recursive:true});
const fixture=await openFixture();
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(fixture.url);
  await page.evaluate(async url=>{
    const {createCity}=await import(url+'tv-scene.js');
    const host=document.createElement('div');
    host.style.cssText='position:fixed;inset:0;z-index:300;background:#9bbab0;';
    document.body.append(host);
    window.obrasCues=[];
    const scene=await createCity(host,{
      onLoss(){throw Error('Se perdió WebGL');},
      onCue:event=>window.obrasCues.push([event?.type??null,performance.now()]),
      isCancelled:()=>false,
    });
    host.querySelector('canvas').style.cssText='width:100%;height:100%;display:block;';
    const game={
      players:[{id:'a',token:0,name:'Marina',position:0},
               {id:'b',token:4,name:'Nicolás',position:0}],
      turnId:'a',phase:'end',events:[],
      deeds:{1:{owner:'a',level:1},3:{owner:'a',level:2},5:{owner:'b',level:0,mortgaged:true},
        6:{owner:'b',level:3},8:{owner:'a',level:4},9:{owner:'a',level:5}},
    };
    window.obrasGame=game;
    const {planMotion}=await import(url+'motion-timeline.js');
    window.obrasUpdate=()=>{
      game.motion=planMotion(game.events.slice(-1),Date.now());
      scene.update(game);
    };
    scene.update(game,true);
  },fixture.url);
  await page.waitForFunction(()=>document.querySelector('canvas')?.dataset.fps!==undefined);
  await page.screenshot({path:output+'/propietarios.png'});

  for(const [seq,from,to,type] of [[1,1,2,'build'],[2,2,1,'sell'],[3,4,5,'build']]){
    await page.evaluate(({seq,from,to,type})=>{
      const id=seq===3?8:1;
      const game=window.obrasGame;
      game.deeds[id].level=to;
      game.events.push({type,seq,actor:'a',tile:id,developments:[{tile:id,from,to}]});
      window.obrasUpdate();
    },{seq,from,to,type});
    await page.waitForFunction(event=>window.obrasCues.at(-1)?.[0]===event,type);
    await page.locator('canvas[data-works="'+(to===5?'hotel':type)+'"]').waitFor();
    await page.waitForFunction(elapsed=>performance.now()-window.obrasCues.at(-1)[1]>elapsed,to===5?2200:1300);
    await page.screenshot({path:output+'/obra-'+seq+'.png'});
    await page.waitForFunction(()=>window.obrasCues.at(-1)?.[0]===null);
    const duration=await page.evaluate(()=>window.obrasCues.at(-1)[1]-window.obrasCues.at(-2)[1]);
    assert(duration>=2600);
  }
  const moved=await page.evaluate(()=>{
    const game=window.obrasGame;
    game.players[0].position=10;
    game.events.push({type:'move',seq:4,actor:'a',from:0,to:10,tile:10,steps:10});
    window.obrasUpdate();
    return game.motion.clips[0].at;
  });
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.motionTile==='1');
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.motionTile==='5');
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.motionTile===undefined);
  assert((await page.evaluate(()=>Date.now()))-moved>=4400);
  await page.evaluate(()=>{
    const game=window.obrasGame;
    game.dice=[6,3];
    game.events.push({type:'roll',seq:5,actor:'a',tile:10,dice:game.dice});
    window.obrasUpdate();
  });
  const dice=page.locator('canvas[data-dice-values="6,3"]');
  await dice.waitFor();
  await page.waitForTimeout(600);
  await dice.waitFor();
  await page.screenshot({path:output+'/dados-en-la-plaza.png'});
  await page.evaluate(()=>{
    const game=window.obrasGame;
    game.players[1].position=10;
    game.players[0].jailed=true;
    game.events.push({type:'jail',seq:6,actor:'a',from:30,to:10,tile:10});
    window.obrasUpdate();
  });
  const detained=page.locator('canvas[data-guard-occupants="1"]');
  await detained.waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({path:output+'/celda-de-guardia.png'});
  await page.evaluate(()=>{
    const game=window.obrasGame;
    game.players[0].jailed=false;
    game.events.push({type:'release',seq:7,actor:'a',tile:10});
    window.obrasUpdate();
  });
  await page.locator('canvas[data-guard-occupants="0"]').waitFor();
  for(const [seq,type,level] of [[8,'build',3],[9,'sell',2]]){
    await page.evaluate(({seq,type,level})=>{
      const game=window.obrasGame;
      const developments=[1,3].map(tile=>{
        const from=game.deeds[tile].level;
        game.deeds[tile].level=level;
        return {tile,from,to:level};
      }).filter(change=>change.from!==change.to);
      game.events.push({type,seq,actor:'a',tile:1,developments});
      window.obrasUpdate();
    },{seq,type,level});
    const sites=page.locator(`canvas[data-works="${type}"][data-work-sites="2"]`);
    await sites.waitFor();
    await page.waitForTimeout(1500);
    await page.screenshot({path:output+'/barrio-'+type+'.png'});
    await sites.waitFor({state:'detached'});
  }
  assert.deepEqual(errors,[]);
  console.log('TV 3D: placas de propiedad, cinco niveles, cámara de obras y desplazamiento lento verificados.');
}finally{
  await browser.close();
  await fixture.close();
}

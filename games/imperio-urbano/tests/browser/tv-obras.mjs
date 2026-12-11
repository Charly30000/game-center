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
  const errors=[],pieces=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{
    const file=new URL(request.url()).pathname.match(/\/city\/pieces\/([^/]+\.glb\.gz)$/);
    if(file)pieces.push(file[1]);
  });
  await page.goto(fixture.url);
  const effects=await page.evaluate(async url=>{
    const [{Group},{createWorks}]=await Promise.all([import('three'),import(url+'tv-works.js')]);
    const world=new Group(),kit=new Group();
    for(const name of ['development-4','development-hotel']){
      const model=new Group();
      model.name=name;
      kit.add(model);
    }
    const lots=[0,1,2].map(id=>({id,development:[id*3,0],along:[1,0]}));
    const works=createWorks(world,kit,lots);
    const changes=works.start({developments:lots.map(({id})=>({tile:id,from:4,to:5}))});
    works.step(changes,.6);
    const active=changes.map(({effect})=>({
      x:effect.position.x,
      dust:effect.children[0].visible,
      ring:effect.children[2].visible,
    }));
    works.finish(changes);
    return {active,finished:changes.every(({effect})=>!effect.visible)};
  },fixture.url);
  assert.deepEqual(effects,{active:[0,3,6].map(x=>({x,dust:true,ring:true})),finished:true});
  await page.evaluate(async url=>{
    const {createCity}=await import(url+'tv-scene.js');
    const {mountFinancialPresentation}=await import(url+'financial-presentation.js');
    const {Scene}=await import('three');
    Scene.prototype.onBeforeRender=(_,scene,camera)=>{window.obrasView={scene,camera};};
    const host=document.createElement('div');
    host.style.cssText='position:fixed;inset:0;z-index:300;background:#9bbab0;';
    document.body.append(host);
    window.obrasCues=[];
    const game={
      players:[{id:'a',token:18,name:'Marina',position:0},
               {id:'b',token:19,name:'Nicolás',position:0}],
      turnId:'a',phase:'end',events:[],
      deeds:{1:{owner:'a',level:1},3:{owner:'a',level:2},5:{owner:'b',level:0,mortgaged:true},
        6:{owner:'b',level:3},8:{owner:'a',level:4},9:{owner:'a',level:5}},
    };
    const scene=await createCity(host,{
      tokens:game.players.map(({token})=>token),
      onLoss(){throw Error('Se perdió WebGL');},
      onCue:event=>window.obrasCues.push([event?.type??null,performance.now()]),
      isCancelled:()=>false,
    });
    host.querySelector('canvas').style.cssText='width:100%;height:100%;display:block;';
    window.obrasGame=game;
    const {planMotion}=await import(url+'motion-timeline.js');
    window.obrasUpdate=()=>{
      game.motion=planMotion(game.events.slice(-1),Date.now());
      scene.update(game);
    };
    const finance=mountFinancialPresentation({stage:host,rows:host,sceneVisible:()=>true});
    window.obrasNotice=()=>{
      window.obrasUpdate();
      finance.update(game);
    };
    scene.update(game,true);
  },fixture.url);
  assert.deepEqual(pieces.sort(),['die.glb.gz','molino.glb.gz','quiosco.glb.gz']);
  await page.waitForFunction(()=>document.querySelector('canvas')?.dataset.fps!==undefined);
  await page.locator('canvas[data-mortgage-signs="1"]').waitFor();
  await page.screenshot({path:output+'/propietarios.png'});
  await page.evaluate(()=>{
    const game=window.obrasGame;
    game.deeds[5].mortgaged=false;
    for(const id of [12,13])game.deeds[id]={owner:'b',level:0,mortgaged:true};
    window.obrasUpdate();
  });
  await page.locator('canvas[data-mortgage-signs="2"]').waitFor();
  await page.evaluate(()=>{
    for(const id of [12,13])window.obrasGame.deeds[id].mortgaged=false;
    window.obrasUpdate();
  });
  await page.locator('canvas[data-mortgage-signs="0"]').waitFor();

  async function checkWorkNotice(name){
    const notice=page.getByRole('dialog',{name,exact:true});
    await notice.waitFor();
    assert(await notice.evaluate(dialog=>dialog.classList.contains('is-works')&&!dialog.matches(':modal')));
    assert((await notice.boundingBox()).y<24);
    return notice;
  }

  for(const [seq,from,to,type] of [[1,1,2,'build'],[2,2,1,'sell'],[3,4,5,'build']]){
    await page.evaluate(({seq,from,to,type})=>{
      const id=seq===3?8:1;
      const game=window.obrasGame;
      game.deeds[id].level=to;
      game.events.push({type,seq,actor:'a',tile:id,developments:[{tile:id,from,to}]});
      if(type==='sell')window.obrasNotice();else window.obrasUpdate();
    },{seq,from,to,type});
    const notice=type==='sell'?await checkWorkNotice('Venta de construcciones'):null;
    await page.waitForFunction(event=>window.obrasCues.at(-1)?.[0]===event,type);
    await page.locator('canvas[data-works="'+(to===5?'hotel':type)+'"]').waitFor();
    await page.waitForFunction(elapsed=>performance.now()-window.obrasCues.at(-1)[1]>elapsed,to===5?2200:1300);
    await page.screenshot({path:output+'/obra-'+seq+'.png'});
    await page.waitForFunction(()=>window.obrasCues.at(-1)?.[0]===null);
    const duration=await page.evaluate(()=>window.obrasCues.at(-1)[1]-window.obrasCues.at(-2)[1]);
    assert(duration>=2600);
    await notice?.waitFor({state:'hidden'});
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
    game.players[1].position=9;
    game.players[0].jailed=true;
    game.events.push({type:'jail',seq:6,actor:'a',from:30,to:10,tile:10});
    window.obrasUpdate();
  });
  const detained=page.locator('canvas[data-guard-occupants="1"]');
  await detained.waitFor();
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.motionTile===undefined);
  await page.evaluate(()=>{
    const game=window.obrasGame;
    game.turnId='b';
    game.players[1].position=10;
    game.events.push({type:'move',seq:7,actor:'b',from:9,to:10,tile:10,steps:1});
    window.obrasUpdate();
  });
  const bothInView=async url=>{
    const {Vector3}=await import('three');
    const {guardVisitPosition}=await import(url+'tv-space.js');
    const {scene,camera}=window.obrasView;
    const prisoner=scene.getObjectByName('quiosco'),visitor=scene.getObjectByName('molino');
    if(!prisoner?.visible||!visitor?.visible||prisoner.scale.x!==.64||visitor.scale.x!==.86)return false;
    const [x,z]=guardVisitPosition(1);
    if(Math.hypot(visitor.position.x-x,visitor.position.z-z)>.02)return false;
    return [prisoner,visitor].every(model=>{
      const point=model.getWorldPosition(new Vector3()).add(new Vector3(0,.35,0)).project(camera);
      return Math.abs(point.x)<.9&&Math.abs(point.y)<.9&&Math.abs(point.z)<1;
    });
  };
  await detained.waitFor();
  await page.waitForFunction(bothInView,fixture.url);
  await page.screenshot({path:output+'/celda-de-guardia.png'});
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(bothInView,fixture.url);
  await page.setViewportSize({width:1120,height:680});
  await page.evaluate(()=>{
    const game=window.obrasGame;
    game.players[0].jailed=false;
    game.events.push({type:'release',seq:8,actor:'a',tile:10});
    window.obrasUpdate();
  });
  await page.locator('canvas[data-guard-occupants="0"]').waitFor();
  for(const [seq,type,level] of [[9,'build',3],[10,'sell',2]]){
    await page.evaluate(({seq,type,level})=>{
      const game=window.obrasGame;
      const developments=[1,3].map(tile=>{
        const from=game.deeds[tile].level;
        game.deeds[tile].level=level;
        return {tile,from,to:level};
      }).filter(change=>change.from!==change.to);
      game.events.push({type,seq,actor:'a',tile:1,developments});
      if(type==='sell')window.obrasNotice();else window.obrasUpdate();
    },{seq,type,level});
    const notice=type==='sell'?await checkWorkNotice('Venta de construcciones'):null;
    const sites=page.locator(`canvas[data-works="${type}"][data-work-sites="2"]`);
    await sites.waitFor();
    await page.waitForTimeout(1500);
    await page.screenshot({path:output+'/barrio-'+type+'.png'});
    await sites.waitFor({state:'detached'});
    await notice?.waitFor({state:'hidden'});
  }
  await page.evaluate(()=>{
    const game=window.obrasGame;
    game.deeds[5].mortgaged=true;
    game.events.push({type:'mortgage',seq:11,actor:'b',tile:5,amount:100,text:'Hipoteca en Estación del Sur.'});
    window.obrasNotice();
  });
  const notice=await checkWorkNotice('Hipoteca');
  await page.waitForFunction(()=>{
    const sign=window.obrasView.scene.getObjectByName('mortgage-sign-motion');
    return sign.visible&&sign.position.y>1.3;
  });
  assert.equal(await page.locator('canvas').getAttribute('data-mortgage-signs'),'0');
  await page.locator('canvas[data-mortgage-signs="1"]').waitFor();
  assert.equal(await page.evaluate(()=>window.obrasView.scene.getObjectByName('mortgage-sign-motion').visible),false);
  await notice.waitFor({state:'hidden'});
  await page.evaluate(()=>{
    const game=window.obrasGame;
    game.deeds[5].mortgaged=false;
    game.events.push({type:'redeem',seq:12,actor:'b',tile:5,amount:-110,text:'Cancelación de hipoteca en Estación del Sur.'});
    window.obrasNotice();
  });
  const redemption=await checkWorkNotice('Cancelación de hipoteca');
  await page.waitForFunction(()=>{
    const sign=window.obrasView.scene.getObjectByName('mortgage-sign-motion');
    return sign.visible&&sign.position.y>1.3;
  });
  await redemption.waitFor({state:'hidden'});
  assert.equal(await page.locator('canvas').getAttribute('data-mortgage-signs'),'0');
  assert.equal(await page.evaluate(()=>window.obrasView.scene.getObjectByName('mortgage-sign-motion').visible),false);
  assert.deepEqual(errors,[]);
  console.log('TV 3D: placas de propiedad, cinco niveles, cámara de obras y desplazamiento lento verificados.');
}finally{
  await browser.close();
  await fixture.close();
}

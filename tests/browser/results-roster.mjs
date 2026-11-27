// Comprueba las vistas reales y dos copias generadas sin conectar a partidas activas.
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateGame} from '../../scripts/game-scaffold.mjs';
import {serveFile} from '../../server/static.mjs';
import {resultLimits} from '../fixtures/results-roster.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const output='/artifacts/results-roster',root=await mkdtemp(join(tmpdir(),'gamecenter-results-'));
const games=new Map(),report=[],errors=[];
await mkdir(output,{recursive:true});await mkdir(join(root,'games'));await mkdir(join(root,'server'));await writeFile(join(root,'server/games.json'),'[]');
for(const id of ['bingo','domino','four-colors','parchis']){
  const config=id==='bingo'?{avatars:['./assets/avatars/0.webp']}:JSON.parse(await readFile(`games/${id}/game.json`,'utf8'));
  games.set(id,{directory:`games/${id}/public`,config,kind:id});
}
for(const rooms of [false,true]){
  const id=rooms?'template-rooms':'template-single',generated=await generateGame({root,id,name:'Prueba de resultados',rooms,avatars:'own'});
  games.set(id,{directory:join(generated.directory,'public'),config:generated.config,kind:'template'});
}
const server=http.createServer((request,response)=>{
  const path=new URL(request.url,'http://qa').pathname,match=path.match(/^\/games\/([^/]+)\/(.*)$/),game=match&&games.get(match[1]);
  if(game)return serveFile(response,game.directory,match[2]||'index.html');
  if(path==='/fixtures/results-roster.mjs')return serveFile(response,'tests/fixtures','results-roster.mjs');
  if(path.startsWith('/shared/'))return serveFile(response,'public/shared',path.slice(8));
  if(path.startsWith('/fonts/fredoka/'))return serveFile(response,'/node_modules/@fontsource/fredoka/files',path.slice(15));
  if(path.startsWith('/fonts/space-mono/'))return serveFile(response,'/node_modules/@fontsource/space-mono/files',path.slice(18));
  response.writeHead(204).end();
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({args:['--no-sandbox']});
try{
  for(const [id,{kind,config}]of games){
    const page=await browser.newPage();page.on('pageerror',error=>errors.push(`${id}: ${error.message}`));
    await page.route('**/app.js',route=>route.fulfill({contentType:'application/javascript',body:''}));
    await page.goto(`http://127.0.0.1:${server.address().port}/games/${id}/`);
    for(const role of ['tv','player'])for(const [width,height]of [[320,568],[390,844],[568,320],[844,390],[1280,720],[1920,1080]]){
      await page.setViewportSize({width,height});
      await page.evaluate(async({kind,config,count,role})=>{
        const {resultState}=await import('/fixtures/results-roster.mjs'),state=resultState(kind,{count,role,effects:kind==='bingo'&&role==='tv'});
        const app=document.querySelector('#app');app.dataset.screen='results';
        if(kind==='bingo')app.innerHTML=(await import('./views.js')).resultsScreen(state);
        else if(kind==='domino'){
          const {resultsContent}=await import('./results.js');
          const {escape}=await import('/games/bingo/views.js');
          app.innerHTML=resultsContent(state,{escape,image:index=>`<img class="avatar" src="${config.avatars[index]}" alt="">`,button:(action,label)=>`<button data-action="${action}">${label}</button>`});
        }else app.innerHTML=(await import('./views.js')).createViews(config).results(state);
        await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      },{kind,config,count:resultLimits[kind],role});
      const cards=page.locator(kind==='bingo'?'.results-cards .player-card':'.result-players .player-card');
      assert.equal(await cards.count(),resultLimits[kind],`${id}: participantes`);
      assert.equal(await page.locator('.winner-card').count(),1,`${id}: ganador actual`);
      assert.equal(await page.getByText('Espectador anterior',{exact:true}).count(),0);
      const geometry=await page.evaluate(()=>{
        const list=document.querySelector('.results-cards .scroll-region,.result-players'),actions=document.querySelector('.results-actions');
        const r=list.getBoundingClientRect(),a=actions.getBoundingClientRect();
        return {list:{top:r.top,bottom:r.bottom,height:r.height,left:r.left,right:r.right},actions:{top:a.top,bottom:a.bottom},width:innerWidth,height:innerHeight,pageWidth:document.documentElement.scrollWidth,pageHeight:document.documentElement.scrollHeight};
      });
      assert.ok(geometry.list.height>0&&geometry.list.top>=0&&geometry.list.bottom<=geometry.actions.top+1,`${id} ${role} ${width}×${height}: ${JSON.stringify(geometry)}`);
      assert.ok(geometry.actions.bottom<=height+1&&geometry.pageWidth<=width+1&&geometry.pageHeight<=height+1,JSON.stringify(geometry));
      await cards.last().scrollIntoViewIfNeeded();
      const reachable=await cards.last().evaluate(card=>{
        const r=card.getBoundingClientRect(),list=card.closest('.scroll-region,.result-players').getBoundingClientRect();
        return r.top<list.bottom&&r.bottom>list.top&&r.top>=0&&r.bottom<=innerHeight+1;
      });
      assert.ok(reachable,`${id}: último participante accesible`);
      if(width===390||width===1920){await page.locator('.results-cards .scroll-region,.result-players').evaluate(node=>{node.scrollTop=0;});await page.screenshot({path:`${output}/${id}-${role}-${width}x${height}.png`});}
      report.push({game:id,role,width,height,players:await cards.count(),lastPlayerReachable:reachable});
    }
    await page.close();
  }
  assert.deepEqual(errors,[]);await writeFile(`${output}/report.json`,JSON.stringify({cases:report.length,errors,report},null,2));
  console.log(`${report.length} casos de resultados aprobados; sin errores JavaScript. Informe: ${output}/report.json`);
}finally{
  await browser.close();await new Promise(resolve=>server.close(resolve));await rm(root,{recursive:true,force:true});
}

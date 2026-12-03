import http from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {serveFile} from '../../../server/static.mjs';
import {GameHub} from '../domain/hub.mjs';
import {createMatch,rollDice,movePiece,goal,publicView} from '../domain/engine.mjs';
import {createViews} from '../public/views.js';

const {chromium}=createRequire('/qa/package.json')('playwright');
const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
const index=await readFile(new URL('../public/index.html',import.meta.url),'utf8'),views=createViews(config),errors=[],report=[];
let snapshot;
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://qa'),path=url.pathname;
  if(path==='/games/parchis/'){
    const state={...snapshot,role:url.searchParams.get('role')||'tv',me:snapshot.players[0]};
    const html=index.replace('<script type="module" src="./app.js"></script>','').replace('<body>','<body data-parchis-theme="classic">').replace(/<main id="app">.*?<\/main>/,`<main id="app" data-screen="results">${views.results(state)}</main>`);
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html);
  }
  if(path.startsWith('/games/parchis/'))return serveFile(res,'games/parchis/public',path.slice(15));
  if(path.startsWith('/shared/'))return serveFile(res,'public/shared',path.slice(8));
  if(path.startsWith('/fonts/fredoka/'))return serveFile(res,'/node_modules/@fontsource/fredoka/files',path.slice(15));
  if(path.startsWith('/fonts/space-mono/'))return serveFile(res,'/node_modules/@fontsource/space-mono/files',path.slice(18));
  res.writeHead(404).end();
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({args:['--no-sandbox']}),page=await browser.newPage();
page.on('pageerror',error=>errors.push(error.message));page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
await mkdir('/artifacts/parchis',{recursive:true});
try{
  for(const count of [2,4,6])for(const teams of [false,true])for(const finishLast of [false,true]){
    const hub=new GameHub(config),roomId=[...hub.rooms.keys()][0];hub.connect('tv',{role:'tv',roomId});hub.connect('phone',{role:'player',roomId});hub.action('phone','profile',{name:'Persona real',avatar:0});
    const request=(type,payload={})=>hub.action('tv',type,{roundId:hub.view('tv').roundId,...payload});
    request('settings',{board:6,pieces:1,teams,finishLast});request('set-bot-count',{count:count-1});
    const room=hub.rooms.get(roomId),players=[...room.players.values()],expected=new Map(players.map(p=>[p.id,0]));players.forEach((p,i)=>p.team=i%2+1);
    for(let round=1;round<=2;round++){
      request(round===1?'start':'restart');const ordered=round===1?players:[...players].reverse(),g=createMatch(ordered,room.settings,0);
      for(let i=0;i<(finishLast?count-1:1);i++){const piece=g.pieces.find(p=>p.owner===g.players[g.turn].id);piece.step=goal(g)-1;rollDice(g,{value:1,seed:1,now:g.notBefore});movePiece(g,piece.id,g.notBefore);}
      room.match=g;g.publicData=publicView(g);hub.complete(roomId,g.result,room.roundId);snapshot=hub.view('tv');
      for(const p of players){const individual=p=>finishLast?count-ordered.findIndex(item=>item.id===p.id)-1:Number(p.id===ordered[0].id),points=teams?players.filter(other=>other.team===p.team).reduce((sum,p)=>sum+individual(p),0):individual(p);expected.set(p.id,expected.get(p.id)+points);}
      for(const [role,width,height] of [['tv',960,540],['tv',1280,720],['player',320,568],['player',390,844],['player',667,375]]){
        await page.setViewportSize({width,height});await page.goto(`http://127.0.0.1:${server.address().port}/games/parchis/?role=${role}`);await page.evaluate(()=>document.fonts.ready);
        assert.equal(await page.locator('.win-counter').count(),count);
        for(const p of players){
          const card=page.locator(`[data-result-player="${p.id}"]`),star=card.locator('.win-counter'),total=expected.get(p.id);
          const label=`${total} ${total===1?'punto acumulado':'puntos acumulados'}`;
          assert.equal((await star.textContent()).trim(),String(total));
          assert.equal(await star.locator('[data-icon="star"]').count(),1);
          assert.equal(await star.getAttribute('aria-label'),label);
          assert.equal(await card.locator('.total-points').textContent(),label);
        }
        const metrics=await page.locator('.win-counter').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect(),card=node.closest('.player-card').getBoundingClientRect();return {inside:r.left>=card.left&&r.right<=card.right&&r.top>=card.top&&r.bottom<=card.bottom,clipped:node.scrollWidth>node.clientWidth};}));assert.ok(metrics.every(m=>m.inside&&!m.clipped),JSON.stringify(metrics));
        const label=`points-${finishLast?'last':'first'}-${teams?'teams':'individual'}-${count}-round-${round}-${role}-${width}`;await page.screenshot({path:`/artifacts/parchis/${label}.png`});report.push({label,count,teams,finishLast,round,role,width,height});
      }
    }
  }
  assert.deepEqual(errors,[]);await writeFile('/artifacts/parchis/points-browser-report.json',JSON.stringify({ok:true,report,errors},null,2));console.log(JSON.stringify({ok:true,screenshots:report.length}));
}finally{await browser.close();server.close();}

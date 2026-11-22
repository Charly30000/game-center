import assert from 'node:assert/strict';

export async function verifyResultLayouts(browser,base,snap){
  const page=await browser.newPage();let cases=0;
  try{
    await page.route('**/app.js',route=>route.fulfill({contentType:'application/javascript',body:''}));await page.goto(base);
    await page.evaluate(async()=>{
      const {createViews}=await import('./views.js'),{config}=await import('./game-config.js');
      const {installViewportLayout}=await import('./viewport.js');installViewportLayout(document.querySelector('#app'));
      const players=Array.from({length:10},(_,i)=>({id:`p${i}`,name:`Participante ${i+1}`,avatar:i,ready:true,playing:true,online:true,bot:i>0,wins:i===0?1:0,score:i===0?20:0}));
      window.resultsTest={views:createViews(config),state:{role:'tv',phase:'results',room:{id:'one',name:'Sala 1'},players,me:players[1],result:{winners:['p0'],matchStats:{cardsPlayed:327,recycleCount:2},handStats:Object.fromEntries(players.map(player=>[player.id,{maxHandSize:18,cardsReceived:42}]))}}};
    });
    async function render(role,stats){await page.evaluate(({role,stats})=>{
      const test=window.resultsTest;test.state.role=role;if(stats)test.state.result.matchStats=stats;
      document.querySelector('#app').innerHTML=test.views.results(test.state);
    },{role,stats});}
    async function check(expected){
      assert.equal(await page.locator('[data-result-stat="cardsPlayed"]').textContent(),String(expected.cardsPlayed));
      assert.equal(await page.locator('[data-result-stat="recycleCount"]').textContent(),String(expected.recycleCount));
      const geometry=await page.locator('.fc-result-match-stats').evaluate(node=>{
        const rect=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
        return {summary:rect(node),items:[...node.children].map(item=>({box:rect(item),label:rect(item.querySelector('dt')),value:rect(item.querySelector('dd'))})),roster:rect(document.querySelector('.results-roster')),actions:rect(document.querySelector('.results-actions')),width:innerWidth,height:innerHeight};
      });
      assert.ok(geometry.summary.x>=0&&geometry.summary.right<=geometry.width&&geometry.summary.bottom<=geometry.roster.y,JSON.stringify(geometry));
      assert.ok(geometry.roster.height>0&&geometry.roster.bottom<=geometry.actions.y&&geometry.actions.bottom<=geometry.height,JSON.stringify(geometry));
      for(const {box,label,value}of geometry.items){assert.ok(label.right<=value.x&&value.right<=box.right&&label.x>=box.x&&label.bottom<=box.bottom&&value.bottom<=box.bottom,JSON.stringify(geometry));}
      assert.equal(await page.locator('.result-players .player-card').count(),10);cases++;
    }
    for(const role of ['tv','player']){
      await render(role,{cardsPlayed:327,recycleCount:2});
      for(const [width,height]of [[320,568],[390,844],[568,320],[667,375],[844,390],[1280,720],[1920,1080]]){
        await page.setViewportSize({width,height});await check({cardsPlayed:327,recycleCount:2});await snap(page,`resumen-${role}-${width}x${height}`);
      }
      await page.setViewportSize({width:320,height:568});await render(role,{cardsPlayed:0,recycleCount:0});await check({cardsPlayed:0,recycleCount:0});
      await render(role,{cardsPlayed:1234567,recycleCount:12345});await check({cardsPlayed:1234567,recycleCount:12345});await snap(page,`resumen-${role}-contadores-grandes`);
    }
    return {cases,viewports:7,roles:2};
  }finally{await page.close();}
}

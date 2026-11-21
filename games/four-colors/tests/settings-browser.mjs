import assert from 'node:assert/strict';

export async function verifyQuantitySettings(browser,base,snap){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  try{
    await page.route('**/app.js',route=>route.fulfill({contentType:'application/javascript',body:''}));await page.goto(base);
    await page.evaluate(async()=>{
      const {createGameSettings}=await import('./game-settings.js');
      const {installRemoteNavigation}=await import('/shared/remote-navigation.js');installRemoteNavigation();
      document.querySelector('#app').innerHTML='<section class="panel rules" style="min-height:0"><h2>Reglas de la partida</h2><div id="game-settings"></div></section>';
      const state={settings:{stackMode:'none',penaltySkip:true,colorChoice:'manual',drawMode:'limit',drawLimit:2,botCount:0},players:[{bot:false}]};
      window.settingsTest={state,calls:[],hold:false,reject:false};
      const view=createGameSettings(document.querySelector('#game-settings'),{action:async(type,payload)=>{
        const test=window.settingsTest;test.calls.push({type,payload});
        if(test.hold)await new Promise(resolve=>{test.release=resolve;});
        if(test.reject)return false;
        Object.assign(state.settings,payload);view.update(state);return true;
      }});
      window.settingsTest.view=view;view.update(state);
    });
    const value=key=>page.locator(`[data-quantity-value="${key}"]`);
    const button=(key,step)=>page.locator(`[data-quantity="${key}"][data-step="${step}"]`);
    const set=async patch=>page.evaluate(patch=>{
      const test=window.settingsTest;Object.assign(test.state.settings,patch);test.view.update(test.state);
    },patch);
    const expectValue=async(key,expected)=>{await page.waitForFunction(({key,expected})=>document.querySelector(`[data-quantity-value="${key}"]`).value===String(expected),{key,expected});};
    assert.equal(await page.locator('#game-settings input[type="number"]').count(),0);
    assert.equal(await value('drawLimit').textContent(),'2');assert.equal(await button('botCount',-1).isDisabled(),true);
    await button('drawLimit',1).click();await expectValue('drawLimit',3);
    await button('drawLimit',-1).click();await expectValue('drawLimit',2);
    await button('drawLimit',-1).click();await expectValue('drawLimit',1);assert.equal(await button('drawLimit',-1).isDisabled(),true);
    await set({drawLimit:107});await button('drawLimit',1).click();await expectValue('drawLimit',108);assert.equal(await button('drawLimit',1).isDisabled(),true);
    await button('drawLimit',-1).click();await expectValue('drawLimit',107);
    await set({botCount:8});await button('botCount',1).click();await expectValue('botCount',9);assert.equal(await button('botCount',1).isDisabled(),true);
    await page.evaluate(()=>{const test=window.settingsTest;test.state.players=Array.from({length:8},()=>({bot:false}));test.state.settings.botCount=2;test.view.update(test.state);});
    assert.equal(await button('botCount',1).isDisabled(),true);
    await button('botCount',-1).click();await expectValue('botCount',1);assert.equal(await button('botCount',1).isEnabled(),true);
    await button('botCount',1).focus();await page.keyboard.press('Enter');await expectValue('botCount',2);
    await page.evaluate(()=>{const test=window.settingsTest;test.state.players.push({bot:false},{bot:false});test.state.settings.botCount=0;test.view.update(test.state);});
    assert.equal(await button('botCount',1).isDisabled(),true);assert.equal(await button('botCount',-1).isDisabled(),true);
    await set({drawMode:'until'});assert.equal(await page.locator('[data-limit]').isVisible(),false);
    await set({drawMode:'limit',drawLimit:2});await expectValue('drawLimit',2);
    await page.evaluate(()=>{window.settingsTest.hold=true;window.settingsTest.calls=[];});
    await button('drawLimit',1).focus();
    await button('drawLimit',1).evaluate(button=>{button.click();button.click();});
    assert.equal(await page.evaluate(()=>window.settingsTest.calls.length),1,'Una petición pendiente no admite incrementos duplicados');
    assert.equal(await button('drawLimit',1).evaluate(button=>button===document.activeElement),true,'Conserva foco mientras confirma el servidor');
    await page.evaluate(()=>{window.settingsTest.hold=false;window.settingsTest.release();});await expectValue('drawLimit',3);
    await page.evaluate(()=>{window.settingsTest.reject=true;});await button('drawLimit',1).click();
    await page.waitForFunction(()=>document.querySelector('[data-quantity-value="drawLimit"]').parentElement.getAttribute('aria-busy')==='false');
    assert.equal(await value('drawLimit').textContent(),'3','Una petición rechazada conserva el valor confirmado');
    await page.evaluate(()=>{const test=window.settingsTest;test.state.players=[{bot:false}];test.reject=false;test.view.update(test.state);});
    for(const [width,height]of [[320,568],[390,844],[568,320],[667,375],[1280,720],[1920,1080]]){
      await page.setViewportSize({width,height});
      for(const key of ['drawLimit','botCount']){
        await page.locator(`[data-quantity-value="${key}"]`).locator('..').scrollIntoViewIfNeeded();
        const geometry=await page.locator(`[data-quantity-value="${key}"]`).evaluate(output=>{
          const group=output.parentElement,row=group.parentElement,label=row.firstElementChild.getBoundingClientRect(),rect=group.getBoundingClientRect();
          return {width:innerWidth,height:innerHeight,left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,labelRight:label.right,buttons:[...group.querySelectorAll('button')].map(button=>({width:button.getBoundingClientRect().width,height:button.getBoundingClientRect().height}))};
        });
        assert.ok(geometry.left>=geometry.labelRight&&geometry.right<=width&&geometry.top>=0&&geometry.bottom<=height,`${key} a ${width}×${height}: ${JSON.stringify(geometry)}`);
        assert.ok(geometry.buttons.every(button=>button.width>=44&&button.height>=44));
        await snap(page,`ajustes-${key}-${width}x${height}`);
      }
    }
    return {viewports:6,screenshots:12,checks:['incrementos y decrementos','límites 1–108 y 0–9','plazas humanas pendientes','teclado','robo ilimitado oculta el control','peticiones pendientes y rechazadas','foco conservado','botones táctiles de 44 px']};
  }finally{await page.close();}
}

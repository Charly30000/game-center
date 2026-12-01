import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {openFixture} from './fixture.mjs';

const {chromium}=createRequire('/qa/package.json')('playwright');
const output=(process.env.CAPTURES||'/captures')+'/tv-finanzas';
await mkdir(output,{recursive:true});
const fixture=await openFixture(19);
const browser=await chromium.launch();
try{
  const room=[...fixture.hub.rooms.values()][0];
  const hub=fixture.hub;
  hub.connect('settings-tv',{role:'tv',roomId:room.id});
  hub.action('settings-tv','settings',{roundId:room.roundId,effects:false});
  const ids=new Map();
  for(const [client,name] of [['ana','Ana'],['lio','Lío']]){
    const identity=hub.connect(client,{role:'player',roomId:room.id});
    hub.action(client,'profile',{name,avatar:ids.size});
    ids.set(identity.playerId,client);
  }
  hub.action('settings-tv','start',{roundId:room.roundId});
  const game=room.match.engine;
  const origin=game.players.find(p=>p.id===game.turnId);
  const destination=game.players.find(p=>p.id!==origin.id);
  game.deeds[3].owner=destination.id;
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(fixture.url+'?room='+room.id);
  await page.locator('[data-role=tv]').click();
  await page.locator('.iu-tv-roster li').first().waitFor();
  const initialDice=[0,1];
  game.random=()=>initialDice.shift()??0;
  hub.action(ids.get(origin.id),'roll',{revision:game.revision,roundId:room.roundId});
  const pay=room.match.motion.transfers.find(event=>event.source==='rent');
  assert.equal(pay.payer,origin.id);
  assert.equal(pay.recipient,destination.id);
  const dialog=page.getByRole('dialog',{name:'Pago entre jugadores'});
  await dialog.getByText(origin.name,{exact:true}).waitFor();
  await dialog.getByText(destination.name,{exact:true}).waitFor();
  await dialog.getByText(pay.reason,{exact:true}).waitFor();
  await page.locator('.iu-transfer-row[data-transfer-phase=viaje]').waitFor();
  await page.screenshot({path:output+'/transferencia.png'});
  const sent=page.locator('[data-balance-id="'+origin.id+'"] .iu-cash-delta').getByText('−'+pay.amount+' ¤',{exact:true});
  const received=page.locator('[data-balance-id="'+destination.id+'"] .iu-cash-delta').getByText('+'+pay.amount+' ¤',{exact:true});
  await Promise.all([sent.waitFor(),received.waitFor()]);
  await page.locator('.iu-tv-map .iu-board-dice:visible [data-value="2"]').first().waitFor();
  await page.screenshot({path:output+'/saldos.png'});
  assert.deepEqual(errors,[]);
  console.log('TV muestra los dados centrales, el pago animado y ambos movimientos de saldo.');
}finally{
  await browser.close();
  await fixture.close();
}

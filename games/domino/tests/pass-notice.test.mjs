import test from 'node:test';
import assert from 'node:assert/strict';
import {createPassNotice} from '../public/pass-notice.js';
const state=()=>({role:'player',phase:'playing',roundId:'r',game:{id:'g',revision:4,turnId:'p'},me:{id:'p',playing:true,privateData:{canPass:true}}});
const options={active:true,online:true};
function setup(){
  let resolve;const asked=[],sent=[];
  const dialogs={active:false,kind:null,ask(data){asked.push(data);this.active=true;this.kind=data.kind;return new Promise(done=>resolve=done);},close(value=false){this.active=false;this.kind=null;resolve?.(value);}};
  return {dialogs,asked,sent,notice:createPassNotice({dialogs,action:(...args)=>sent.push(args)})};
}
test('avisa una vez por turno, exige confirmación y permite reabrir con Pasar',async()=>{
  const f=setup(),s=state();f.notice.update(s,options);f.notice.update(s,options);assert.equal(f.asked.length,1);assert.equal(f.sent.length,0);
  f.dialogs.close();await Promise.resolve();f.notice.update(s,options);assert.equal(f.asked.length,1);
  f.notice.request();assert.equal(f.asked.length,2);f.dialogs.close(true);await Promise.resolve();assert.deepEqual(f.sent,[['pass',{gameId:'g',revision:4}]]);
});
test('una pérdida de conexión o cambio de turno invalida la confirmación pendiente',async()=>{
  for(const change of ['offline','turn','result','inactive','revoked']){
    const f=setup(),s=state();f.notice.update(s,options);const valid=f.asked[0].valid;
    const next=structuredClone(s),opts={...options};
    if(change==='offline')opts.online=false;if(change==='inactive')opts.active=false;
    if(change==='turn')next.game.turnId='q';if(change==='result')next.game.result={};if(change==='revoked')next.role='guest';
    f.notice.update(next,opts);assert.equal(f.dialogs.active,false);assert.ok(!valid());await Promise.resolve();assert.equal(f.sent.length,0);
  }
});
test('no aparece para otros jugadores, con jugadas o con robo disponible',()=>{
  for(const mutate of [s=>s.me.privateData.canPass=false,s=>s.me.playing=false,s=>s.game.turnId='q',s=>s.role='tv']){
    const f=setup(),s=state();mutate(s);f.notice.update(s,options);assert.equal(f.asked.length,0);
  }
});
test('recuperar la conexión vuelve a ofrecer un pase que quedó pendiente',()=>{
  const f=setup(),s=state();f.notice.update(s,options);f.notice.update(s,{...options,online:false});f.notice.update(s,options);
  assert.equal(f.asked.length,2);assert.equal(f.dialogs.kind,'pass');assert.equal(f.sent.length,0);
});

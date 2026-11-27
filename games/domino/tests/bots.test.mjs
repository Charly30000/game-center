import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GameHub} from '../domain/hub.mjs';
import {legalMoves} from '../domain/match.mjs';

const config=JSON.parse(await readFile(new URL('../game.json',import.meta.url),'utf8'));
function fixture(){
  let time=0;
  const hub=new GameHub(config,{now:()=>time,random:n=>n-1}),roomId=[...hub.rooms.keys()][0];
  hub.connect('tv',{role:'tv',roomId});hub.connect('tv2',{role:'tv',roomId});
  const request=(type,payload={})=>hub.action('tv',type,{roundId:hub.view('tv').roundId,...payload});
  const human=(id,name=id)=>{const session=hub.connect(id,{role:'player',roomId});hub.action(id,'profile',{name,avatar:0});return session;};
  return {hub,roomId,room:hub.rooms.get(roomId),request,human,advance(){time+=1400;hub.tick();}};
}
function conservation(game){
  const tiles=[...game.stock,...game.chain,...game.seats.flatMap(seat=>seat.hand)];
  assert.equal(tiles.length,game.sets*28);assert.equal(new Set(tiles.map(tile=>tile.id)).size,tiles.length);
}

test('bots configurados antes de empezar: sincronizados, identidades estables y permisos de TV',()=>{
  const f=fixture();f.human('ana');f.request('settings',{botCount:3});
  const bots=f.hub.view('tv2').players.filter(p=>p.bot);
  assert.equal(bots.length,3);assert.ok(bots.every(p=>p.ready&&p.online&&!p.playing));
  assert.equal(f.hub.view('tv2').settings.botCount,3);
  f.request('settings',{effects:false});assert.deepEqual(f.hub.view('tv2').players.filter(p=>p.bot),bots);
  f.request('settings',{botCount:1});assert.equal(f.hub.view('tv').players.find(p=>p.bot).id,bots[0].id);
  assert.throws(()=>f.hub.action('ana','settings',{roundId:f.room.roundId,botCount:2}),{code:'FORBIDDEN'});
  assert.throws(()=>f.request('settings',{revision:0,botCount:2}),/Configuración inválida/);
  assert.throws(()=>f.request('settings',{roundId:'old',botCount:2}),{code:'STALE_ROUND'});
  f.request('start');assert.equal(f.room.game.seats.length,2);
  assert.throws(()=>f.request('settings',{botCount:2}),/antes de empezar/);
  assert.ok(!JSON.stringify(f.hub.view('tv')).includes('"hand"'));
  assert.equal(f.hub.view('ana').me.privateData.hand.length,7);
});

test('validación atómica y límite de ocho plazas contando perfiles pendientes',()=>{
  const f=fixture();f.human('ana');f.hub.connect('pending',{role:'player',roomId:f.roomId});
  for(const botCount of [-1,8,1.5,'2',null,true])assert.throws(()=>f.request('settings',{botCount}),/Configuración inválida/);
  f.request('settings',{botCount:6});const before=JSON.stringify(f.hub.view('tv'));
  assert.throws(()=>f.request('settings',{effects:false,botCount:7}),/8 plazas/);
  assert.equal(JSON.stringify(f.hub.view('tv')),before,'El rechazo conserva bots, personas y efectos');
  assert.throws(()=>f.hub.connect('extra',{role:'player',roomId:f.roomId}),/completa/);
  assert.ok(f.room.players.has(f.hub.view('pending').me.id));
  f.request('settings',{botCount:0});assert.equal(f.room.players.size,2);
});

test('nombres de bots únicos globales y bots imposibles de recuperar como personas',()=>{
  const f=fixture();f.human('ana',' Bot 1 ');f.request('settings',{botCount:2});
  f.hub.connect('guest',{role:'guest'});const other=f.hub.action('guest','create-room').roomId;
  f.hub.connect('other-tv',{role:'tv',roomId:other});
  f.hub.action('other-tv','settings',{roundId:f.hub.view('other-tv').roundId,botCount:2});
  const names=[...f.hub.rooms.values()].flatMap(room=>[...room.players.values()].filter(p=>p.ready).map(p=>p.name));
  assert.equal(new Set(names).size,names.length);
  const bot=f.hub.view('tv').players.find(p=>p.bot);assert.equal(bot.name,'Bot 2');
  assert.throws(()=>f.hub.connect('steal',{role:'player',roomId:f.roomId,claimPlayerId:bot.id,force:true}),{code:'SESSION_EXPIRED'});
  f.hub.connect('person',{role:'player',roomId:other});
  assert.throws(()=>f.hub.action('person','profile',{name:' ＢＯＴ ２ ',avatar:0}),{code:'NAME_TAKEN'});
  f.request('settings',{botCount:0});assert.equal(f.hub.view('other-tv').players.filter(p=>p.bot).length,2);
});

test('los bots no inician sin personas y el rival automático conserva su identidad en revancha',()=>{
  const f=fixture();f.request('settings',{botCount:3});assert.throws(()=>f.request('start'),/conectados/);
  f.human('ana');f.request('settings',{botCount:0});f.request('start');
  const bot=f.room.game.seats.find(p=>p.bot);assert.ok(bot);assert.equal(f.room.settings.botCount,1);
  f.room.game.scores[bot.id]=12;f.room.game.wins[bot.id]=2;f.room.phase='results';
  f.request('restart');assert.equal(f.room.game.seats.find(p=>p.bot).id,bot.id);
  assert.equal(f.room.game.scores[bot.id],12);assert.equal(f.room.game.wins[bot.id],2);
  f.request('cancel');assert.deepEqual(f.room.settings,{effects:true,botCount:0});assert.equal(f.room.players.size,0);
});

test('el rival automático no ocupa una novena plaza ni desplaza perfiles',()=>{
  const f=fixture();f.human('ana');
  for(let i=0;i<7;i++)f.hub.connect(`pending${i}`,{role:'player',roomId:f.roomId});
  const before=JSON.stringify(f.hub.view('tv'));assert.throws(()=>f.request('start'),/plaza libre/);
  assert.equal(JSON.stringify(f.hub.view('tv')),before);
});

test('de uno a siete bots completan partidas de 2–8 participantes con mazos íntegros',()=>{
  for(let botCount=1;botCount<=7;botCount++){
    const f=fixture();f.human('ana');f.request('settings',{botCount});f.request('start');
    const game=f.room.game;assert.equal(game.seats.length,botCount+1);assert.equal(game.sets,botCount>=4?2:1);
    assert.ok(game.seats.every(p=>p.hand.length===7));conservation(game);
    for(let actions=0;actions<2000&&!game.result;actions++){
      const current=game.seats[game.turn];
      if(current.bot){
        const before=game.revision;f.hub.tick();assert.equal(game.revision,before,'El bot respeta su pausa');f.advance();
      }else{
        const option=legalMoves(game,current)[0],type=option?'play':game.stock.length?'draw':'pass';
        f.hub.action('ana',type,{roundId:f.room.roundId,gameId:game.id,revision:game.revision,tileId:option?.id,side:option?.sides[0]});
      }
      conservation(game);
    }
    assert.equal(f.room.phase,'results');assert.ok(game.result);
    const ids=game.seats.filter(p=>p.bot).map(p=>p.id),scores={...game.scores};
    f.request('restart');assert.deepEqual(f.room.game.seats.filter(p=>p.bot).map(p=>p.id),ids);
    assert.deepEqual(f.room.game.scores,scores);conservation(f.room.game);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {frameOfMotion,isMortgageMotion,mortgageDrop,mortgageLaunch,planMotion,revealedEvents,visiblePlayers} from '../public/motion-timeline.js';

test('las posiciones, los dados y la carta se reproducen en el mismo horario al entrar tarde',()=>{
  const events=[
    {seq:11,type:'roll',actor:'a',dice:[2,3]},
    {seq:12,type:'move',actor:'a',from:2,to:7,steps:5},
    {seq:13,type:'card',actor:'a',deck:'chance',instruction:'Retrocede tres casillas.'},
    {seq:14,type:'move',actor:'a',from:7,to:4,steps:-3},
    {seq:15,type:'payment',actor:'a'},
  ];
  const motion=planMotion(events,10000);
  motion.before=[{id:'a',cash:1500}];
  const game={motion,events,players:[{id:'a',position:4,cash:1300}]};
  const [roll,walk,card,back]=motion.clips;
  assert.equal(frameOfMotion(motion,roll.at-1).waiting,true);
  assert.equal(revealedEvents(game,roll.at+1).length,0);
  assert.deepEqual(visiblePlayers(game,roll.at),[{id:'a',position:2,cash:1500}]);
  assert.equal(frameOfMotion(motion,walk.at+880).from,4);
  assert.equal(frameOfMotion(motion,card.at).clip.instruction,'Retrocede tres casillas.');
  assert.equal(visiblePlayers(game,card.at)[0].position,7);
  assert.equal(back.at,card.at+card.duration);
  assert.equal(frameOfMotion(motion,back.at+440).from,6);
  assert.equal(frameOfMotion(motion,motion.until),null);
  assert.deepEqual(visiblePlayers(game,motion.until),game.players);
  assert.equal(revealedEvents(game,motion.until).at(-1).type,'payment');
});

test('el abono de Salida ocurre al cruzar sin detener el movimiento y el saldo cambia entonces',()=>{
  const events=[
    {seq:1,type:'move',actor:'a',from:39,to:3,steps:4},
    {seq:2,type:'transfer',payer:null,recipient:'a',amount:200,source:'start',moveSeq:1},
  ];
  const motion=planMotion(events,1000),[walk]=motion.clips;
  const [credit]=motion.transfers;
  motion.before=[{id:'a',cash:1500}];
  const game={motion,events,players:[{id:'a',position:3,cash:1700}]};
  assert.equal(credit.settlesAt,walk.at+440);
  assert.equal(motion.until,walk.at+1760);
  const before=frameOfMotion(motion,credit.at-44),after=frameOfMotion(motion,credit.at+44);
  assert.deepEqual([before.from,before.to,after.from,after.to],[39,0,0,1]);
  assert(Math.abs(1-before.fraction-after.fraction)<.001);
  assert.equal(visiblePlayers(game,credit.at-1)[0].cash,1500);
  assert.equal(visiblePlayers(game,credit.at)[0].cash,1700);
});

test('la liquidación automática publica un solo aviso sincronizado con el ingreso',()=>{
  const events=[
    {seq:1,type:'transfer',payer:null,recipient:'a',amount:30,source:'auto-liquidate'},
    {seq:2,type:'auto-liquidate',actor:'a',debtLiquidation:{sold:[],mortgaged:[{tile:1,amount:30}],gained:30,cashAfter:100,required:100}},
  ];
  const motion=planMotion(events,1000);
  motion.before=[{id:'a',cash:70}];
  const [clip]=motion.clips,[transfer]=motion.transfers;
  const game={motion,events,players:[{id:'a',cash:100}]};
  assert.equal(motion.clips.length,1);
  assert.equal(clip.type,'auto-liquidate');
  assert.equal(clip.duration,4000);
  assert.equal(motion.until,clip.at+4000);
  assert.equal(frameOfMotion(motion,motion.until-1).clip,clip);
  assert.equal(frameOfMotion(motion,motion.until),null);
  assert.deepEqual(clip.announcements,[1,2]);
  assert.deepEqual(revealedEvents(game,clip.at),[events[1]]);
  assert.deepEqual(revealedEvents(game,transfer.settlesAt),events);
  assert.equal(visiblePlayers(game,transfer.settlesAt-1)[0].cash,70);
  assert.equal(visiblePlayers(game,transfer.settlesAt)[0].cash,100);
});

test('el cartel hipotecario cae tras el encuadre, rebota y queda en el solar',()=>{
  const motion=planMotion([
    {seq:1,type:'transfer',payer:null,recipient:'a',amount:30,source:'mortgage',tile:1},
    {seq:2,type:'mortgage',actor:'a',tile:1,amount:30},
  ],1000);
  const [clip]=motion.clips;
  assert.equal(clip.type,'mortgage');
  assert.deepEqual(clip.announcements,[1,2]);
  function pose(progress){
    return mortgageDrop(frameOfMotion(motion,clip.at+clip.duration*progress).progress);
  }
  assert.equal(pose(.2),null);
  assert(pose(.24).height>pose(.45).height);
  assert(pose(.61).height<.001);
  assert(pose(.71).height>0);
  assert.deepEqual(pose(.9),{height:0,tilt:0});
});

test('al rescatar una hipoteca el cartel despega del solar, gira y desaparece',()=>{
  const motion=planMotion([{seq:1,type:'redeem',actor:'a',tile:1,amount:-33}],1000);
  const [clip]=motion.clips;
  assert.equal(clip.type,'redeem');
  assert.equal(isMortgageMotion(clip),true);
  const pose=progress=>mortgageLaunch(frameOfMotion(motion,clip.at+clip.duration*progress).progress);
  assert.deepEqual(pose(.2),{height:0,tilt:0,turn:0,scale:1});
  assert(pose(.55).height>pose(.34).height);
  assert(pose(.70).turn>pose(.55).turn);
  assert(pose(.70).scale<1);
  assert.equal(pose(.82),null);
});

test('la liquidación por bancarrota tiene un tramo propio incluso si solo traspasa títulos',()=>{
  const liquidation={creditor:'b',tiles:[1,3],cards:[],cash:0,proceeds:0};
  const estate={seq:10,type:'bankrupt',actor:'a',liquidation};
  const win={seq:11,type:'win',actor:'b'};
  const withoutCash=planMotion([estate,win],1000);
  const [clip]=withoutCash.clips;
  assert.deepEqual(clip.liquidation,liquidation);
  assert.equal(clip.type,'bankrupt');
  assert.equal(clip.duration,7500);
  assert.equal(withoutCash.transfers.length,0);
  assert.deepEqual(revealedEvents({events:[estate,win],motion:withoutCash},clip.at),[estate]);
  assert.equal(withoutCash.until,clip.at+clip.duration);

  const withCash={...estate,liquidation:{...liquidation,cash:7,proceeds:25}};
  const events=[withCash,
    {seq:11,type:'transfer',payer:'a',recipient:'b',source:'bankrupt',amount:7},
    {seq:12,type:'transfer',payer:null,recipient:'b',source:'bankrupt',amount:25},
    {seq:13,type:'transfer',payer:'b',recipient:null,source:'mortgage',amount:3},
  ];
  const motion=planMotion(events,1000);
  const [bankruptcy]=motion.clips;
  assert.equal(motion.clips.length,1);
  assert.deepEqual(bankruptcy.announcements,[10,11,12,13]);
  assert(motion.transfers.every(item=>item.settlesAt===bankruptcy.settlesAt));
  assert.deepEqual(revealedEvents({events,motion},bankruptcy.settlesAt),events);
});

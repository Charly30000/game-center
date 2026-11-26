import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,updateSettings} from '../domain/settings.mjs';
import {createMatch,rollDice,movePiece,legalMoves,cellAt,lastSafe,goal,chooseBotMove,publicView,safeCell} from '../domain/engine.mjs';
import {createRules} from '../domain/game.mjs';
import {boardLayout} from '../public/board-layout.js';
const players=[{id:'ana',name:'Ana',avatar:0,team:1},{id:'leo',name:'Leo',avatar:1,team:2}];
const match=(settings={})=>createMatch(players,{...defaults,...settings},0);
const roll=(g,value)=>rollDice(g,{value,seed:42,now:Math.max(g.notBefore,1000)});
const move=(g,pieceId)=>movePiece(g,pieceId,g.notBefore);
const piece=(g,who='ana',index=0)=>g.pieces.find(p=>p.owner===who&&p.index===index);
const absolute=(g,p,cell)=>{for(let step=0;step<=lastSafe(g);step++)if(cellAt(g,p,step)===cell){p.step=step;return;}assert.fail('Casilla no alcanzable');};

test('opciones solicitadas y validación de datos hostiles',()=>{
  assert.equal(defaults.emptyHomeSix,12);assert.equal(defaults.finishFirst,true);assert.equal(defaults.autoRoll,false);assert.equal(defaults.pieces,4);assert.equal(defaults.protectLastSafe,true);
  for(const change of [{pieces:0},{pieces:9},{pieces:2.5},{board:7},{emptyHomeSix:8},{threeSixes:'cheat'},{autoRoll:1},{theme:'other'},{__proto__:null,unknown:true}])assert.throws(()=>updateSettings(defaults,change));
});
test('sin cinco no se sale; el seis repite y el tercero termina el turno',()=>{
  const g=match();roll(g,6);assert.equal(g.turn,0);assert.equal(g.phase,'roll');roll(g,6);roll(g,6);assert.equal(g.turn,1);assert.equal(g.stats.ana.rolls,3);
});
test('cinco obligatorio y opcional',()=>{
  const g=match();piece(g).step=2;roll(g,5);assert.ok(legalMoves(g).every(m=>m.exit));
  const optional=match({optionalFive:true});piece(optional).step=2;roll(optional,5);assert.ok(legalMoves(optional).some(m=>!m.exit));
});
for(const setting of ['doubleFirst','doubleAllHome','doubleAlways'])test(`salida doble: ${setting}`,()=>{
  const g=match({[setting]:true});roll(g,5);move(g,legalMoves(g)[0].pieceId);assert.equal(g.pieces.filter(p=>p.owner==='ana'&&p.step===0).length,2);
});
test('salir con dos enemigos elimina el último o ambos según la opción',()=>{
  for(const onlyLast of [true,false]){
    const g=match({exitLastOnly:onlyLast}),a=piece(g,'leo',0),b=piece(g,'leo',1);
    absolute(g,a,'t12');absolute(g,b,'t12');a.arrived=1;b.arrived=2;
    roll(g,5);move(g,piece(g).id);assert.equal(b.step,-1);assert.equal(a.step===-1,!onlyLast);assert.equal(g.bonuses[0],20);
  }
});
test('la captura al salir puede no conceder veinte',()=>{
  const g=match({exitCaptureBonus:false});absolute(g,piece(g,'leo'),'t12');absolute(g,piece(g,'leo',1),'t12');roll(g,5);move(g,piece(g).id);assert.equal(g.stats.ana.captures,1);assert.equal(g.bonuses.length,0);assert.equal(g.turn,1);
});
test('una ficha sola en la salida nunca se captura al sacar otra, en todos los tableros y variantes',()=>{
  for(const board of [3,4,5,6])for(const counterclockwise of [true,false])for(const exitLastOnly of [true,false])for(const exitCaptureBonus of [true,false]){
    const g=match({board,counterclockwise,exitLastOnly,exitCaptureBonus}),other=piece(g,'leo'),cell=cellAt(g,piece(g),0);absolute(g,other,cell);const step=other.step;
    roll(g,5);assert.ok(legalMoves(g).every(m=>m.exit&&m.captures.length===0));move(g,piece(g).id);assert.equal(other.step,step);assert.equal(g.pieces.filter(p=>p.step>=0&&cellAt(g,p)===cell).length,2);assert.equal(g.stats.ana.captures,0);assert.equal(g.bonuses.length,0);assert.equal(g.lastEvent,undefined);
  }
});
test('en salida doble, la primera comparte con la rival y la segunda puede capturar al haber dos',()=>{
  const g=match({doubleAlways:true}),other=piece(g,'leo');absolute(g,other,'t12');roll(g,5);assert.ok(legalMoves(g).every(m=>m.captures.length===0));move(g,piece(g).id);assert.equal(other.step,-1);assert.equal(g.pieces.filter(p=>p.owner==='ana'&&p.step===0).length,2);assert.equal(g.stats.ana.captures,1);assert.equal(g.bonuses[0],20);
});
for(const value of [6,7,12])test(`seis sin fichas en casa cuenta ${value}`,()=>{
  const g=match({emptyHomeSix:value});g.pieces.filter(p=>p.owner==='ana').forEach((p,i)=>p.step=i*3);roll(g,6);assert.equal(g.steps,value);
});
test('captura normal encadena premio de veinte',()=>{
  const g=match();piece(g).step=1;absolute(g,piece(g,'leo'),'t15');roll(g,2);const m=legalMoves(g).find(m=>m.pieceId===piece(g).id);assert.equal(m.captures.length,1);move(g,m.pieceId);assert.equal(piece(g,'leo').step,-1);assert.deepEqual(g.bonuses,[20]);assert.equal(g.turn,0);
});
test('los seguros no permiten capturar con un movimiento normal',()=>{
  const g=match();piece(g).step=3;absolute(g,piece(g,'leo'),'t19');roll(g,4);move(g,piece(g).id);assert.notEqual(piece(g,'leo').step,-1);
});
test('las barreras fuera de seguros pueden saltarse pero no ocuparse',()=>{
  for(const jump of [true,false]){const g=match({jumpUnsafe:jump});piece(g).step=1;for(const p of [piece(g,'leo'),piece(g,'leo',1)])absolute(g,p,'t14');roll(g,4);assert.equal(legalMoves(g).some(m=>m.pieceId===piece(g).id),jump);}
});
test('el seis obliga a romper un puente propio sobre seguro',()=>{
  const g=match();piece(g).step=0;piece(g,'ana',1).step=0;piece(g,'ana',2).step=8;roll(g,6);assert.ok(legalMoves(g).every(m=>[piece(g).id,piece(g,'ana',1).id].includes(m.pieceId)));
});
test('una barrera mixta bloquea el paso solo cuando está activada',()=>{
  for(const mixed of [false,true]){
    const g=match({mixedBarrier:mixed});piece(g).step=3;absolute(g,piece(g,'ana',1),'t19');absolute(g,piece(g,'leo'),'t19');roll(g,6);assert.equal(legalMoves(g).some(m=>m.pieceId===piece(g).id),!mixed);
  }
});
test('parada obligatoria en último seguro antes del pasillo',()=>{
  const g=match({mustStopSafe:true});piece(g).step=lastSafe(g)-1;roll(g,2);assert.ok(!legalMoves(g).some(m=>m.pieceId===piece(g).id));
  piece(g).step=lastSafe(g);g.turn=0;g.phase='move';g.steps=2;assert.ok(legalMoves(g).some(m=>m.pieceId===piece(g).id));
});
test('meta exacta y premio de diez con fichas pendientes',()=>{
  const g=match();piece(g).step=goal(g)-1;piece(g,'ana',1).step=10;roll(g,1);move(g,piece(g).id);assert.equal(g.stats.ana.goals,1);assert.equal(g.bonuses[0],10);assert.equal(piece(g).step,goal(g));
});
test('no se permite rebasar la meta',()=>{const g=match();piece(g).step=goal(g)-1;roll(g,2);assert.ok(!legalMoves(g).some(m=>m.pieceId===piece(g).id));});
test('tres seises solo penalizan la ficha del dado e ignoran el premio',()=>{
  const g=match();piece(g).step=1;piece(g,'ana',1).step=2;g.sixes=2;g.lastDie=piece(g).id;g.lastMoved=piece(g,'ana',1).id;roll(g,6);assert.equal(piece(g).step,-1);assert.equal(piece(g,'ana',1).step,2);assert.equal(g.turn,1);assert.throws(()=>updateSettings(defaults,{threeSixes:'last-moved'}));
});
test('el último seguro se protege únicamente al activar su regla',()=>{
  for(const protect of [true,false]){const g=match({protectLastSafe:protect});piece(g).step=lastSafe(g);g.lastDie=piece(g).id;g.sixes=2;roll(g,6);assert.equal(piece(g).step===-1,!protect);}
});
test('un pasillo coloreado está a salvo de la penalización',()=>{const g=match();piece(g).step=lastSafe(g)+1;g.lastDie=piece(g).id;g.sixes=2;roll(g,6);assert.equal(piece(g).step,lastSafe(g)+1);});
test('saltar turno y continuar normalmente al tercer seis',()=>{
  const g=match({threeSixes:'skip'});piece(g).step=1;g.sixes=2;g.lastDie=piece(g).id;roll(g,6);assert.equal(g.turn,1);assert.equal(piece(g).step,1);
  const h=match({threeSixes:'continue'});piece(h).step=1;h.sixes=2;roll(h,6);assert.equal(h.turn,0);assert.equal(h.phase,'move');
});
test('ganar con una ficha y acabar al primero es autoritativo',()=>{const g=match({pieces:1});piece(g).step=goal(g)-1;roll(g,1);move(g,piece(g).id);assert.deepEqual(g.result.winners,['ana']);assert.equal(g.phase,'finished');});
test('el modo último continúa tras el primer ganador y termina cuando solo queda uno',()=>{
  const g=createMatch([...players,{id:'eva',name:'Eva',avatar:2,team:3}],{...defaults,pieces:1,finishFirst:false,finishLast:true},0);piece(g).step=goal(g)-1;roll(g,1);move(g,piece(g).id);assert.equal(g.result,null);assert.equal(g.turn,1);piece(g,'leo').step=goal(g)-1;roll(g,1);move(g,piece(g,'leo').id);assert.deepEqual(g.result.winners,['ana']);assert.equal(piece(g,'eva').step,-1);
});
test('finalizar cuando solo queda uno',()=>{const g=match({pieces:1,finishFirst:false,finishLast:true});piece(g).step=goal(g)-1;roll(g,1);move(g,piece(g).id);assert.deepEqual(g.result.winners,['ana']);});
test('los movimientos normales no capturan compañeros y gana el equipo que termina completo',()=>{
  const g=createMatch([...players,{id:'eva',name:'Eva',avatar:2,team:1}],{...defaults,teams:true,finishFirst:false,finishLast:true,pieces:1},0);piece(g).step=goal(g)-1;piece(g,'eva').step=goal(g);roll(g,1);move(g,piece(g).id);assert.deepEqual(g.result.winners,['ana','eva']);
  const h=createMatch([...players,{id:'eva',name:'Eva',avatar:2,team:1}],{...defaults,teams:true},0);piece(h).step=1;absolute(h,piece(h,'eva'),'t15');roll(h,2);assert.equal(legalMoves(h).find(m=>m.pieceId===piece(h).id).captures.length,0);
});
test('bots eligen exclusivamente movimientos legales',()=>{const g=match({optionalFive:true});piece(g).step=1;roll(g,5);for(const level of ['beginner','normal','advanced'])assert.ok(legalMoves(g).some(m=>m.pieceId===chooseBotMove(g,level,()=>.1).pieceId));});
test('tableros 3/4/5/6 y ambos sentidos: posiciones completas sin solaparse entre casas',()=>{
  for(const board of [3,4,5,6])for(const counterclockwise of [true,false])for(const pieces of [1,4,8]){
    const g=match({board,counterclockwise,pieces}),layout=boardLayout(g.settings),p=piece(g),track=new Set();
    for(let step=-1;step<=goal(g);step++){const cell=cellAt(g,p,step);assert.ok(layout.points.has(cell),cell);if(step>=0&&step<=lastSafe(g)){assert.ok(!track.has(cell));track.add(cell);}}
    assert.equal(layout.cells.filter(c=>c.id.startsWith('t')).length,board*17);
  }
});
test('la TV no recibe ayudas privadas y el dado publica una sola semilla',()=>{
  const g=match();roll(g,5);const pub=publicView(g);assert.equal(pub.legalMoves,undefined);assert.equal(pub.die.seed,42);assert.equal(pub.die.value,5);
  const rules=createRules();assert.ok(rules.privateView(g,'ana').legalMoves.length);assert.deepEqual(rules.privateView(g,'leo').legalMoves,[]);
});
test('seguros dibujados y dominio coinciden en ambos sentidos; el último siempre es seguro',()=>{
  for(const counterclockwise of [true,false])for(const board of [3,4,5,6]){
    const g=match({board,counterclockwise}),layout=boardLayout(g.settings);
    for(const cell of layout.cells.filter(c=>!c.lane))assert.equal(safeCell(cell.id,g),cell.safe,cell.id);
    assert.ok(safeCell(cellAt(g,piece(g),lastSafe(g)),g));
  }
});
test('el tablero clásico tiene 68 números y salida amarilla 5 junto a su casa',()=>{
  const layout=boardLayout(defaults),exit=layout.cells.find(c=>c.id==='t12'),home=layout.homes.find(h=>h.seat===0);
  assert.equal(exit.number,5);assert.ok(exit.x>500&&exit.y>500&&home.x>500&&home.y>500);
  assert.deepEqual(layout.cells.filter(c=>!c.lane).map(c=>c.number).sort((a,b)=>a-b),Array.from({length:68},(_,i)=>i+1));
  for(let seat=0;seat<4;seat++)assert.equal(layout.cells.filter(c=>c.lane&&c.seat===seat).length,7);
});
test('acciones atrasadas, de TV y durante animación se rechazan sin mutar',()=>{
  const rules=createRules({now:()=>0,die:()=>5,seed:()=>42}),g=createMatch(players,defaults,0),room={match:g};
  assert.throws(()=>rules.action({room,role:'tv',type:'roll',payload:{revision:0}}),{code:'FORBIDDEN'});
  assert.throws(()=>rules.action({room,player:players[0],role:'player',type:'roll',payload:{revision:2}}),{code:'STALE_TURN'});
  rules.action({room,player:players[0],role:'player',type:'roll',payload:{revision:0}});
  assert.throws(()=>rules.action({room,player:players[0],role:'player',type:'move',payload:{revision:1,pieceId:piece(g).id}}));assert.equal(piece(g).step,-1);
});


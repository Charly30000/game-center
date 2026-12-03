import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {personalView,publicView} from '../../domain/presentation.mjs';
import {assertBoardGeometry,openFixture} from './fixture.mjs';

const {chromium} = createRequire('/qa/package.json')('playwright');
const captures = process.env.CAPTURES || '/captures';
await mkdir(captures,{recursive:true});
const fixture = await openFixture(73);
let browser;
try {
  browser = await chromium.launch({headless:true,args:['--no-sandbox']});
  const {hub} = fixture, [room] = hub.rooms.values();
  hub.connect('television',{role:'tv',roomId:room.id});
  const participants = ['Marina','Bruno'].map((name,avatar) => {
    const client = 'initial-'+avatar;
    const credentials = hub.connect(client,{role:'player',roomId:room.id});
    hub.action(client,'profile',{name,avatar}); return credentials;
  });
  hub.action('television','start',{roundId:room.roundId});
  const s = room.match.engine, first = s.players.find(p => p.id === s.turnId), other = s.players.find(p => p.id !== s.turnId);
  const errors = [], heavy = [];
  async function mobile(p) {
    const ctx = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const page = await ctx.newPage(); page.setDefaultTimeout(7000);
    const credentials = participants.find(c => c.playerId === p.id);
    await page.addInitScript(({room,token}) => {
      const key = 'imperio-urbano.session.'+room;
      if (!localStorage.getItem(key)) localStorage.setItem(key,token);
    },{room:room.id,token:credentials.token});
    page.on('pageerror',error => errors.push(error.message));
    page.on('request',r => { if (/\.glb(?:$|\?)|vendor\/three|tv-render/.test(r.url())) heavy.push(r.url()); });
    await page.goto(fixture.url+'?room='+room.id);
    await page.locator('.iu-mobile').waitFor(); return page;
  }
  const a = await mobile(first), b = await mobile(other);
  const click = (p,verb,value) => p.locator(`[data-iu="${verb}"]${value === undefined ? '' : `[data-value="${value}"]`}`).last().click();
  const tab = (p,name) => p.locator(`.iu-nav [data-value="${name}"]`).click();
  const assertState = (predicate) => {
    assert.ok(predicate(s),'La acción del mando debe haber llegado al dominio');
  };
  async function captured(p,name) {
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.querySelectorAll('.iu-mobile img')).map(i => i.decode()));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const layout = await p.evaluate(() => {
      const nav = document.querySelector('.iu-nav').getBoundingClientRect(), scroller = document.querySelector('.iu-content');
      return {viewport:[innerWidth,innerHeight],body:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],nav:[nav.x,nav.y,nav.right,nav.bottom],horizontal:scroller.scrollWidth-scroller.clientWidth};
    });
    assert.ok(layout.body[0] <= layout.viewport[0]+1 && layout.body[1] <= layout.viewport[1]+1,JSON.stringify(layout));
    assert.ok(layout.nav[0]>=0 && layout.nav[1]>=0 && layout.nav[2]<=layout.viewport[0]+1 && layout.nav[3]<=layout.viewport[1]+1,JSON.stringify(layout));
    assert.ok(layout.horizontal<=1,JSON.stringify(layout));
    await p.screenshot({path:join(captures,'mobile-'+name+'.png')});
  }
  // Las preparaciones de casos excepcionales actualizan las dos vistas a través del mismo socket que utiliza el juego.
  function publish() {
    room.match.motion=null;
    s.revision++; room.match.publicData = publicView(s);
    room.match.privateData = Object.fromEntries(s.players.map(p => [p.id,personalView(s,p)]));
    hub.emit(room.id);
  }
  const ready=p=>p.getByRole('dialog',{name:'Dados'});
  const endTurn=p=>p.getByRole('button',{name:'Finalizar turno'});
  await ready(a).waitFor();
  assert.equal(await ready(b).count(),0);
  assertState(s=>s.phase==='roll'&&s.dice===null);
  await captured(a,'dice-ready');
  await click(a,'close-roll');
  await a.getByRole('button',{name:'Lanzar dados'}).waitFor();
  assert.equal(await endTurn(a).count(),0);
  assertState(s=>s.phase==='roll'&&s.turnId===first.id&&s.dice===null);
  for (const [width,height] of [[320,568],[390,844],[568,320],[844,390]]) {
    await a.setViewportSize({width,height});
    await captured(a,`${width}x${height}`);
    await assertBoardGeometry(a.locator('.iu-map-surface'));
  }
  await a.setViewportSize({width:390,height:844});
  assert.equal(await a.locator('.iu-cell').count(),40);
  assert.equal(await a.locator('button[data-map-tile][aria-label]').count(),40);
  assert.equal(await a.locator('.iu-lot-band').count(),22);
  await a.locator('[data-map-camera="locate"]').click();
  await a.locator('[data-map-camera="in"]').click();
  assert.notEqual(await a.locator('.iu-zoom output').textContent(),'1×');
  await captured(a,'map-zoom');
  await click(a,'index'); await a.locator('.iu-list [data-iu="tile"][data-value="39"]').click();
  await a.getByRole('heading',{name:'Cúpula Estelar'}).waitFor();
  await click(a,'back'); await click(a,'back');
  const nextDice = [0,1];
  s.random = () => nextDice.shift() ?? 0;
  await click(a,'roll');assertState(s=>s.phase==='roll');
  await a.getByRole('dialog',{name:'Dados'}).waitFor();
  await click(a,'throw-dice');await a.locator('[data-iu="buy"]').waitFor();
  await captured(a,'purchase');
  const funds=first.cash;first.cash=12;publish();
  await a.getByText(/Precio 60 ¤.*Te faltan 48 ¤/).waitFor();
  await captured(a,'compra-sin-fondos');
  first.cash=funds;publish();await a.locator('[data-iu="buy"]').waitFor();
  await click(a,'decline'); await a.locator('.iu-bid').waitFor();
  await a.locator('[data-bid]').fill('41'); await a.getByRole('button',{name:'Pujar',exact:true}).click();
  await b.locator('.iu-auction').getByText(/ofrece/).waitFor(); await captured(b,'auction');
  await click(b,'pass'); await a.locator('[data-iu="end-turn"]').waitFor();
  assertState(s => s.deeds[3].owner === first.id && s.auction === null);
  // Un solar disponible del mismo grupo permite ejercer la compra y después la construcción equilibrada.
  first.position = 1; s.phase = 'purchase'; publish();
  await click(a,'buy'); await a.locator('[data-iu="end-turn"]').waitFor();
  await tab(a,'deeds'); await click(a,'tile',1);
  await click(a,'review-district','build');
  const project=a.getByRole('dialog',{name:'Construir en Alfarería'});
  await project.getByText('100 ¤',{exact:true}).waitFor();
  assert.equal(await project.locator('li').count(),2);
  await captured(a,'construir-barrio');
  await click(a,'confirm-work');
  await a.getByText('1 casa',{exact:true}).waitFor();
  assertState(s=>s.deeds[1].level===1&&s.deeds[3].level===1);
  await click(a,'review-district','sell');
  await a.getByRole('dialog',{name:'Vender en Alfarería'}).getByText('50 ¤',{exact:true}).waitFor();
  await click(a,'confirm-work');
  await a.locator('[data-iu="build"]').waitFor();
  assertState(s=>s.deeds[1].level===0&&s.deeds[3].level===0);
  await click(a,'build');
  await a.getByText('1 casa',{exact:true}).waitFor();
  await captured(a,'title'); await click(a,'sell'); await a.locator('[data-iu="mortgage"]').waitFor();
  await click(a,'mortgage'); await a.locator('[data-iu="redeem"]').waitFor(); await click(a,'redeem');
  await a.locator('[data-iu="mortgage"]').waitFor(); assertState(s => !s.deeds[1].mortgaged && s.deeds[1].level === 0);
  await tab(a,'cash'); await a.getByText('Cancelación de hipoteca en Calle del Torno').waitFor();
  await click(a,'bankrupt');await click(a,'back');assertState(()=>!first.bankrupt);
  await tab(a,'trade'); await a.getByRole('dialog',{name:'Tratos'}).waitFor(); await click(a,'compose',other.id);
  await a.getByLabel('Créditos que entregas').fill('31');
  await a.locator('[data-side="give"][data-field="tiles"][value="3"]').check();
  await a.getByLabel('Créditos que recibes').fill('44');
  await a.getByRole('button',{name:'Enviar oferta'}).click();
  await b.getByRole('dialog',{name:'Tratos'}).waitFor();
  await b.getByText('Recibida',{exact:true}).waitFor(); await captured(b,'offer');
  assert.equal(await b.locator('.iu-offer .iu-deed-stamp').count(),1);
  await click(b,'counter'); await b.getByLabel('Créditos que recibes').fill('35');
  await b.getByRole('button',{name:'Enviar contraoferta'}).click();
  await a.getByText('Recibida',{exact:true}).waitFor(); await click(a,'accept');
  await a.getByRole('dialog',{name:'Pago entre jugadores'}).waitFor();
  await captured(a,'transferencia');
  await a.locator('.iu-transfer-close').click();
  await tab(a,'trade');await a.getByRole('heading',{name:'¿Con quién quieres tratar?'}).waitFor();
  assertState(s => s.deeds[3].owner === other.id && s.offers.length === 0);
  for (const outcome of ['reject','cancel-offer']) {
    await click(a,'compose',other.id); await a.getByLabel('Créditos que entregas').fill('2');
    await a.getByRole('button',{name:'Enviar oferta'}).click();
    await b.getByText('Recibida',{exact:true}).waitFor();
    await click(outcome === 'reject' ? b : a,outcome);
    await a.getByRole('heading',{name:'¿Con quién quieres tratar?'}).waitFor();
  }
  await click(a,'close-trades');await click(b,'close-trades');
  // Dos salidas distintas de la guardia utilizan las mismas fases que las partidas espontáneas.
  s.phase='roll'; s.tradeWindow++; first.position=10; first.jailed=true;
  const pass = 'chance-pass'; s.decks.chance.splice(s.decks.chance.indexOf(pass),1); first.cards=[pass]; publish();
  await ready(a).getByText('Tu turno en la guardia').waitFor();
  await click(a,'close-roll');await tab(a,'city'); await click(a,'cards'); await click(a,'use-card',pass);
  await a.getByText('Sin cartas guardadas',{exact:true}).waitFor(); assertState(() => !first.jailed && !first.cards.length);
  first.jailed=true;first.cash=20;publish();await tab(a,'city');
  await a.getByText('Te faltan 30 ¤.',{exact:false}).waitFor();
  assert.equal(await a.locator('[data-iu="pay-jail"]').count(),0);
  await a.getByRole('button',{name:'Gestionar títulos'}).click();
  const payment=a.locator('.iu-title-payment');
  await payment.getByText('Fianza de la guardia · 50 ¤').waitFor();
  await click(a,'tile',1);
  await payment.getByText('Te faltan 30 ¤').waitFor();
  await captured(a,'fianza-desde-titulo');
  await click(a,'mortgage');
  await payment.getByRole('button',{name:'Pagar'}).waitFor();
  assertState(s=>s.phase==='roll'&&first.jailed&&first.cash===50&&!s.debt);
  await click(a,'pay-jail');
  await payment.waitFor({state:'hidden'});
  assertState(()=>!first.jailed&&first.cash===0);
  first.cash=300;publish();await click(a,'redeem');
  await tab(a,'city');await a.getByRole('button',{name:'Lanzar dados'}).waitFor();
  first.position=0;s.phase='roll';s.doubles=0;s.random=()=>1;publish();
  await click(a,'roll');await click(a,'throw-dice');
  await ready(a).getByText('¡Dobles! Vuelve a tirar').waitFor();
  await click(a,'close-roll');await a.getByRole('button',{name:'Volver a tirar'}).waitFor();
  assertState(s=>s.phase==='roll'&&s.turnId===first.id);
  assert.equal(await endTurn(a).count(),0);
  const finalDice=[0,4];s.random=()=>finalDice.shift();
  await click(a,'roll');await click(a,'throw-dice');
  await endTurn(a).waitFor();assertState(s=>s.phase==='end'&&s.turnId===first.id);
  await tab(b,'trade');
  assert.equal(await b.locator('[data-iu=compose]').count(),0,'la contraparte solo responde');
  await click(b,'close-trades');
  await tab(a,'trade'); await click(a,'compose',other.id); await a.getByLabel('Créditos que entregas').fill('7');
  hub.action(room.players.get(first.id).clientId,'end-turn',{roundId:room.roundId,revision:s.revision});
  await a.getByText('La oferta ya no está disponible. El borrador ha caducado.').waitFor();
  await ready(b).waitFor();await click(b,'close-roll');await tab(b,'city');
  assertState(s => s.turnId === other.id);
  assert.equal(await endTurn(b).count(),0);
  await a.reload(); await a.locator('.iu-mobile').waitFor(); await tab(a,'deeds');
  await a.getByText('Calle del Torno',{exact:true}).waitFor();
  first.cash=0;s.phase='debt';s.debt={debtor:first.id,creditor:other.id,amount:20,label:'Alquiler',source:'rent'};s.payments=[s.debt];publish();
  await payment.getByText(`Deuda con ${other.name} · 20 ¤`).waitFor();
  await click(a,'tile',1);
  await payment.getByText('Te faltan 20 ¤').waitFor();
  const paymentTop=await payment.evaluate(node=>node.getBoundingClientRect().top);
  await a.locator('.iu-content').evaluate(node=>node.scrollTop=node.scrollHeight);
  assert.equal(await payment.evaluate(node=>node.getBoundingClientRect().top),paymentTop);
  await click(a,'mortgage');
  await payment.getByRole('button',{name:'Pagar'}).waitFor();
  assertState(s=>s.phase==='debt'&&first.cash===30);
  await captured(a,'deuda-desde-titulo');
  await click(a,'pay-debt');
  await a.locator('.iu-transfer-dialog:visible').waitFor();
  await a.locator('.iu-transfer-close').click();
  first.cash=0; s.phase='debt'; s.debt={debtor:first.id,creditor:other.id,amount:400,label:'Alquiler'}; s.payments=[s.debt]; publish();
  await tab(a,'cash'); await click(a,'bankrupt'); await click(a,'back'); assertState(() => !first.bankrupt);
  await click(a,'bankrupt'); await click(a,'do-bankrupt'); await a.locator('[data-screen="results"]').waitFor();
  assertState(s => s.winner === other.id);
  assert.deepEqual(heavy,[]); assert.deepEqual(errors,[]);
  console.log('Móvil: cuatro tamaños, 40 casillas, zoom y callejero, compra y puja, gestión inmobiliaria, caja, cuatro ciclos de oferta, cartas, cárcel, recarga y bancarrota. Sin descargas 3D ni errores de página.');
} finally { await browser?.close(); await fixture.close(); }

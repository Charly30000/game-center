import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import http from 'node:http';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateGame} from '../../scripts/game-scaffold.mjs';
import {serveFile} from '../../server/static.mjs';
import {hostGames, makeHostGame} from '../fixtures/host-games.mjs';

const {chromium, expect} = createRequire('/qa/package.json')('playwright/test');
const root = await mkdtemp(join(tmpdir(), 'gamecenter-host-'));
const games = new Map(), sockets = new Map();
await mkdir(join(root, 'games'));
await mkdir(join(root, 'server'));
await writeFile(join(root, 'server/games.json'), '[]');
for (const spec of hostGames) {
  const [id] = spec;
  let directory = join('games', id);
  let specification = spec;
  if (id.startsWith('template-')) {
    const generated = await generateGame({root, id, name:'Plantilla anfitriona', rooms:spec[2].rooms,
      avatars:'own', minPlayers:1, maxPlayers:8, orientation:'landscape'});
    directory = generated.directory;
    specification = [id, spec[1], generated.config];
  }
  const game = await makeHostGame(specification, {
    notify(client, snapshot) { sockets.get(client)?.send(JSON.stringify(snapshot)); },
  });
  games.set(id, {...game, directory});
}

const server = http.createServer((request, response) => {
  const path = new URL(request.url, 'http://qa').pathname;
  const gamePath = /^\/games\/([^/]+)\/(.*)$/.exec(path), game = gamePath && games.get(gamePath[1]);
  if (game) return serveFile(response, join(game.directory, 'public'), gamePath[2] || 'index.html');
  for (const [prefix, directory] of [
    ['/shared/', 'public/shared'],
    ['/vendor/three/addons/', '/node_modules/three/examples/jsm'],
    ['/vendor/three/', '/node_modules/three/build'],
    ['/fonts/fredoka/', '/node_modules/@fontsource/fredoka/files'],
    ['/fonts/space-mono/', '/node_modules/@fontsource/space-mono/files'],
  ]) {
    if (path.startsWith(prefix)) return serveFile(response, directory, path.slice(prefix.length));
  }
  response.writeHead(404).end();
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await chromium.launch({args:['--no-sandbox', '--enable-unsafe-swiftshader']});

function routeSocket(route, game) {
  const {hub} = game, id = randomUUID();
  sockets.set(id, route);
  route.onMessage(raw => {
    const {type, requestId, payload} = JSON.parse(String(raw));
    try {
      const result = type === 'hello' ? hub.connect(id, payload)
        : type === 'clock' && game.id === 'imperio-urbano' ? {serverTime:Date.now()}
        : hub.action(id, type, payload);
      route.send(JSON.stringify({type:'ack', requestId, result}));
    } catch (error) {
      route.send(JSON.stringify({type:'error', requestId, code:error.code, message:error.message}));
    }
  });
  route.onClose(() => { sockets.delete(id); hub.detach(id); });
}

const sizes = [[320,568], [568,320], [1280,720]];
const toggle = '#host-view';
const rotate = '#rotate-screen';
const restart = '[data-game="restart"],[data-action="restart"],#restart';
const cancel = ':is([data-game="cancel"],[data-action="cancel"],#reset):visible';
const tvRenderers = {
  bingo:'#presenter-stage canvas',
  domino:'.table-surface canvas',
  'four-colors':'.fc-scene canvas',
  'imperio-urbano':'canvas[aria-label="Maqueta tridimensional de Imperio Urbano"]',
};
async function assertOnScreen(locator, viewport) {
  const rect = await locator.boundingBox();
  assert.ok(rect && rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= viewport.width + 1
    && rect.y + rect.height <= viewport.height + 1, JSON.stringify({rect, viewport}));
  return rect;
}

async function assertDeviceLayout(cards, viewport) {
  const [tv, player, host] = await Promise.all(cards.map(card => assertOnScreen(card, viewport)));
  assert.ok(Math.abs(tv.y - player.y) < 1 && Math.abs(tv.width - player.width) < 1);
  if (viewport.width <= 620 && viewport.height > viewport.width) {
    assert.ok(host.y >= tv.y + tv.height && Math.abs(host.x - tv.x) < 1);
    assert.ok(Math.abs(host.x + host.width - player.x - player.width) < 1);
  } else {
    assert.ok(Math.abs(host.y - tv.y) < 1 && Math.abs(host.width - tv.width) < 1);
  }
}

function emulateRotation() {
  let fullscreen = false, standalone = false, type = 'portrait-primary';
  const calls = [];
  window.rotationProbe = {
    calls, reject:false, supported:true,
    turn(mode) { type = `${mode}-primary`; },
    display(full, installed = false) {
      fullscreen = full;
      standalone = installed;
      document.dispatchEvent(new Event('fullscreenchange'));
    },
  };
  Object.defineProperty(navigator, 'standalone', {get:() => standalone});
  Object.defineProperty(document, 'fullscreenElement', {get:() => fullscreen ? document.documentElement : null});
  Object.defineProperty(document, 'fullscreenEnabled', {get:() => window.rotationProbe.supported});
  Element.prototype.requestFullscreen = async () => {
    calls.push('fullscreen');
    window.rotationProbe.display(true);
  };
  Object.defineProperties(screen.orientation, {
    type:{get:() => type},
    lock:{value:async mode => {
      calls.push(mode);
      if (window.rotationProbe.reject) throw new Error('Giro rechazado');
      type = `${mode}-primary`;
    }},
    unlock:{value:() => calls.push('unlock')},
  });
}

async function assertRotation(page) {
  const button = page.getByRole('button', {name:'Girar pantalla'});
  const fullscreen = page.locator('#fullscreen,#restore-fullscreen');
  const display = (full, installed) => page.evaluate(([full, installed]) => window.rotationProbe.display(full, installed), [full, installed]);
  await display(false, false);
  await page.evaluate(() => window.rotationProbe.turn('portrait'));
  await expect(button).toBeVisible();
  await expect(fullscreen).toBeVisible();
  await expect(fullscreen.locator('.ui-icon')).toBeVisible();
  await assertOnScreen(button, page.viewportSize());
  await button.click();
  await expect.poll(() => page.evaluate(() => screen.orientation.type)).toBe('landscape-primary');
  await expect(fullscreen).toBeHidden();
  assert.deepEqual(await page.evaluate(() => window.rotationProbe.calls.slice(-2)), ['fullscreen', 'landscape']);
  await page.setViewportSize({width:568, height:320});
  await assertOnScreen(button, page.viewportSize());
  await button.click();
  await expect.poll(() => page.evaluate(() => screen.orientation.type)).toBe('portrait-primary');
  await display(false, false);
  await expect(button).toBeVisible();
  await expect(fullscreen).toBeVisible();
  assert.equal(await page.evaluate(() => window.rotationProbe.calls.at(-1)), 'unlock');
  await page.evaluate(() => window.rotationProbe.turn('landscape'));
  await fullscreen.click();
  await expect.poll(() => page.evaluate(() => screen.orientation.type)).toBe('portrait-primary');
  assert.deepEqual(await page.evaluate(() => window.rotationProbe.calls.slice(-2)), ['fullscreen', 'portrait']);
  await page.evaluate(() => { window.rotationProbe.supported = false; });
  await display(false, false);
  await expect(page.locator(rotate)).toBeHidden();
  await display(false, true);
  await expect(button).toBeVisible();
  await page.evaluate(() => { window.rotationProbe.reject = true; });
  await button.click();
  await expect(page.getByText('Este navegador requiere girar el dispositivo manualmente.')).toBeVisible();
  await expect(button).toBeEnabled();
  await page.evaluate(() => {
    window.rotationProbe.reject = false;
    window.rotationProbe.supported = true;
  });
}

async function assertTelevisionRotation(context, url) {
  const page = await context.newPage();
  try {
    await page.goto(url);
    await page.locator('[data-role="tv"]').click();
    const button = page.locator(rotate);
    await expect(button).toBeVisible();
    assert.deepEqual(await page.evaluate(() => window.rotationProbe.calls), []);
    await button.click();
    await expect.poll(() => page.evaluate(() => screen.orientation.type)).toBe('landscape-primary');
    assert.deepEqual(await page.evaluate(() => window.rotationProbe.calls), ['fullscreen','landscape']);
  } finally { await page.close(); }
}

const rotationCalls = page => page.evaluate(() => window.rotationProbe.calls);

try {
  for (const game of games.values()) {
    const {id, hub, roomId} = game, errors = [];
    const context = await browser.newContext({reducedMotion:tvRenderers[id] ? 'no-preference' : 'reduce'});
    try {
      await context.addInitScript(emulateRotation);
      await context.routeWebSocket('**/ws/**', route => routeSocket(route, game));
      const page = await context.newPage();
      page.setDefaultTimeout(4500);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/games/${id}/`);
      if (roomId) await page.locator('[data-room]').first().click();
      const cards = page.locator('[data-role="tv"],[data-role="player"],[data-role="host"]');
      await expect(cards).toHaveCount(3);
      const hostCard = page.locator('[data-role="host"]');
      const layouts = id === 'imperio-urbano' ? [[320,480], [390,844], ...sizes] : sizes;
      for (const [width, height] of layouts) {
        await page.setViewportSize({width, height});
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await assertDeviceLayout(await cards.all(), {width, height});
        if (id === 'imperio-urbano') {
          const captionsFit = await cards.locator('.device-caption').evaluateAll(captions => captions.every(caption => {
            const card = caption.closest('button').getBoundingClientRect();
            const text = caption.getBoundingClientRect();
            return text.top >= card.top && text.bottom <= card.bottom && caption.scrollWidth <= caption.clientWidth;
          }));
          assert.ok(captionsFit, `${id} ${width}×${height}`);
          if (width <= 760) {
            const [tv, player] = await cards.locator('strong').evaluateAll(titles => titles.map(title => title.getBoundingClientRect().top));
            assert.ok(Math.abs(tv - player) < 1, `Títulos de TV y Jugador a ${width}×${height}`);
          }
        }
      }
      await expect.poll(() => hostCard.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
      await expect(page.locator(toggle)).toBeHidden();
      await assertTelevisionRotation(context, page.url());

      await page.setViewportSize({width:320, height:568});
      await hostCard.click();
      await page.locator('#player-name').waitFor();
      await page.evaluate(() => window.rotationProbe.display(false));
      await expect(page.locator(rotate)).toBeVisible();
      await page.locator(rotate).click();
      await expect.poll(() => page.evaluate(() => screen.orientation.type)).toBe('landscape-primary');
      const setupRotation = await rotationCalls(page);
      await page.locator('#player-name').fill('Persona anfitriona');
      await page.locator(toggle).click();
      await page.locator(toggle).click();
      await expect(page.locator('#player-name')).toHaveValue('Persona anfitriona');
      await page.locator('#profile button[type="submit"],#profile > button').last().click();
      await expect(page.locator('#profile')).toBeHidden();
      await expect(page.locator(rotate)).toBeVisible();
      const owner = [...hub.clients].find(([client]) => hub.view(client).host)?.[0];
      assert.ok(owner, id);
      const guest = hub.connect('opponent', {roomId, role:'player'});
      hub.action('opponent', 'profile', {name:'Persona invitada', avatar:0});
      await assertOnScreen(page.locator(toggle), page.viewportSize());
      await page.locator(toggle).click();

      // La preparación y el tablero del jugador deben reemplazarse al alternar.
      const start = page.locator('#start,[data-action="start"]');
      await start.click();
      await page.locator('#modal-confirm').click();
      await expect(page.locator(toggle)).toHaveText('Ver TV');
      assert.equal(hub.view(owner).role, 'player');
      assert.deepEqual(await rotationCalls(page), setupRotation, 'El inicio conserva el giro elegido en el perfil');
      const firstRound = hub.view(owner).roundId;
      const board = await page.locator('#game-view,.domino-game,.mobile-play,.ticket-screen,#app[data-screen="player-game"] .screen-body').first().elementHandle({timeout:3000});
      await assertRotation(page);
      await page.setViewportSize({width:568, height:320});
      if (id === 'imperio-urbano') {
        const canRoll = hub.view(owner).me.privateData.actions.includes('roll');
        if (!canRoll) await page.locator('.iu-nav [data-value="trade"]').click();
        await expect(page.locator(canRoll ? '.iu-roll-dialog[open]' : '.iu-trade-dialog[open]')).toBeVisible();
      }
      await page.locator(toggle).click();
      await expect(page.locator(toggle)).toHaveText('Ver jugador');
      await expect(page.locator(rotate)).toBeVisible();
      await page.locator(rotate).click();
      await expect.poll(() => page.evaluate(() => screen.orientation.type)).toBe('landscape-primary');
      const matchRotation = await rotationCalls(page);
      await assertOnScreen(page.locator(toggle), page.viewportSize());
      assert.equal(await board.evaluate(node => node.isConnected), false, id);
      assert.equal(hub.view(owner).me, null);
      const renderer = tvRenderers[id] && page.locator(tvRenderers[id]).first();
      const tvCanvas = renderer && await renderer.elementHandle({timeout:8000});
      if (id === 'bingo') {
        await page.locator('#cancel').click();
        await page.locator('#modal-confirm').focus();
        await page.keyboard.press('Tab');
        await expect(page.locator(toggle)).toBeFocused();
        await page.keyboard.press('Enter');
      } else await page.locator(toggle).click();
      await expect(page.locator(toggle)).toHaveText('Ver TV');
      if (tvCanvas) assert.equal(await tvCanvas.evaluate(node => node.isConnected), false, id);
      assert.equal(hub.view(owner).roundId, firstRound);

      game.finish([guest.playerId]);
      await expect(page.locator(toggle)).toHaveText('Ver jugador');
      await expect(page.locator(rotate)).toBeVisible();
      assert.deepEqual(await rotationCalls(page), matchRotation, 'Cambiar de vista y mostrar los resultados conserva el giro elegido en TV');
      await expect(page.locator(restart)).toBeVisible();
      await page.locator(toggle).click();
      await expect(page.locator(restart)).toBeHidden();
      await expect(page.locator(rotate)).toBeVisible();
      if (id === 'bingo') await expect(page.locator('.bingo-splash')).toHaveCount(0);
      await page.locator(toggle).click();
      await page.locator(restart).click();
      await expect(page.locator(toggle)).toHaveText('Ver TV');
      assert.deepEqual(await rotationCalls(page), matchRotation, 'La revancha conserva el giro elegido en TV');
      game.finish([guest.playerId]);
      await expect(page.locator(toggle)).toHaveText('Ver jugador');
      await page.locator(cancel).click();
      const confirmation = page.locator('#modal-confirm');
      if (await confirmation.isVisible()) await confirmation.click();
      await expect(hostCard).toBeVisible();
      await expect(page.locator(toggle)).toBeHidden();
      await expect(page.locator(rotate)).toBeHidden();
      assert.deepEqual(errors, [], id);
      console.log(`${id} · ${layouts.map(size => size.join('×')).join(', ')} · selector, giro y ciclo de anfitrión correctos`);
    } catch (error) {
      throw new Error(`${id}: ${error.message}\n${errors.join('\n')}`, {cause:error});
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
  await rm(root, {recursive:true, force:true});
}

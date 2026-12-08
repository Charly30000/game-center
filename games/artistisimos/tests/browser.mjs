import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';

const {chromium, webkit} = createRequire('/qa/package.json')('playwright');
const center = fork(new URL('../../../server/index.mjs', import.meta.url), [], {env: {...process.env, PORT: '0'}});
const stopped = once(center, 'exit');
const [{port}] = await once(center, 'message');
const base = `http://127.0.0.1:${port}`;
const sizes = [[320, 568], [390, 844], [568, 320], [667, 375], [1024, 768], [1280, 720], [1920, 1080]];
const canvas = page => page.locator('.studio-board canvas');

async function fits(page, selector) {
  const [dimensions, box] = await Promise.all([
    page.evaluate(() => ({
      width: innerWidth, height: innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
    })),
    page.locator(selector).boundingBox(),
  ]);
  const {width, height, scrollWidth, scrollHeight} = dimensions;
  assert.ok(scrollWidth <= width + 1 && scrollHeight <= height + 1, JSON.stringify(dimensions));
  assert.ok(box && box.width > 0 && box.height > 0
    && box.x >= -1 && box.x + box.width <= width + 1
    && box.y >= -1 && box.y + box.height <= height + 1, JSON.stringify({selector, width, height, box}));
  return box;
}

async function viewport(page, width, height) {
  await page.setViewportSize({width, height});
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function profile(page, url, nickname) {
  await page.goto(url);
  await page.locator('[data-role=player]').click();
  await page.locator('#player-name').fill(nickname);
  await page.locator('#profile button[type=submit]').click();
  await page.locator('#app[data-screen=waiting]').waitFor();
}

function canvasHasInk() {
  const canvas = document.querySelector('.studio-board canvas');
  return Boolean(canvas && canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] > 100);
}

function canvasIsEmpty() {
  const canvas = document.querySelector('.studio-board canvas');
  return Boolean(canvas && !canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(value => value));
}

async function play(engine) {
  const browser = await engine.launch();
  try {
    const tvContext = await browser.newContext({viewport: {width: 1280, height: 720}});
    const contexts = await Promise.all([0, 1].map(() => browser.newContext({
      viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true,
    })));
    const [tv, secondTv, alice, borja] = await Promise.all([
      tvContext.newPage(), tvContext.newPage(), ...contexts.map(context => context.newPage()),
    ]);
    const errors = [];
    await tv.addInitScript(() => {
      window.resultAudio = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.resultAudio.push(this.buffer?.duration ?? 0);
        return start.apply(this, args);
      };
    });
    for (const page of [tv, secondTv, alice, borja]) {
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(error.message));
    }

    await tv.goto(base);
    await tv.locator('.game-cover img[src$="/artistisimos/assets/cover.jpg"]').waitFor();
    await tv.getByRole('button', {name: /Artistísimos/u}).click();
    await tv.getByRole('button', {name: 'Crear sala'}).click();
    await tv.waitForURL('**/?room=*');
    const roomUrl = tv.url();
    assert.match(roomUrl, /\?room=/u);
    assert.equal(await tv.locator('.roles img').count(), 3);
    await tv.waitForFunction(() => [...document.querySelectorAll('.roles img')].every(image => image.complete && image.naturalWidth));
    await tv.locator('[data-role=tv]').click();
    await secondTv.goto(roomUrl);
    await secondTv.locator('[data-role=tv]').click();
    const less = tv.getByRole('button', {name: 'Una ronda menos'});
    const rounds = tv.locator('.round-stepper output');
    await less.click();
    await tv.waitForFunction(() => document.querySelector('.round-stepper output')?.value === '2');
    await tv.getByRole('button', {name: 'Una ronda más'}).click();
    await tv.waitForFunction(() => document.querySelector('.round-stepper output')?.value === '3');
    await less.click();
    await less.click();
    await tv.waitForFunction(() => document.querySelector('.round-stepper output')?.value === '1');
    assert.equal(await rounds.textContent(), '1');
    assert.equal(await less.isDisabled(), true);
    await secondTv.getByRole('button', {name: 'Silenciar sonidos'}).click();
    assert.equal(await secondTv.getByRole('button', {name: 'Activar sonidos'}).getAttribute('aria-pressed'), 'false');
    await profile(alice, roomUrl, `Alicia ${engine.name()}`);
    assert.equal(await tv.locator('[data-action=start]').isDisabled(), true);
    await profile(borja, roomUrl, `Borja ${engine.name()}`);
    for (const page of [alice, borja]) {
      await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
    }
    await tv.locator('[data-action=start]').click();
    await tv.locator('#modal-confirm').click();
    await tv.locator('#game-view[data-stage=choosing]').waitFor();
    await Promise.all([alice, borja].map(page => page.locator('#game-view[data-stage=choosing]').waitFor()));
    const artist = await alice.locator('.word-choice').isVisible() ? alice : borja;
    const guesser = artist === alice ? borja : alice;
    await artist.locator('.word-choice').waitFor();
    await artist.getByText('¡Te toca dibujar!').waitFor();
    assert.match(await tv.locator('.turn-announcement strong').textContent(), /Dibuja (Alicia|Borja)/);
    assert.equal(await artist.locator('.word-options button').count(), 3);
    assert.equal(await guesser.locator('.word-options button').count(), 0);
    const word = await artist.locator('.word-options button').first().textContent();
    await artist.locator('.word-options button').first().click();
    await tv.locator('#game-view[data-stage=drawing]').waitFor();
    await guesser.getByLabel('Tu intento').waitFor();
    assert.equal(await guesser.getByLabel('Tu intento').evaluate(node => node === document.activeElement), true);
    assert.equal(await artist.locator('.studio-answer').textContent(), word);
    assert.equal(await tv.locator('.studio-answer').count(), 0);
    assert.equal(await guesser.locator('.studio-answer').count(), 0);
    await artist.locator('canvas.editable').waitFor();
    assert.equal(await canvas(artist).getAttribute('height'), '800');
    assert.equal(await canvas(tv).getAttribute('height'), '800');
    assert.equal(await artist.getByRole('img', {name: 'Lapicero'}).isVisible(), true);
    const readSeconds = async page => Number((await page.locator('.studio-clock time').textContent()).match(/^(\d+) s$/)?.[1]);
    const times = await Promise.all([tv, secondTv, artist, guesser].map(readSeconds));
    assert.ok(times.every(seconds => seconds >= 98 && seconds <= 100) && Math.max(...times) - Math.min(...times) <= 1);

    for (const [width, height] of sizes) {
      await Promise.all([tv, artist, guesser].map(page => viewport(page, width, height)));
      const [left, board] = await Promise.all([
        fits(tv, '.turn-roster'), fits(tv, 'canvas'),
        fits(artist, 'canvas'), fits(artist, '.drawing-tools'), fits(guesser, '.guess-form'),
        fits(artist, '.studio-clock'), fits(guesser, '.studio-clock'), fits(tv, '.studio-clock'),
        ...[tv, artist, guesser].flatMap(page => [fits(page, '#match-back'), fits(page, '#match-room')]),
      ]);
      if (width > height) assert.ok(left.x + left.width <= board.x);
      else assert.ok(board.y + board.height <= left.y);
      assert.equal(await tv.locator('.turn-roster li').count(), 2);
      for (const page of [artist, guesser]) assert.equal(await page.locator('.turn-roster').isVisible(), false);
    }
    for (const [width, height] of [[320, 568], [568, 320]]) {
      await viewport(artist, width, height);
      await artist.locator('canvas.editable').waitFor();
      await artist.getByText('Color y grosor', {exact: true}).click();
      await fits(artist, '.ink-options');
      assert.equal(await artist.getByRole('group', {name: 'Grosor del trazo'}).getByRole('button').count(), 3);
      await artist.getByRole('button', {name: 'Trazo grueso'}).click();
      assert.equal(await artist.getByRole('button', {name: 'Trazo grueso'}).getAttribute('aria-pressed'), 'true');
      await artist.locator('.ink-color[title=Rojo]').click();
      await artist.getByText('Color y grosor', {exact: true}).click();
    }
    const draw = async () => {
      const rect = await canvas(artist).boundingBox();
      const y = rect.y + rect.height / 2;
      await artist.mouse.move(rect.x + rect.width * .2, y);
      await artist.mouse.down();
      await artist.mouse.move(rect.x + rect.width * .8, y, {steps: 12});
      await artist.mouse.up();
    };
    await draw();
    await Promise.all([tv, secondTv].map(page => page.waitForFunction(canvasHasInk)));
    const color = await canvas(tv).evaluate(node => [...node.getContext('2d').getImageData(node.width / 2, node.height / 2, 1, 1).data]);
    assert.deepEqual(color, [218, 48, 77, 255]);
    const horizontalWidth = await canvas(artist).getAttribute('width');
    await tv.waitForFunction(() => {
      const node = document.querySelector('.studio-board canvas');
      return node.getContext('2d').getImageData(Math.floor(node.width * .79), node.height / 2, 1, 1).data[3] > 100;
    });
    const beforeRotation = await canvas(tv).evaluate(node => {
      const {data} = node.getContext('2d').getImageData(0, node.height / 2, node.width, 1);
      return data.filter((value, index) => index % 4 === 3 && value > 100).length;
    });
    await viewport(artist, 390, 844);
    await artist.locator('canvas.editable[width="600"][height="800"]').waitFor();
    assert.notEqual(horizontalWidth, '600');
    await Promise.all([tv, secondTv, artist].map(page => page.waitForFunction(canvasHasInk)));
    await tv.locator('canvas[width="600"][height="800"]').waitFor();
    const afterRotation = await canvas(tv).evaluate(node => {
      const {data} = node.getContext('2d').getImageData(0, node.height / 2, node.width, 1);
      return data.filter((value, index) => index % 4 === 3 && value > 100).length;
    });
    assert.ok(Math.abs(beforeRotation - afterRotation) < 3, `El giro deformó el trazo: ${beforeRotation} → ${afterRotation}`);
    await viewport(artist, 568, 320);
    await artist.locator(`canvas.editable[width="${horizontalWidth}"]`).waitFor();
    await Promise.all([tv, secondTv, artist].map(page => page.waitForFunction(canvasHasInk)));
    await secondTv.reload();
    await secondTv.locator('[data-role=tv]').click();
    await secondTv.waitForFunction(canvasHasInk);
    assert.equal(await secondTv.getByRole('button', {name: 'Activar sonidos'}).getAttribute('aria-pressed'), 'false');
    await artist.getByRole('button', {name: 'Borrar todo el dibujo'}).click();
    await Promise.all([artist, tv, secondTv].map(page => page.waitForFunction(canvasIsEmpty)));
    const rect = await canvas(artist).boundingBox();
    await artist.touchscreen.tap(rect.x + rect.width * .5, rect.y + rect.height * .5);
    await secondTv.waitForFunction(canvasHasInk);
    await artist.reload();
    await artist.waitForFunction(canvasHasInk);
    assert.equal(await artist.locator('.studio-answer').textContent(), word);
    const input = guesser.getByLabel('Tu intento');
    await viewport(guesser, 390, 844);
    const supportsFullscreen = await guesser.evaluate(() => document.fullscreenEnabled);
    if (supportsFullscreen) {
      await fits(guesser, '#fullscreen .ui-icon');
      await guesser.locator('#fullscreen').click();
      await guesser.locator('#rotate-screen').waitFor();
      await guesser.evaluate(() => {
        Object.defineProperty(screen.orientation, 'lock', {configurable: true, value: async mode => {
          window.orientationRequested = mode;
        }});
      });
      await guesser.locator('#rotate-screen').click();
      assert.match(await guesser.evaluate(() => window.orientationRequested), /^(portrait|landscape)$/);
      await guesser.evaluate(() => document.exitFullscreen());
      await guesser.locator('#rotate-screen').waitFor({state: 'visible'});
    }
    await input.focus();
    await viewport(guesser, 390, 285);
    await guesser.locator('body.keyboard-open').waitFor();
    await fits(guesser, '.guess-form');
    await viewport(guesser, 390, 165);
    await guesser.locator('body.keyboard-short').waitFor();
    await fits(guesser, '.guess-form');
    if (supportsFullscreen) await fits(guesser, '#fullscreen .ui-icon');
    await viewport(guesser, 390, 285);
    await input.fill('respuesta inventada');
    await input.press('Enter');
    await guesser.getByText('respuesta inventada').waitFor();
    const celebration = guesser.getByRole('dialog', {name: '¡Has acertado!'});
    assert.equal(await celebration.count(), 0);
    await input.fill('borrador');
    const soundControl = guesser.locator('#sound-toggle');
    await soundControl.focus();
    await tv.locator('.revealed-letter').first().waitFor({timeout: 30000});
    await guesser.locator('.revealed-letter').first().waitFor();
    assert.equal(await soundControl.evaluate(node => node === document.activeElement), true);
    assert.equal(await input.inputValue(), 'borrador');
    await input.fill(word.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase());
    await input.press('Enter');
    await celebration.waitFor();
    const continueButton = celebration.getByRole('button', {name: 'Continuar'});
    assert.equal(await continueButton.evaluate(node => node === document.activeElement), true);
    await fits(guesser, '.guess-celebration');
    for (const page of [tv, secondTv, artist]) {
      assert.equal(await page.locator('.guess-celebration[open]').count(), 0);
    }
    await tv.waitForFunction(() => window.resultAudio.some(duration => Math.abs(duration - .501) < .005));
    for (const page of [tv, secondTv]) {
      const ranking = page.locator('.turn-roster');
      for (const status of ['solved', 'artist']) {
        const row = ranking.locator(`[data-status="${status}"]`);
        await row.locator('.rank-gain').waitFor();
        assert.equal(await row.locator('.rank-gain').textContent(), `+${await row.locator('strong').textContent()}`);
      }
    }
    await tv.locator('.turn-roster [data-status=solved] .rank-position').waitFor();
    assert.equal(await tv.locator('.turn-roster [data-status=solved] .rank-position').textContent(), '#1');
    const awarded = await tv.locator('.turn-roster [data-status=solved] .rank-score strong').textContent();
    assert.equal(await celebration.locator('p').textContent(), `+${awarded} puntos`);
    await viewport(guesser, 568, 320);
    await fits(guesser, '.guess-celebration button');
    if (engine.name() === 'chromium') await continueButton.press('Escape');
    else await continueButton.click();
    await celebration.waitFor({state: 'hidden'});
    await guesser.getByText(`¡Has acertado! +${awarded} puntos`, {exact: true}).waitFor();
    assert.equal(await tv.locator('.turn-roster [data-status=artist] .rank-position').textContent(), '#2');
    assert.equal(await tv.locator('.studio-answer').textContent(), word);
    await tv.locator('.rank-gain').first().waitFor({state: 'detached'});
    await guesser.locator('.word-choice').waitFor();
    const secondWord = await guesser.locator('.word-options button').first().textContent();
    await viewport(guesser, 820, 420);
    await guesser.locator('.word-options button').first().click();
    await guesser.locator('canvas.editable').waitFor();
    assert.equal(await canvas(guesser).getAttribute('width'), '960');
    await artist.getByLabel('Tu intento').waitFor();
    assert.equal(await artist.getByLabel('Tu intento').evaluate(node => node === document.activeElement), true);
    await artist.getByLabel('Tu intento').fill(secondWord);
    await artist.getByLabel('Tu intento').press('Enter');
    await artist.getByRole('dialog', {name: '¡Has acertado!'}).waitFor();
    await tv.getByRole('heading', {name: '¡Tenemos ganador!'}).waitFor();
    assert.equal(await tv.locator('.winner-card').count(), 1);
    await artist.getByRole('heading', {name: '¡Ganaste!'}).waitFor();
    assert.equal(await artist.locator('.guess-celebration[open]').count(), 0);
    await guesser.getByRole('heading', {name: 'Perdiste…'}).waitFor();
    for (const page of [artist, guesser]) assert.equal(await page.locator('.results-roster').count(), 0);
    await tv.waitForFunction(() => window.resultAudio.some(duration => duration > 1));
    assert.deepEqual(errors, []);
    console.log(`${engine.name()} · Artistísimos · ${sizes.length} tamaños, dos TV, dibujo, pistas, chat, reconexión y resultados`);
  } finally {
    await browser.close();
  }
}

try {
  const dictionary = await fetch(base + '/games/artistisimos/data/words.json');
  assert.equal(dictionary.status, 404);
  const soundFiles = ['turn', 'hint', 'solved', 'reveal', 'tick', 'victory', 'defeat'];
  for (const [asset, type] of [['cover.jpg', 'image/jpeg'], ...soundFiles.map(name => [`audio/${name}.wav`, 'audio/wav'])]) {
    const response = await fetch(`${base}/games/artistisimos/assets/${asset}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), type);
    await response.body.cancel();
  }
  const results = await Promise.allSettled([play(chromium), play(webkit)]);
  const failures = results.filter(result => result.status === 'rejected').map(result => result.reason);
  if (failures.length) throw new AggregateError(failures, 'Fallaron pruebas de Artistísimos');
} finally {
  center.kill('SIGTERM');
  assert.deepEqual(await stopped, [0, null]);
}

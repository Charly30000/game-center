import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';

const { chromium, webkit } = createRequire('/qa/package.json')('playwright');
const center = fork(new URL('../../server/index.mjs', import.meta.url), [], {
  env: { ...process.env, PORT: '0' },
});
const stopped = once(center, 'exit');
const [{ port }] = await once(center, 'message');
const base = 'http://127.0.0.1:' + port;
const games = await (await fetch(base + '/api/games')).json();
const count = (page, n, max) => page.getByText(`${n}/${max} jugadores`, { exact: true }).waitFor();

async function openRoom(page, game, max) {
  await page.goto(base);
  await page.getByRole('button', { name: new RegExp(game.title) }).click();
  await page.waitForURL('**/games/' + game.id + '/');
  if (game.id !== 'bingo') {
    const room = page.locator('[data-room]').first();
    assert.match(await room.locator('small').innerText(), new RegExp('0/' + max + ' jugadores'));
    await room.click();
    await page.waitForURL('**/?room=*');
  }
  await count(page, 0, max);
}

async function profile(page, url, name) {
  await page.goto(url);
  await page.locator('[data-role=player]').click();
  await page.locator('#player-name').fill(name);
  await page.locator('#profile').getByRole('button', { name: /Confirmar/ }).click();
  await page.locator('#profile').waitFor({ state: 'hidden' });
}

async function checkDeviceToolbar(page, close) {
  const viewport = page.viewportSize();
  const toolbar = page.locator('.device-toolbar');
  const selectors = ['h1', '[data-room-count]', close];
  const [title, count, button] = await Promise.all(selectors.map(selector => toolbar.locator(selector).boundingBox()));
  const layout = JSON.stringify({ game: page.url(), viewport, title, count, button });
  for (const rect of [title, count, button]) {
    assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= viewport.width + 1 &&
      rect.y >= 0 && rect.y + rect.height <= viewport.height + 1, layout);
  }
  const middle = rect => rect.y + rect.height / 2;
  assert.ok(Math.abs(middle(title) - middle(count)) < 2 && Math.abs(middle(title) - middle(button)) < 2, layout);
  assert.ok(title.x + title.width <= count.x + 1 && count.x + count.width <= button.x + 1, layout);
  assert.equal(await toolbar.locator('h1').evaluate(node => {
    const text = document.createRange();
    text.selectNodeContents(node);
    return text.getClientRects().length;
  }), 1, layout);
}

async function play(browser, game, max) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const phones = await Promise.all([390, 320, 390].map(width => browser.newContext({
    viewport: { width, height: width === 320 ? 568 : 844 }, isMobile: true, hasTouch: true,
  })));
  const errors = [];
  try {
    const [tv, guest, first, second] = await Promise.all([context, ...phones].map(ctx => ctx.newPage()));
    for (const page of [tv, guest, first, second]) {
      page.setDefaultTimeout(12000);
      page.on('pageerror', error => errors.push(error.message));
    }
    await openRoom(tv, game, max);
    const url = tv.url();
    await guest.goto(url);
    await count(guest, 0, max);
    const close = game.id === 'bingo' ? '#close-room' : '[data-action=close-room]';
    await checkDeviceToolbar(tv, close);
    await checkDeviceToolbar(guest, close);
    for (const viewport of [{ width: 320, height: 568 }, { width: 568, height: 320 }]) {
      await guest.setViewportSize(viewport);
      await guest.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await checkDeviceToolbar(guest, close);
    }
    await guest.locator(close).click();
    await guest.locator('#modal-cancel').click();
    await count(guest, 0, max);

    await tv.locator('[data-role=tv]').click();
    const effects = tv.locator('#effects');
    await Promise.race([effects.waitFor(), tv.locator('#sound-toggle').waitFor()]);
    if (await effects.isVisible()) await effects.uncheck();
    await profile(first, url, 'Alicia');
    await count(guest, 1, max);
    await profile(second, url, 'Raquel');
    await count(guest, 2, max);
    if (game.id === 'imperio-urbano') {
      await first.locator('[data-piece="0"]').click();
      await second.locator('[data-piece="1"]').click();
    }
    if (game.id !== 'bingo') {
      const listing = await context.newPage();
      await listing.goto(base + '/games/' + game.id + '/');
      await listing.locator('[data-room] small').filter({ hasText: '2/' + max + ' jugadores' }).waitFor();
      await listing.close();
    }
    await first.reload();
    await first.getByText('En directo', { exact: true }).waitFor({ state: 'attached' });
    await first.locator('#profile, [data-role=player]').waitFor({ state: 'hidden' });
    await count(guest, 2, max);
    await tv.locator(game.id === 'bingo' ? '#start' : '[data-action=start]').click();
    await tv.locator('#modal-confirm').click();
    const board = {
      bingo: '#app[data-screen=tv-game]',
      domino: '#app .domino-game',
    }[game.id] || '#app[data-screen=playing]';
    await tv.locator(board).waitFor();

    await guest.locator(close).click();
    await guest.locator('#modal-confirm').click();
    if (game.id === 'bingo') {
      for (const page of [tv, first, second, guest]) await count(page, 0, max);
    } else {
      for (const page of [tv, first, second, guest]) {
        await page.locator('[data-room]').first().waitFor();
        assert.notEqual(await page.locator('[data-room]').first().getAttribute('href'), './' + new URL(url).search);
        assert.equal(new URL(page.url()).search, '');
      }
    }
    assert.deepEqual(errors, [], game.title);
    console.log(browser.browserType().name() + ' · ' + game.title + ' · catálogo, cupo, reconexión, inicio y cierre');
  } finally {
    await Promise.all([context, ...phones].map(ctx => ctx.close()));
  }
}

try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      for (const game of games) await play(browser, game, Number(game.players.match(/–(\d+)/)[1]));
    } finally { await browser.close(); }
  }
} finally {
  center.kill('SIGTERM');
  assert.deepEqual(await stopped, [0, null]);
}

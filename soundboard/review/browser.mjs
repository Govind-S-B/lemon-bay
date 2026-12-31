// Optional real-time smoke test. Run with an isolated Chrome profile supplied by Playwright.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.addInitScript(() => {
    window.events = [];
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...t) {
      window.events.push([this.buffer.length, this.buffer.sampleRate, !!this.loop, t[0]]);
      return play.apply(this, t);
    };
  });
  const url = process.argv[2];
  await p.goto(url);
  await p.waitForSelector('#desk:not([inert])');
  const click = (id) => p.locator(id).click();
  const label = (id) => p.locator(id).innerText();
  const wait = (ms) => p.waitForTimeout(ms);
  const count = () => p.evaluate(() => events.length);
  const report = async () => console.log(await label('#now'), await label('#time'), await count());
  assert.equal(await p.locator('#Score').inputValue(), '5');
  assert.equal(await p.locator('#Effects').inputValue(), '35');
  assert.equal(await p.locator('#pads button').count(), 7);
  assert.equal(await p.locator('#cues button').count(), 26);
  for (const width of [320, 375, 390, 768, 1280]) {
    await p.setViewportSize({ width, height: 875 });
    for (const name of ['score', 'listen', 'live']) {
      await click('[data-mode=' + name + ']');
      assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth), name + ' at ' + width);
    }
  }
  await click('#play');
  await p.waitForFunction(() => document.querySelector('#now').textContent.includes('Cue'));
  const first = await label('#now');
  await click('#play');
  await wait(100);
  const t = await label('#time');
  await wait(1250);
  assert.equal(await label('#time'), t);
  await click('#play');
  await click('#pads button:first-child');
  await click('#copy');
  const link = await p.evaluate(() => navigator.clipboard.readText());
  assert.ok(link.includes('events='));
  assert.equal(new URL(link).searchParams.get('score'), '0.05');
  assert.equal(new URL(link).searchParams.get('effects'), '0.35');
  await p.goto(link);
  await p.waitForSelector('#desk:not([inert])');
  await click('#play');
  await wait(900);
  assert.equal(await label('#now'), first);
  assert.equal(await count(), 2);
  await click('#jump');
  await wait(420);
  assert.equal(await label('#title'), 'Citrus Dash');
  await click('#jump');
  await wait(1450);
  assert.ok((await label('#now')).startsWith('Cue'));
  await report();
  await click('[data-mode=score]');
  await click('#dash');
  assert.equal(await label('#title'), 'Citrus Dash');
  await click('#dash');
  await click('#cues button:nth-child(2)');
  await click('#edges button:nth-child(2)');
  await wait(5600);
  assert.ok((await label('#now')).includes('In the lee'));
  await report();
  await click('[data-flow=repeat]');
  const repeats = await count();
  await wait(6400);
  assert.equal(await count(), repeats + 1);
  await click('[data-flow=once]');
  await click('#cues button:last-child');
  await wait(7550);
  assert.match(await label('#play'), /Play/);
  await click('#scope summary');
  for (let i = 1; i <= 7; i++) {
    await p.keyboard.press(String(i));
    await wait(i === 4 ? 860 : 110);
  }
  assert.match(await label('#stats'), /dBFS/);
  await click('[data-mode=listen]');
  if (process.env.LOCAL_REFS) {
    for (let i = 1; i <= 9; i++) {
      await click('#refs button:nth-child(' + i + ')');
      await p.waitForFunction(() => !document.querySelector('#now').textContent.includes('Preparing'));
      assert.doesNotMatch(await label('#now'), /missing/);
    }
    await click('#blind');
    await p.selectOption('#pair', '3');
    await click('[data-take="2"]');
    await p.waitForFunction(() => document.querySelector('#now').textContent === 'Take B', null, { timeout: 8500 });
    assert.match(await label('#answer'), /hidden/);
    await click('#reveal');
    assert.match(await label('#answer'), /The Little Ferry/);
  }
  await report();
  await click('[data-mode=live]');
  await click('#scenes button:nth-child(4)');
  await wait(5700);
  assert.equal(await label('#title'), 'Citrus Dash');
  await wait(21300);
  assert.notEqual(await label('#title'), 'Citrus Dash');
  assert.match(await label('#feed'), /Win · Collect/);
  await report();
  await p.keyboard.press('Escape');
  const before = await count();
  await wait(8100);
  assert.equal(await count(), before);
  assert.deepEqual(errors, []);
  console.log('Board tests passed');
} finally {
  await browser.close();
}

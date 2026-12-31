// Fresh browser profile. Advance the game clock past the wait for the first coach.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('Audio unavailable')) errors.push(m.text().slice(0, 220));
    });
    p.on('pageerror', (e) => {
      console.log(e);
      errors.push(e.message);
    });
    await p.addInitScript(() => {
      window.output = [];
      window.jump = 0;
      const now = Date.now;
      Date.now = () => now() + window.jump;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...a) {
        const data = this.buffer.getChannelData(0);
        output.push([
          this.buffer.sampleRate,
          this.buffer.length,
          this.loop,
          Math.round(this.context.currentTime * 100) / 100,
          Math.round(1000 * data.slice(0, 4000).reduce((x, v) => Math.max(x, Math.abs(v)), 0)),
        ]);
        return start.apply(this, a);
      };
      const Audio = AudioContext;
      window.AudioContext = class extends Audio {
        constructor(...a) {
          super(...a);
          window.device = this;
        }
      };
    });
    await p.goto(process.argv[2] || 'http://127.0.0.1:4186/');
    await p.waitForSelector('#speaker:visible').catch(async (e) => {
      console.log(errors, await p.locator('body').innerText());
      throw e;
    });
    await p.waitForFunction(() => !!window.lemonDebug);

    await p.click('#first-stand');
    await p.click('[data-do="confirm"]');
    const state = await p.evaluate(async () => ({ r: (await lemonDebug.saves.state(lemonDebug.saves.id)).rush }));
    assert.ok(state.r.first);
    const to = async (t) => {
      await p.evaluate((t) => {
        jump += t - Date.now();
        dispatchEvent(new Event('resize'));
      }, t);
      await p.waitForTimeout(550);
    };
    await to(state.r.first + 9000);

    const coin = p.locator('.bubble').first();
    const box = await coin.boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height + 38);
    assert.equal(await p.evaluate(() => output.length), 2);
    await to(state.r.first + 12050);
    await to(state.r.first + 18100);
    assert.equal(await p.evaluate(() => output.length), 3);
    await p.click('button[data-do="rush"]:visible');
    await p.waitForSelector('[data-tap]');

    const round = await p.evaluate(() => {
      const results = [];
      for (let i = 0; i < 35; i++) {
        const cells = Array.from(document.querySelectorAll('[data-tap]'));
        const type = ['lemons', 'strawberries', 'grapes', 'pears'].indexOf(
          document.querySelector('.order-fruit').textContent.trim(),
        );
        const target =
          i === 0
            ? cells.find((b) => +b.value !== type)
            : cells.find((b) => +b.value === type && b.ariaLabel.includes('group'));
        if (!target) throw Error([type, cells[0]?.ariaLabel]);
        target.click();
        jump += 205;
        results.push(document.querySelector('.rush-score').textContent.slice(0, 22));
      }
      jump += 24000;
      return results.slice(-2);
    });
    console.log('round', round);
    await p.waitForSelector('.rush-result');
    assert.equal(await p.locator('.rush-result h3').innerText(), 'Rush Hour won!');
    await p.click('[data-practice]');
    await p.waitForSelector('[data-tap]');
    await p
      .locator('[data-tap]')
      .first()
      .evaluate((b) => b.click());
    await p.evaluate(() => (jump += 25000));
    await p.waitForSelector('.rush-result');
    await p.click('.rush-result [data-do="close"]');
    await p.waitForTimeout(2000);
    const data = await p.evaluate(() => output);
    console.log(
      'events',
      data.filter((x) => x[1] !== 4900),
      'taps',
      data.filter((x) => x[1] === 4900).length,
    );
    await p.click('#speaker');
    await p.waitForFunction(() => device.state === 'closed');
    assert.equal(await p.locator('#speaker').getAttribute('aria-pressed'), 'false');
    await p.click('#speaker');
    await p.waitForFunction(() => device.state === 'running');
    assert.equal(await p.locator('#speaker').getAttribute('aria-pressed'), 'true');
    assert.equal(data.filter((x) => x[2]).length, 2);
    assert.equal(data.filter((x) => x[1] === 4900).length, 36);
    assert.equal(data.filter((x) => x[1] === 36000).length, 4);
    await p.click('#speaker');
    await p.reload();
    await p.waitForSelector('#speaker:visible');
    assert.equal(await p.locator('#speaker').getAttribute('aria-pressed'), 'false');
    assert.equal(await p.evaluate(() => window.output.length), 0);
    assert.deepEqual(errors, []);
    console.log('Build, collect, coach, round, win, practice, return, mute and restore passed');
  } finally {
    await b.close();
  }
})();

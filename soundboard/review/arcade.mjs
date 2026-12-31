// Run real arcade dialogs in an empty page. The test advances only their clock.
// Compare every buffer scheduled by the packed game with the base sounds.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const url = new URL('test-arcade.html', process.argv[2]);
  await p.route(url.href, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<button id="go">Start</button><button hidden id="sound"></button><dialog></dialog>',
    }),
  );
  await p.goto(url.href);
  await p.evaluate(async () => {
    const { enableSound } = await import('./src/runtime/sound.js');
    await enableSound(document.querySelector('#sound'));
    window.epoch = 452000;
    Date.now = () => window.epoch;
  });
  await p.waitForSelector('#sound:visible', { timeout: 4000 });
  await p.click('#go');
  const report = await p.evaluate(async () => {
    const { play } = await import('./src/minigames/play.js');
    const { games, cluster } = await import('./src/minigames/games.js');
    const { effect } = await import('./audio/effects.js');
    const { seeded } = await import('./soundboard/scenes.js');
    const panel = document.querySelector('dialog');
    const results = [],
      buffers = [];
    const native = AudioBufferSourceNode.prototype.start;
    // Disconnect during fast-forward so all the taps never play at once.
    AudioBufferSourceNode.prototype.start = function (...args) {
      buffers.push(this.buffer);
      this.disconnect();
      return native.apply(this, args);
    };
    let state = window.epoch;
    const random = () => (state = (1664525 * state + 1013904223) >>> 0) / 4294967296;
    random(); // initial music delay
    const reference = new OfflineAudioContext(1, 1, 24000);
    for (const kind of Object.keys(games)) {
      let g;
      const make = games[kind];
      games[kind] = (...args) => (g = make(...args));
      Math.random = seeded(271);
      const counts = { kind, match: 0, miss: 0, payout: 0 };
      function check(pass, reason) {
        if (!pass) throw new Error(kind + ' ' + reason + ' at ' + g?.score + ', chain ' + g?.chain);
      }
      function verify(id) {
        const b = buffers.shift();
        check(b, 'missing sound ' + id);
        if (id === 7) check(b.duration === 24, 'expected Rush');
        else {
          const expected = effect(reference, id, random).getChannelData(0);
          const actual = b.getChannelData(0);
          check(actual.length === expected.length && actual.every((v, j) => v === expected[j]), 'wrong sound ' + id);
          counts[id === 0 ? 'payout' : id === 5 ? 'match' : 'miss']++;
        }
        check(!buffers.length, 'stacked sound');
      }
      const round = play(panel, { kind, name: kind }, window.epoch, () => true);
      for (const practice of [false, true]) {
        if (practice) panel.querySelector('[data-practice]').click();
        verify(7);
        const opened = window.epoch;
        function step(dt, i) {
          const before = g.feedback;
          window.epoch += dt;
          round.update(window.epoch);
          if (i !== undefined) panel.querySelector('[data-tap="' + i + '"]').click();
          if (before !== g.feedback && g.feedback.points) verify(g.feedback.points > 0 ? 5 : 6);
          else check(!buffers.length, 'unjudged input played a sound');
        }
        // Force one real penalty. Unknown mismatches in Market Pairs are neutral.
        step(600);
        if (kind === 'market') {
          const other = g.cells.findIndex((v) => v !== g.cells[0]);
          for (let i = 0; i < 2; i++) {
            step(650, 0);
            step(180, other);
          }
        } else if (kind === 'coffee') {
          step(0, 0);
          step(120, 0);
        } else if (kind === 'factory') {
          while (g.aligned) step(16);
          step(0, 0);
        } else
          step(
            0,
            {
              press: () => g.cells.findIndex((v) => v !== g.fruit),
              news: () => (g.target + 1) % 6,
              pizza: () => (g.order[0] + 1) % 4,
              tower: () => g.cells.indexOf(2),
            }[kind](),
          );
        check(g.feedback?.points < 0, 'no penalty');
        while (g.score < g.goal && !g.result) {
          const old = g.score;
          step(Math.max(200, g.lock - (window.epoch - opened) + 1));
          if (kind === 'coffee') {
            step(0, 0);
            step(g.line * g.rate, 0);
          } else if (kind === 'factory') {
            while (!g.result && g.error > 1.5) step(16);
            step(0, 0);
          } else if (kind === 'market') {
            const i = g.cells.findIndex((_, j) => !g.found.includes(j));
            step(0, i);
            step(180, g.cells.lastIndexOf(g.cells[i]));
          } else
            step(
              0,
              {
                press: () =>
                  g.cells
                    .map((v, i) => (v === g.fruit ? cluster(g.cells, i) : []))
                    .sort((a, b) => b.length - a.length)[0][0],
                news: () => g.target,
                pizza: () => g.order[g.index],
                tower: () => g.cells.indexOf(g.next),
              }[kind](),
            );
          check(g.score > old, 'failed scoring move');
        }
        check(g.chain >= 8 && g.score >= g.goal, 'missed chain or goal');
        step(25000);
        await new Promise((r) => setTimeout(r, 340));
        check(panel.querySelector('.rush-result.victory'), 'no win');
        if (!practice) verify(0);
        else check(!buffers.length, 'payout in practice');
      }
      round.dispose();
      panel.close();
      check(!buffers.length, 'duplicate payout on exit');
      results.push(counts);
    }
    return results;
  });
  console.table(report);
  assert.equal(report.length, 7);
  assert.ok(report.every((row) => row.miss === 2 && row.match >= 16 && row.payout === 1));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

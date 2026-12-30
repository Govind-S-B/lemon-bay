import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { regime } from './test.mjs';
import { clock } from '../../clock.mjs';
import { step } from '../strategy/rules.mjs';
const read = (k) => JSON.parse(readFileSync(new URL('./' + k + '.json', import.meta.url)));
for (const c of ['654', '555']) {
  const rule = regime(c);
  for (const k of ['factory', 'tower', 'market', 'coffee', 'pizza', 'news', 'press'])
    for (let t = 0; t < 100; t++) {
      const level = rule.unlocked(k, 10, t);
      assert.ok(Math.abs(rule.gain(level + 60, k) / rule.gain(level, k) / 8 ** 12 - 1) < 1e-10);
    }
  const b = read('challenge-' + c);
  assert.equal(b.roster.length, 19);
  for (const file of ['final-' + c + '-160', ...['80', '160', '240'].map((n) => 'robust-' + c + '-' + n)]) {
    const d = read(file);
    assert.equal(d.rows.length, 40);
    assert.equal(d.leaders.length, 60);
    for (const [t, l] of d.leaders.entries()) {
      const ranked = [...d.rows].sort((x, y) => y.stages[t].median - x.stages[t].median);
      const best = ranked.find((r) => r.id === l.top);
      assert.ok(best.stages[t].median >= ranked[0].stages[t].median * (1 - 1e-6));
      if (file.startsWith('final')) {
        const r = b.byTier[t];
        assert.equal(r.top, l.top);
        assert.ok(b.roster.includes(r.best64) && r.uplift >= 1 - 1e-6);
        assert.ok(Math.abs((r.median64 * r.ratio) / best.stages[t].median - 1) < 2e-6);
      }
      for (const r of ranked) {
        const x = r.stages[t];
        assert.ok(x.median >= (r.stages[t - 1]?.median || 0));
        assert.ok(x.spendShare > 0 && x.spendShare <= 1.000001 && x.clip >= 0 && x.clip <= 1);
        assert.ok(Math.abs((x.median * x.room * 3600) / (512 * rule.cap(t)) - 1) < 2e-6);
      }
    }
  }
  for (const style of ['journey', 'saving']) {
    const d = read(style + '-' + c);
    assert.equal(d.trials, 512);
    for (const branch of d.results) {
      assert.equal(branch.rows.length, 9);
      assert.equal(branch.leaders.length, 60);
      for (const [t, n] of branch.leaders.entries()) {
        const winning = branch.rows.find((x) => x.name === n).stage[t].median;
        for (const r of branch.rows) {
          const m = r.stage[t];
          assert.ok(m.p10 <= m.median && m.p90 >= m.median && m.median >= winning - 1e-4);
          assert.ok(m.median >= (r.stage[t - 1]?.median || 0));
          if (style === 'saving' && !t) assert.equal(m.median, r.firstFee);
        }
      }
    }
  }
}
const events = [
  [2, 64, true],
  [2 / step, 64, true],
];
const exact = clock(events, 0, 512, null, 5);
assert.ok(Math.abs(exact.hours * 3600 - (59 + 64 * step) / 2) < 1e-10);
assert.equal(clock(events, 8, 512).hours, 8);
assert.equal(clock(events, 8, 64).hours, 16);
console.log('Matched the 60-stage leaders, both starting policies, all clock modes and all 19 Tower controls.');

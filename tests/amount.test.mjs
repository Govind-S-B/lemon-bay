import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, investment, output, shops } from '../game/economy.js';
import { amount } from '../game/panels.js';

test('coin labels keep US separators, signed zero and compact rollovers', () => {
  const regular = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  const check = (x) => assert.equal(amount(x), (Math.abs(x) < 1e6 ? regular : compact).format(x), String(x));
  for (const x of [0, 1, 999, 1000, 1250, 9999, 10000, 999999, 1e6, 1e9, 1e12, 4e14]) {
    check(x);
    check(-x);
  }
  for (const unit of [1e5, 1e8, 1e11]) {
    for (const tenth of [10, 11, 99, 999, 9998, 9999]) {
      const tie = (tenth + 0.5) * unit;
      for (const delta of [-1, 0, 1]) check(tie + delta);
    }
  }
  for (const id of [...shops, 'vault']) {
    const limit = id === 'vault' ? 20 : 40;
    for (let level = 1; level <= limit; level++) {
      for (const count of [1, 5]) check(investment(id, level, count).cost);
      if (id !== 'vault') {
        check(output(id, level));
        check(output(id, level) / catalog[id].cycle);
      }
    }
  }
});

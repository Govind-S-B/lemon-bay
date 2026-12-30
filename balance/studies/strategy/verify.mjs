// Check each bound against exhaustive legal upgrade choices on small boards.
import assert from 'node:assert/strict';
import { compile } from '../../layouts.mjs';
import { sampler } from '../../rolls.mjs';
import { investment, production } from '../../baseline/economy.js';
import { model, price, gain, cap } from './rules.mjs';
import { allocator } from './spend.mjs';

const limits = [0.5, 1, 1.8, 2.3, 3, 4.2, 5.7, 9];
const scenario = {
  id: 'control',
  sites: [
    { kind: 'pizza', plot: [-5, 0] },
    { kind: 'tower', plot: [-0.5, -0.5] },
    { kind: 'factory', plot: [4.5, -0.5] },
  ],
};
const board = compile(scenario);
const roll = sampler(board, 127);
const allocate = allocator(model, limits);
for (let rep = 0; rep < 4; rep++) {
  roll.draw();
  const state = { cost: roll.construction, total: roll.total, level: [1, 1, 1], rates: Array.from(roll.rate) };
  for (const t of [0, 1, 2, 3, 4, 5, 10, 50]) {
    const bounds = allocate(board, roll, t);
    const rows = board.nodes.map(({ kind, i }) => {
      const d = roll.discount[i];
      const options = [];
      for (let level = 1, cost = 0; ; level++) {
        const n = level - 40;
        if (n > 0 && price(kind, d, n) > cap(t) * (1 + 1e-12)) break;
        if (level > 1) cost += n > 0 ? price(kind, d, n) : investment(kind, level - 1, 1, d).cost;
        const rate =
          ((roll.rate[i] * production(kind, Math.min(level, 40)).rate) / production(kind).rate) *
          (n > 0 ? gain(n) : 1);
        options.push({ cost, rate });
      }
      return options;
    });
    const opt = limits.map(() => 0);
    for (const a of rows[0])
      for (const b of rows[1])
        for (const c of rows[2]) {
          const cost = roll.construction + a.cost + b.cost + c.cost;
          const rate = a.rate + b.rate + c.rate;
          for (let i = 0; i < limits.length; i++) if (cost <= cap(t) * limits[i]) opt[i] = Math.max(opt[i], rate);
        }
    for (const [i, [lower, upper]] of bounds.entries()) {
      assert.ok(lower <= opt[i] * (1 + 1e-9));
      assert.ok(upper >= opt[i] * (1 - 1e-9));
    }
    allocate.advance(board, roll, t, limits[4], state);
    assert.ok(state.total <= opt[4] * (1 + 1e-9));
    assert.ok(state.cost <= limits[4] * cap(t));
  }
}
console.log('Checked 256 allocation bounds and 32 carried purchases against exhaustive search.');

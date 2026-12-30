// A time-based check on the escalating price gate. Sunk portfolios start at 40.
// No rebuilds, no free reassignment between tiers, no grant of outside money.
// Prices, rates and the bank share a denomination equal to the current price gate.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { compile, readLayouts } from './layouts.mjs';
import { sampler } from './rolls.mjs';
import { hash, stats } from './stats.mjs';
import { model, layouts } from './studies/strategy/rules.mjs';
import { prepare, shared } from './studies/share/bonus.mjs';
import { timer, clock } from './clock.mjs';
const get = (file) => JSON.parse(readFileSync(new URL('./studies/' + file + '.json', import.meta.url)));
const ids = [
  'pure-64',
  'frontier-64',
  'frontier-47',
  'adaptive-59',
  'convert-47-factory-24',
  'blend-2',
  'blend-3',
  'red-row-0-all-40',
  'red-row-0-lemon-100',
  'red-row-0-pizza-100',
  'red-split-all-40-spread-8',
  'red-split-all-40-spread-16',
];
const source = [
  ...readLayouts(),
  ...layouts,
  ...get('share/layouts'),
  ...get('challengers/layouts'),
  ...get('challengers/mixes'),
];
const trials = +(process.argv[2] || 512);
const purchases = timer(model);
const setups = [
  ['guaranteed', 1, 1.31, true],
  ['shared', 0.4, 1.5, true],
  ['tower', 0.4, 1.5, false],
];
const rows = [];
for (const id of ids) {
  const board = compile(source.find((x) => x.id === id)),
    offers = prepare(board);
  for (const [key, q, b, share] of setups)
    for (const [fee, patience] of [
      [16, 1],
      [64, 1],
      [64, 3],
      [160, 1],
    ]) {
      const s = sampler(board, hash('scheduled:' + id));
      const result = { active: [], overnight: [], small: [], waste: [], smallWaste: [], bundles: [] };
      for (let j = 0; j < trials; j++) {
        s.draw(q, b);
        const events = purchases(board, share ? shared(board, s, offers, b) : s, fee, patience);
        const a = clock(events, 0, 512),
          h = clock(events, 8, 512),
          z = clock(events, 8, 256);
        assert.ok(a.hours <= h.hours + 1e-7 && h.hours <= z.hours + 1e-7);
        result.active.push(a.hours);
        result.overnight.push(h.hours);
        result.small.push(z.hours);
        result.waste.push(h.waste);
        result.smallWaste.push(z.waste);
        result.bundles.push(events.length - 10);
      }
      const report = Object.fromEntries(Object.entries(result).map(([k, v]) => [k, stats(v).median]));
      rows.push({
        id,
        key,
        fee,
        patience,
        ...report,
        p10: stats(result.active).p10,
        p90: stats(result.active).p90,
      });
    }
}
for (const r of rows.filter((r) => r.key === 'guaranteed' && r.fee === 64 && r.patience === 1))
  console.log(r.id, r.active.toFixed(2), r.overnight, r.small, r.waste.toFixed(2), r.bundles);
writeFileSync(
  new URL('./results/timetable.json', import.meta.url),
  JSON.stringify({ trials, rows }, (k, v) => (typeof v === 'number' ? +v.toPrecision(8) : v), 2) + '\n',
);

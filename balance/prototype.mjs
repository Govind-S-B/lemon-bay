// Guaranteed Sponsorship with a smaller per-kind multiplier. Same 80-template
// screening inventory and upgrade logic as the stochastic shared-bonus test.
import { readFileSync, writeFileSync } from 'node:fs';
import { compile } from './layouts.mjs';
import { sampler } from './rolls.mjs';
import { hash, stats } from './stats.mjs';
import { prepare, shared } from './studies/share/bonus.mjs';
import { allocate, candidates } from './budget.mjs';
import { production } from './baseline/economy.js';
const trials = +(process.argv[2] || 2048),
  factor = +(process.argv[3] || 1.31);
const screen = JSON.parse(readFileSync(new URL('./studies/share/results.json', import.meta.url)));
const source = [
  ...candidates(),
  ...JSON.parse(readFileSync(new URL('./studies/share/layouts.json', import.meta.url))),
];
const all = screen.saved.map((x) => source.find((s) => s.id === x.id));
const budgets = screen.budgets,
  pure = screen.pure;
const levels = Array.from({ length: 41 }, (_, l) => (l ? production('tower', l).rate / 5500 : 0));
const table = all.map((layout) => {
  const b = compile(layout),
    offers = prepare(b),
    s = sampler(b, hash('lb:proto:2:' + b.id));
  const active = budgets.filter((x) => x >= b.gross);
  const rows = active.map(() => ({ other: [], rates: [], bounds: [] }));
  const stationary = [];
  for (let i = 0; i < trials; i++) {
    s.draw(1, factor);
    const a = shared(b, s, offers, factor);
    stationary.push(a.total);
    const plans = allocate(b, a, active);
    plans.forEach((plan, j) => {
      let other = 0;
      for (const n of b.nodes) if (n.kind !== 'tower') other += levels[plan.levels[n.i]] * a.rate[n.i];
      rows[j].other.push(other / plan.rate);
      rows[j].rates.push(plan.rate);
      rows[j].bounds.push(plan.ub);
    });
  }
  return {
    id: b.id,
    counts: b.counts,
    fixed: stats(stationary),
    budgets: rows.map((r, i) => ({
      budget: active[i],
      median: stats(r.rates).median,
      upper: stats(r.bounds).median,
      shopShare: stats(r.other).median,
    })),
  };
});
const rows = budgets.map((budget, i) => {
  const list = table
    .flatMap((b) => b.budgets.filter((v) => v.budget === budget).map((v) => ({ id: b.id, ...v })))
    .sort((a, b) => b.median - a.median);
  const best = list[0],
    within = list.filter((v) => v.median >= 0.95 * best.median);
  console.log(
    budget,
    best.id,
    Math.round(best.median),
    best.shopShare.toFixed(3),
    (best.median / pure[i].rate).toFixed(2),
    within.map((x) => x.id).join(' '),
  );
  return { budget, best, ratio: best.median / pure[i].rate, within5pct: within.map((x) => x.id) };
});
writeFileSync(
  new URL('./results/guaranteed-' + Math.round(100 * factor) + '.json', import.meta.url),
  JSON.stringify({ trials, factor, rows, table }, (k, v) => (typeof v === 'number' ? +v.toPrecision(9) : v), 2) +
    '\n',
);

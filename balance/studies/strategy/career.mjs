// A single village and one drop history per run. Every choice must work
// after the upgrades already bought. Compare with ideal fresh allocations.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { shops } from '../../baseline/economy.js';
import { compile } from '../../layouts.mjs';
import { sampler } from '../../rolls.mjs';
import { allocator } from './spend.mjs';
import { model, cap, layouts, pct, quantile, seed, unlocked, gain, factor, inventory } from './rules.mjs';
const dataset = JSON.parse(readFileSync(new URL('./stages.json', import.meta.url)));
assert.equal(dataset.inventory, inventory, 'Layout changed. Run stages.mjs again.');
const trials = dataset.allocatedTrials;
const units = 160;
const allocate = allocator(model, [units]);
const baseline = Array.from({ length: 5 }, (_, t) =>
  Math.max(...dataset.layouts.map((l) => l.stats[t + 1].envelopes[units][1])),
);
const byKind = () => Object.fromEntries(shops.map((k) => [k, 0]));
const log = () => ({
  income: [],
  levSpend: [],
  payback: [],
  growth: [],
  totals: byKind(),
  paid: byKind(),
  first: byKind(),
});
const results = [];
for (const layout of layouts) {
  const board = compile(layout);
  const roll = sampler(board, seed(board.id));
  const history = Array.from({ length: 10 }, log),
    aggregate = [];
  const snapshot = dataset.layouts.find((l) => l.id === layout.id);
  for (let run = 0; run < trials; run++) {
    roll.draw();
    const state = {
      cost: roll.construction,
      total: roll.total,
      level: board.nodes.map(() => 1),
      rates: Array.from(roll.rate),
    };
    let logsum = 0;
    for (let t = 0; t < history.length; t++) {
      const old = state.total,
        spent = state.cost;
      const { spending, first } = allocate.advance(board, roll, t, units, state);
      const h = history[t];
      assert.ok(state.cost <= units * cap(t));
      assert.ok(state.total > old && state.cost > spent);
      h.income.push(state.total);
      h.growth.push(state.total / old);
      h.levSpend.push(state.cost / cap(t));
      h.payback.push((state.cost - spent) / (state.total - old));
      h.first[first]++;
      for (const k of shops) h.paid[k] += (spending[k] || 0) / (state.cost - spent);
      let sum = 0;
      for (const { kind, i } of board.nodes) {
        assert.ok(state.level[i] <= 40 + unlocked(kind, roll.discount[i], t));
        if (state.level[i] >= 40)
          assert.ok(Math.abs((roll.rate[i] * factor * gain(state.level[i] - 40)) / state.rates[i] - 1) < 1e-8);
        h.totals[kind] += state.rates[i] / state.total;
        sum += state.rates[i];
      }
      assert.ok(Math.abs(sum / state.total - 1) < 1e-8);
      if (t < 5) logsum += Math.log(state.total / baseline[t]) / 5;
    }
    aggregate.push(Math.exp(logsum));
  }
  const dist = (m) => Object.fromEntries(shops.map((k) => [k, pct(m[k] / trials, 4)]));
  const metrics = history.map((h, t) => {
    const median = Math.round(quantile(h.income));
    if (t < 5) assert.ok(median <= snapshot.stats[t + 1].envelopes[units][1] + 1);
    return {
      t,
      median,
      interval: [Math.round(quantile(h.income, 0.4775)), Math.round(quantile(h.income, 0.5225))],
      ...(t < 5
        ? {
            shareOfBest: pct(median / baseline[t], 4),
            shareOfFresh: pct(median / snapshot.stats[t + 1].envelopes[units][1], 4),
          }
        : {}),
      growth: t ? pct(quantile(h.growth)) : null,
      paybackSeconds: t ? pct(quantile(h.payback)) : null,
      budgetUsed: pct(quantile(h.levSpend), 3),
      incomeShare: dist(h.totals),
      newMoneyShare: dist(h.paid),
      firstPurchase: dist(h.first),
    };
  });
  const avg = (arr) => Math.exp(arr.reduce((s, v) => s + Math.log(v) / arr.length, 0));
  const shares = metrics.slice(0, 5).map((m, j) => m.median / baseline[j]);
  results.push({
    id: layout.id,
    counts: board.counts,
    geometricMean: pct(avg(shares), 4),
    worst: pct(Math.min(...shares), 4),
    perRunMedian: pct(quantile(aggregate), 4),
    metrics,
  });
}
results.sort((a, b) => b.geometricMean - a.geometricMean);
const out = { inventory, trials, units, baseline, results };
writeFileSync(new URL('./career.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.table(
  results.map((l) => ({
    id: l.id,
    GM: l.geometricMean,
    min: l.worst,
    ...Object.fromEntries(l.metrics.slice(0, 5).map((m) => ['t' + m.t, pct(m.median / 1e9, 2)])),
  })),
);

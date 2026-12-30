/**
 * Is a changing Vault cap enough to change which shops earn their keep?
 * Run from any directory with node stages.mjs. No game state is mutated.
 */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { investment, shops } from '../../baseline/economy.js';
import { compile, expected } from '../../layouts.mjs';
import { allocator } from './spend.mjs';
import { sampler } from '../../rolls.mjs';

const trials = 10000;
import {
  step,
  seconds,
  base,
  weights,
  stages,
  cap,
  gain,
  unlocked,
  price,
  factor,
  layouts,
  pct,
  quantile,
  classRank,
  seed,
  inventory,
} from './rules.mjs';
const result = [];
const budgets = [80, 160, 240, 600];
const allocate = allocator({ gain, unlocked, price, cap, factor }, budgets);
const allocatedTrials = 2000;
for (const layout of layouts) {
  const board = compile(layout);
  const ref = expected(board);
  const roll = sampler(board, seed(board.id));
  const focus = board.id === 'alt-core36';
  const allocations = stages.map(() => budgets.map(() => [[], []]));
  const rates = stages.map(() => new Float64Array(trials));
  const budget = stages.map(() => 0);
  const decisions = stages.map(() => ({ leaders: {}, leadGain: [], leadPayback: [] }));
  const coeffs = board.nodes.map(({ kind: k }) =>
    Object.fromEntries(
      weights.map((d) => [
        d,
        stages.map((t) => {
          const n = unlocked(k, d, t),
            s = seconds * base(k) * (1 - d / 100);
          return {
            yield: factor * gain(n),
            gain: factor * (gain(n) - gain(n - 1)),
            price: price(k, d, n),
            spent: investment(k, 1, 39, d).cost + (s * (step ** n - 1)) / (step - 1),
          };
        }),
      ]),
    ),
  );
  for (let run = 0; run < trials; run++) {
    roll.draw();
    let top = stages.map(() => 0),
      topKind = stages.map(() => ''),
      topDelta = stages.map(() => 0);
    for (let i = 0; i < board.nodes.length; i++) {
      const r = roll.rate[i],
        co = coeffs[i][roll.discount[i]];
      for (let j = 0; j < stages.length; j++) {
        const item = co[j];
        rates[j][run] += r * item.yield;
        budget[j] += item.spent + roll.build[i] + board.nodes[i].hire;
        if (!focus || !j) continue;
        const roi = (r * item.gain) / item.price;
        if (roi > top[j]) {
          top[j] = roi;
          topKind[j] = board.nodes[i].kind;
          topDelta[j] = r * item.gain;
        }
      }
    }
    if (run < allocatedTrials)
      for (let j = 1; j < stages.length; j++) {
        const values = allocate(board, roll, stages[j]);
        assert.ok(Math.abs(values.at(-1)[0] / rates[j][run] - 1) < 1e-10);
        for (let b = 0; b < budgets.length; b++)
          for (let z = 0; z < 2; z++) allocations[j][b][z].push(values[b][z]);
      }
    if (focus)
      for (let j = 1; j < stages.length; j++) {
        const d = decisions[j];
        d.leaders[topKind[j]] = (d.leaders[topKind[j]] || 0) + 1;
        d.leadPayback.push(1 / top[j]);
        d.leadGain.push(topDelta[j] / rates[j - 1][run]);
      }
  }
  const stats = rates.map((arr, j) => {
    const avg = arr.reduce((a, b) => a + b) / trials;
    const d = decisions[j];
    const envelopes = j
      ? Object.fromEntries(
          budgets.slice(0, -1).map((b, i) => [b, allocations[j][i].map((a) => Math.round(quantile(a)))]),
        )
      : {};
    const interval = j
      ? [Math.round(quantile(allocations[j][1][0], 0.4775)), Math.round(quantile(allocations[j][1][1], 0.5225))]
      : null;
    return {
      t: stages[j],
      ...(j && { envelopes, interval160: interval }),
      mean: Math.round(avg),
      median: Math.round(quantile(arr)),
      spendInCaps: pct(budget[j] / trials / cap(stages[j])),
      ...(focus && j
        ? {
            bestByROI: classRank(d.leaders, trials),
            medianLeadGain: pct(quantile(d.leadGain), 5),
            medianPaybackSeconds: pct(quantile(d.leadPayback)),
          }
        : {}),
    };
  });
  result.push({ id: board.id, counts: board.counts, baseline: Math.round(factor * ref.total), stats, rates });
}

const summary = stages.slice(1).map((t, j) => {
  const idx = j + 1;
  const leaders = {};
  for (let i = 0; i < trials; i++) {
    const best = result.reduce((a, b) => (a.rates[idx][i] > b.rates[idx][i] ? a : b));
    leaders[best.id] = (leaders[best.id] || 0) + 1;
  }
  return {
    t,
    cap: Math.round(cap(t)),
    ordinaryLevels: Object.fromEntries(shops.map((k) => [k, 40 + unlocked(k, 0, t)])),
    highestMedian: result
      .map((r) => [r.id, r.stats[idx].median])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3),
    wins: classRank(leaders, trials),
  };
});
const output = {
  inventory,
  trials,
  allocatedTrials,
  seconds,
  step,
  summary,
  layouts: result.map(({ rates, ...other }) => other),
};
writeFileSync(new URL('./stages.json', import.meta.url), JSON.stringify(output, null, 2) + '\n');
writeFileSync(
  new URL('./blends.json', import.meta.url),
  JSON.stringify(layouts.filter((l) => l.id.startsWith('blend-'))) + '\n',
);
console.table(
  result.map(({ id, baseline, stats }) => ({
    id,
    L40: pct(baseline / 1e9, 1),
    ...Object.fromEntries(stats.slice(1).map((s) => ['C' + s.t, pct(s.median / 1e9, 1)])),
  })),
);
for (const b of budgets.slice(0, -1)) {
  for (let j = 1; j < stages.length; j++)
    console.log(
      b,
      stages[j],
      result
        .map((r) => [r.id, ...r.stats[j].envelopes[b].map((v) => pct(v / 1e9, 2))])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3),
    );
}

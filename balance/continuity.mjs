// Price-based Vault and mixed Sponsorship. Follow each village through 10 successive shop-spend limits.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { model, layouts, cap } from './studies/strategy/rules.mjs';
import { allocator } from './studies/strategy/spend.mjs';
import { shared, prepare } from './studies/share/bonus.mjs';
import { compile, readLayouts } from './layouts.mjs';
import { hash, stats } from './stats.mjs';
import { sampler } from './rolls.mjs';
import { shops } from './baseline/economy.js';
const all = readLayouts();
const templates = [
  ...layouts,
  ...all.filter((l) =>
    ['frontier-64', 'adaptive-59', 'pattern-rows', 'pattern-plus', 'adaptive-max-64'].includes(l.id),
  ),
  ...JSON.parse(readFileSync(new URL('./studies/share/layouts.json', import.meta.url))).filter(
    (x) => x.id.startsWith('convert') || x.id.startsWith('f36-') || x.id.startsWith('halo-'),
  ),
];
const trials = Number(process.argv[2] || 512);
const policies = [
  ['original', 0.4, 1.5, false],
  ['shared', 0.4, 1.5, true],
  ['guaranteed', 1, 1.31, true],
  ['guaranteed-towers', 1, 1.31, false],
];
const units = 160;
function rollForward(layout, policy) {
  const [name, q, b, share] = policy;
  const alloc = allocator(model, [units]),
    board = compile(layout),
    offers = prepare(board);
  const sample = sampler(board, hash('cont:12:' + board.id));
  const empty = () => Object.fromEntries(shops.map((k) => [k, 0]));
  const phase = Array.from({ length: 10 }, () => ({ income: [], share: empty(), hours: [], overfull: 0 }));
  for (let r = 0; r < trials; r++) {
    sample.draw(q, b);
    const s = share ? shared(board, sample, offers, b) : sample;
    const state = { cost: s.construction, total: s.total, level: board.nodes.map(() => 1), rates: [...s.rate] };
    for (let t = 0; t < phase.length; t++) {
      const m = phase[t],
        old = state.total;
      alloc.advance(board, s, t, units, state);
      assert.ok(state.cost <= cap(t) * units && state.total >= old);
      m.income.push(state.total);
      for (const n of board.nodes) m.share[n.kind] += state.rates[n.i] / state.total;
      const fill = (cap(t) * 256) / state.total / 3600;
      m.hours.push(fill);
      m.overfull += +(fill < 8);
    }
  }
  return {
    id: layout.id,
    counts: board.counts,
    metrics: phase.map((m) => ({
      income: stats(m.income).median,
      share: Object.fromEntries(shops.map((k) => [k, m.share[k] / trials])),
      hours: stats(m.hours).median,
      clip8: m.overfull / trials,
    })),
  };
}
const output = policies.map((policy) => {
  const results = templates.map((layout) => rollForward(layout, policy));
  const leaders = Array.from(
    { length: 10 },
    (_, t) => results.slice().sort((x, y) => y.metrics[t].income - x.metrics[t].income)[0],
  );
  const ranks = results
    .map((r) => {
      const ratios = r.metrics.map((m, t) => m.income / leaders[t].metrics[t].income);
      return {
        id: r.id,
        gm: Math.exp(ratios.reduce((s, x) => s + Math.log(x), 0) / 10),
        worst: Math.min(...ratios),
      };
    })
    .sort((a, b) => b.gm - a.gm);
  console.log(
    policy[0],
    ranks.slice(0, 3).map((r) => r.id + ' ' + r.gm.toFixed(2)),
    leaders
      .slice(0, 5)
      .map(
        (r, i) => r.id + ' ' + Math.round(r.metrics[i].income / 1e9) + 'B ' + r.metrics[i].hours.toFixed(1) + 'h',
      ),
  );
  return { policy, leaders: leaders.map((x) => x.id), ranks, results };
});
writeFileSync(
  new URL('./results/continuity.json', import.meta.url),
  JSON.stringify({ trials, units, output }, (k, v) => (typeof v === 'number' ? +v.toPrecision(7) : v)) + '\n',
);

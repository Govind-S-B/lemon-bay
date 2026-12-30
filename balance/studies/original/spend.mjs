import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { optimalPure } from '../pure.mjs';
import { allocate } from '../../budget.mjs';
import { stats, compare } from '../../stats.mjs';
import { inventory, board, cases, exact, roller } from './rules.mjs';
import { investment, production, shops } from '../../baseline/economy.js';
const levels = [1, 5, 10, 20, 30, 40];
const levelRates = Array.from({ length: 40 }, (_, i) => production('tower', i + 1).rate / 5500);
const costMap = new Map(
  shops.flatMap((k) =>
    [0, 15].map((d) => [k + d, Array.from({ length: 40 }, (_, i) => investment(k, 1, i, d).cost)]),
  ),
);
const budgets = [1e8, 1e9, 3e9, 1e11, 1e15].map((x) => optimalPure(x));
const trials = Number(process.argv[2] || 512);
const fixedTrials = Number(process.argv[3] || 8192);
const literal = JSON.parse(readFileSync(new URL('./fields.json', import.meta.url)));
const ids = new Set([
  'pure-64',
  'frontier-64',
  'max-64',
  'frontier-47',
  'frontier-30',
  'frontier-40',
  'alt-core36',
  'f16-8',
  'block-8',
  'block-12',
  'block-16',
  'block-24',
  'block-28',
  'f24-6',
  'f24-12',
  'f36-9',
  'f36-18',
  'f36-27',
  'convert-46-factory-24',
  'convert-47-factory-24',
  'convert-47-factory-12',
  'convert-30-market-8',
  'convert-30-factory-16',
  'red-split-all-40-spread-16',
  'red-row-0-lemon-100',
  'cross-16-5',
  'cross-32-5',
  'cross-48-10',
  'cross-60-10',
  'grocer-3-0',
  'grocer-5-0',
  'grocer-7-0',
]);
for (const c of literal.rows) {
  ids.add(c.mixed);
  ids.add(c.rival);
}
const group = inventory()
  .filter((l) => ids.has(l.id))
  .map(board);
assert.equal(group.length, ids.size);
const data = cases.map((c) => ({ id: c.id, rows: [] }));
function run(b) {
  const s = roller(b, 'spend-fixed');
  const allowed = budgets.filter((z) => z.budget >= b.gross);
  const sets = cases.map((c) => ({
    id: c.id,
    fixed: [],
    plans: allowed.map(() => ({ rates: [], spent: [], upper: [], share: [] })),
  }));
  const costs = levels.map(() => []);
  for (let j = 0; j < fixedTrials; j++) {
    s.draw();
    if (j < trials)
      for (const [i, l] of levels.entries()) {
        let cost = s.construction;
        for (const n of b.nodes) cost += costMap.get(n.kind + s.discount[n.i])[l - 1];
        costs[i].push(cost);
      }
    for (const [a, c] of cases.entries()) {
      const r = s.apply(c);
      const set = sets[a];
      set.fixed.push(r.total);
      if (j >= trials) continue;
      const p = allocate(
        b,
        r,
        allowed.map((z) => z.budget),
      );
      for (const [i, plan] of p.entries()) {
        const row = set.plans[i];
        let cost = s.construction,
          v = 0,
          t = 0;
        for (const n of b.nodes) {
          const z = plan.levels[n.i] - 1;
          cost += costMap.get(n.kind + s.discount[n.i])[z];
          const income = r.rate[n.i] * levelRates[z];
          v += income;
          if (n.kind === 'tower') t += income;
        }
        assert.ok(plan.cost === cost && cost <= allowed[i].budget && Math.abs(plan.rate - v) < 1e-9 * v);
        row.rates.push(v);
        row.spent.push(cost);
        row.upper.push(plan.ub);
        row.share.push(t / v);
      }
    }
  }
  for (const [a, c] of cases.entries()) {
    const raw = sets[a],
      fixed = stats(raw.fixed);
    const e = exact(b, c);
    assert.ok(Math.abs(fixed.mean - e.total) < 8 * fixed.se + 0.001, b.id + c.id);
    data[a].rows.push({
      id: b.id,
      counts: b.counts,
      n: b.nodes.length,
      gross: b.gross,
      levels: levels.map((l, i) => ({
        level: l,
        medianRate: fixed.median * levelRates[l - 1],
        medianCost: stats(costs[i]).median,
      })),
      fixed,
      raw: raw.fixed,
      spending: allowed.map(({ budget, rate }, i) => {
        const p = raw.plans[i];
        return {
          budget,
          median: stats(p.rates).median,
          ratio: stats(p.rates).median / rate,
          medianUpper: stats(p.upper).median,
          spent: stats(p.spent).median,
          towerShare: stats(p.share).median,
        };
      }),
    });
  }
}
for (const b of group) run(b);
for (const [i, c] of data.entries()) {
  const field = literal.rows[i],
    best = c.rows.find((x) => x.id === field.mixed),
    rival = c.rows.find((x) => x.id === field.rival);
  c.match = {
    mixed: best.id,
    rival: rival.id,
    vsMax: compare(best.raw, rival.raw),
    vsPure: compare(best.raw, c.rows.find((x) => x.id === 'pure-64').raw),
  };
  c.best = budgets.map((b) => {
    const candidates = c.rows
      .flatMap((x) =>
        x.spending.filter((y) => y.budget === b.budget).map((y) => ({ ...y, id: x.id, counts: x.counts })),
      )
      .sort((x, y) => y.median - x.median);
    const max = candidates.find((x) => x.counts.tower === 64);
    const winner = candidates[0];
    return {
      budget: b.budget,
      id: winner.id,
      vsPure: winner.ratio,
      vsMax: max ? winner.median / max.median : null,
      maxId: max?.id,
    };
  });
  console.log(
    c.id,
    c.match.vsMax.median.toFixed(2),
    c.match.vsMax.win.toFixed(3),
    c.best.map((x) => x.id + ' ' + x.vsPure.toFixed(2)).join(', '),
  );
  for (const r of c.rows) delete r.raw;
}
writeFileSync(
  new URL('./spend.json', import.meta.url),
  JSON.stringify({ trials, fixedTrials, budgets, boards: group.length, data }, (k, v) =>
    typeof v === 'number' ? +v.toPrecision(9) : v,
  ) + '\n',
);

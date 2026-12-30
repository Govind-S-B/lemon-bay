// On a fixed field, maximize staffed output at equal spend. Choose upgrades after seeing drops.
// Independent sites => the concave-envelope relaxation is an upper bound. Buying the
// best whole bundles in slope order, skipping infeasible ones, is a realizable lower bound.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { production, investment, MAX_LEVEL } from './baseline/economy.js';
import { compile, near, readLayouts } from './layouts.mjs';
import { sampler } from './rolls.mjs';
import { stats, hash } from './stats.mjs';

const pure = JSON.parse(readFileSync(new URL('./studies/pure.json', import.meta.url)));
const allCosts = pure.map((x) => x.budget);
const cache = new Map();
export function bundles(kind, discount = 0, cap = MAX_LEVEL) {
  const id = kind + ':' + discount + ':' + cap;
  if (cache.has(id)) return cache.get(id);
  const hull = [];
  for (let level = 1; level <= cap; level++) {
    const cost = investment(kind, 1, level - 1, discount).cost;
    const rate = production(kind, level).rate / production(kind).rate;
    let slope = Infinity;
    while (hull.length) {
      const last = hull.at(-1);
      slope = (rate - last.rate) / (cost - last.cost);
      if (slope < last.slope) break;
      hull.pop();
    }
    hull.push({ level, rate, cost, slope });
  }
  const result = hull.slice(1).map(({ level, rate, cost, slope }, i) => ({
    from: hull[i].level,
    to: level,
    gain: rate - hull[i].rate,
    cost: cost - hull[i].cost,
    slope,
  }));
  cache.set(id, result);
  return result;
}
export function allocate(board, s, budgets = allCosts, cap = MAX_LEVEL) {
  const steps = [];
  for (const n of board.nodes) {
    const i = n.i;
    for (const h of bundles(n.kind, s.discount[i], cap)) {
      steps.push({ i, from: h.from, to: h.to, cost: h.cost, gain: s.rate[i] * h.gain, slope: s.rate[i] * h.slope });
    }
  }
  steps.sort((a, b) => b.slope - a.slope);
  return budgets.map((budget) => {
    if (budget < s.construction) return null;
    let cost = s.construction,
      rate = s.total,
      ub = Infinity;
    const levels = new Uint8Array(board.nodes.length).fill(1);
    for (const x of steps) {
      if (levels[x.i] !== x.from) continue;
      if (cost + x.cost > budget) {
        if (!isFinite(ub)) ub = rate + (budget - cost) * x.slope;
        continue;
      }
      cost += x.cost;
      rate += x.gain;
      levels[x.i] = x.to;
    }
    if (!isFinite(ub)) ub = rate;
    assert.ok(cost <= budget && ub >= rate * (1 - 1e-10));
    return { rate, ub, cost, levels };
  });
}
export function partial(alt, count) {
  const towers = alt.sites.filter((n) => n.kind === 'tower').slice(0, count);
  return {
    id: 'block-' + count,
    title: count + ' Towers in shared blocks',
    sites: [...alt.sites.filter((s) => s.kind !== 'tower' && towers.some((t) => near(s, t))), ...towers],
  };
}
export function candidates() {
  const all = readLayouts();
  const alt = all.find((x) => x.id === 'alt-core36');
  const sub = [4, 8, 12, 16, 20, 24, 28, 32].map((n) => partial(alt, n));
  const max = all.find((x) => x.id === 'max-64');
  const industry = {
    id: 'industry',
    title: '64 Factories and support lanes',
    sites: max.sites.map((s) => (s.kind === 'tower' ? { ...s, kind: 'factory' } : s)),
  };
  // 10 shelves of 10 shops with spare 4-tile edges for the hall and news.
  const cafes = {
    id: 'cafes',
    title: 'Commercial grid',
    sites: Array.from({ length: 120 }, (_, i) => {
      const x = (i + 1) % 11,
        z = Math.floor((i + 1) / 11);
      return { kind: ['coffee', 'market', 'pizza'][(x + z) % 3], plot: [x * 4 - 20, z * 4 - 20] };
    }),
  };
  return [
    ...sub,
    industry,
    cafes,
    ...all.filter((x) => !['missing-news', 'pattern-nine', 'pattern-court'].includes(x.id)),
  ];
}
function study(layout, trials, live) {
  const board = compile(layout),
    s = sampler(board, hash('lb:budget:1:' + board.id));
  const rows = pure.map(() => ({ rates: [], costs: [], bounds: [], gaps: [], towerShare: [], mature: [] }));
  for (let j = 0; j < trials; j++) {
    s.draw(0.4, 1.5, live);
    const plans = allocate(board, s);
    for (let i = 0; i < rows.length; i++) {
      const plan = plans[i];
      if (!plan) continue;
      const { rate, cost, ub, levels } = plan;
      const t = rows[i];
      t.rates.push(rate);
      t.costs.push(cost);
      t.bounds.push(ub);
      t.gaps.push(ub / rate - 1);
      let towerRate = 0,
        maxed = 0;
      for (const n of board.nodes)
        if (n.kind === 'tower') {
          towerRate += (s.rate[n.i] * production('tower', levels[n.i]).rate) / n.rate;
          maxed += levels[n.i] === MAX_LEVEL;
        }
      t.towerShare.push(towerRate / rate);
      t.mature.push(maxed);
    }
  }
  return rows
    .map((r, i) => {
      if (!r.rates.length) return null;
      const { median, p10, p90 } = stats(r.rates);
      return {
        id: layout.id,
        towers: board.counts.tower,
        shops: board.nodes.length,
        feasible: r.rates.length / trials,
        budget: pure[i].budget,
        pure: pure[i].rate,
        median,
        ratio: median / pure[i].rate,
        p10,
        p90,
        upper: stats(r.bounds).median,
        gap95: stats(r.gaps).p95,
        spent: stats(r.costs).median,
        towerShare: stats(r.towerShare).median,
        maxed: stats(r.mature).median,
      };
    })
    .filter(Boolean);
}
if (import.meta.main) {
  const trials = Number(process.argv[2] || 1000);
  const live = process.argv.includes('--live');
  const options = candidates();
  const rows = options.flatMap((o) => study(o, trials, live));
  const byBudget = pure.map((p) => {
    const eligible = rows
      .filter((r) => r.feasible === 1 && r.budget === p.budget)
      .sort((a, b) => b.median - a.median);
    const rival = eligible.find((x) => x.towers === 64 && x.shops > 64);
    const best = eligible[0];
    console.log(
      p.budget,
      p.towers,
      best.id,
      best.ratio.toFixed(3),
      rival?.id,
      rival ? (best.median / rival.median).toFixed(3) : '—',
      best.gap95.toFixed(4),
    );
    return {
      ...p,
      best: best.id,
      vsPure: best.ratio,
      rival: rival?.id,
      vsRival: rival ? best.median / rival.median : null,
      eligible,
    };
  });
  writeFileSync(
    new URL('./results/' + (live ? 'live-' : '') + 'budgets.json', import.meta.url),
    JSON.stringify({ trials, byBudget }, (k, v) => (typeof v === 'number' ? +v.toPrecision(10) : v), 2) + '\n',
  );
}

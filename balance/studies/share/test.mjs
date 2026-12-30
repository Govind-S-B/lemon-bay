// Test exactly one rule. A sponsored Tower lends its existing multiplier to every non-Tower
// in range, applying the best offer once. Roll, construction and upgrade discounts are paired.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { optimalPure } from '../pure.mjs';
import { prepare, shared } from './bonus.mjs';
import { production, shops, investment, catalog, obstruction, newCompany, act } from '../../baseline/economy.js';
import { compile, near } from '../../layouts.mjs';
import { allocate, candidates } from '../../budget.mjs';
import { sampler } from '../../rolls.mjs';
import { hash, stats } from '../../stats.mjs';
const trials = +(process.argv[2] || 2048);
const check = process.argv.includes('--holdout');
const shortlist = [
  'f8-4',
  'f16-8',
  'f24-6',
  'f36-18',
  'convert-47-factory-24',
  'convert-46-factory-24',
  'convert-46-factory-35',
  'frontier-46',
  'frontier-47',
  'frontier-49',
  'frontier-64',
];
const budgets = [25e6, 100e6, 1e9, 3e9, 1e11, 1e15];
const raw = candidates();
const use = (id) => raw.find((l) => l.id === id);
const picks = raw.filter((x) => !['pattern-first', 'pattern-two', 'pattern-hub'].includes(x.id));
const extra = [];
// In the existing 2x2-Tower courtyards, change 1, 2 or 3 of each four Towers to equal-size factories.
for (const n of [8, 16, 24, 36])
  for (const towers of [1, 2, 3]) {
    const l = use(n === 36 ? 'alt-core36' : 'block-' + n);
    let counter = 0;
    const sites = l.sites.map((s) =>
      s.kind !== 'tower' || counter++ % 4 < towers ? s : { ...s, kind: 'factory' },
    );
    const t = (towers * n) / 4;
    extra.push({ id: 'f' + n + '-' + t, title: t + ' Towers in ' + n / 4 + ' industrial blocks', sites });
  }
// Also test conversions of the geometry-optimized fields.
for (const n of [30, 46, 47])
  for (const replacement of ['factory', 'market']) {
    for (const keep of [1, 2, 3]) {
      const l = use('frontier-' + n);
      let slots = 0;
      const sites = l.sites.map((s) => {
        if (s.kind !== 'tower' || slots++ % 4 < keep) return s;
        return { kind: replacement, plot: s.plot.map((v) => v - (5 - catalog[replacement].size) / 2) };
      });
      const t = sites.filter((s) => s.kind === 'tower').length;
      extra.push({
        id: 'convert-' + n + '-' + replacement + '-' + t,
        title: t + ' Towers with extra ' + replacement,
        sites,
      });
    }
  }
// Leave six distinct types at the center and pack either stands or supermarkets around them.
for (const helper of ['press', 'market']) {
  const sites = use('alt-core4').sites.map((s) => ({ ...s }));
  const s = newCompany(0);
  s.coins = 1e14;
  assert.ok(act(s, 'place', 'vault', [-20, -20]));
  for (const n of sites) assert.ok(act(s, 'build', n.kind, n.plot, { random: () => 0.99 }));
  const d = catalog[helper].size;
  const cells = [];
  for (let x = -22 + d / 2; x <= 22 - d / 2; x++)
    for (let z = -22 + d / 2; z <= 22 - d / 2; z++) {
      const slot = { kind: helper, plot: [x, z] };
      if (!obstruction(s, helper, [x, z])) {
        const count = sites.filter((v) => v.kind === 'tower' && near(slot, v)).length;
        if (count) cells.push({ slot, count });
      }
    }
  cells.sort((a, b) => b.count - a.count);
  for (const { slot } of cells) if (act(s, 'build', helper, slot.plot, { random: () => 0.99 })) sites.push(slot);
  extra.push({ id: 'halo-' + helper, title: 'Four Towers with ' + helper + ' in spare space', sites });
}
if (!check) writeFileSync(new URL('./layouts.json', import.meta.url), JSON.stringify(extra) + '\n');
const median = (a) => stats(a).median;
const ratio = (a, b) => a.map((v, i) => v / b[i]);
const share = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const mult = Array.from({ length: 41 }, (_, lev) => (lev ? production('tower', lev).rate / 5500 : 0));
const curve = new Map();
for (const k of shops)
  for (const d of [0, 10, 15, 25]) {
    const a = Array.from({ length: 41 }, (_, l) => (l ? investment(k, 1, l - 1, d).cost : 0));
    curve.set(k + d, a);
  }
function study(l) {
  const b = compile(l),
    s = sampler(b, hash((check ? 'lb:holdout:v4:' : 'lb:budget:1:') + b.id)),
    offers = prepare(b);
  const feasible = budgets.filter((x) => x >= b.gross);
  const policy = () => ({
    rates: [],
    bounds: [],
    support: [],
    costs: [],
    major: [],
    factory: [],
    top: Object.fromEntries(shops.map((k) => [k, 0])),
  });
  const rows = feasible.map((budget) => ({ budget, normal: policy(), shared: policy() }));
  const first = [0, 0],
    changed = [];
  for (let i = 0; i < trials; i++) {
    s.draw(0.4, 1.5);
    const mixed = shared(b, s, offers);
    for (const [j, a] of [s, mixed].entries()) {
      // What to upgrade next if every business were at level one? Common output growth, actual discounts.
      const roi = (n) => a.rate[n.i] / curve.get(n.kind + a.discount[n.i])[2];
      const top = b.nodes.reduce((x, y) => (roi(x) >= roi(y) ? x : y));
      first[j] += top.kind !== 'tower';
      if (!j) changed.push(top.kind);
      else changed[i] = +(top.kind !== changed[i]);
      const plans = allocate(b, a, feasible);
      for (let c = 0; c < plans.length; c++) {
        const r = j ? rows[c].shared : rows[c].normal;
        const p = plans[c];
        let sum = 0,
          other = 0,
          fact = 0,
          upgrade = 0,
          shopUpgrade = 0,
          best = -1,
          bestKind;
        for (const n of b.nodes) {
          const l = p.levels[n.i],
            v = a.rate[n.i] * mult[l];
          const price = curve.get(n.kind + a.discount[n.i])[l];
          upgrade += price;
          sum += v;
          if (n.kind !== 'tower') {
            other += v;
            shopUpgrade += price;
          }
          if (n.kind === 'factory') fact += v;
          if (v > best) {
            best = v;
            bestKind = n.kind;
          }
        }
        assert.ok(
          Math.abs(sum - p.rate) < 1e-9 * p.rate && upgrade + a.construction === p.cost && p.cost <= feasible[c],
        );
        r.rates.push(p.rate);
        r.bounds.push(p.ub);
        r.support.push(other / p.rate);
        r.factory.push(fact / p.rate);
        r.major.push(+(other > p.rate / 2));
        r.costs.push(shopUpgrade / (upgrade || 1));
        r.top[bestKind]++;
      }
    }
  }
  const interval = (a) => {
    const sorted = a.slice().sort((a, b) => a - b);
    const delta = Math.ceil(0.98 * Math.sqrt(a.length));
    return [
      sorted[Math.max(0, Math.floor(a.length / 2) - delta - 1)],
      sorted[Math.min(a.length - 1, Math.ceil(a.length / 2) + delta)],
    ];
  };
  const summarize = (r) => ({
    rate: median(r.rates),
    median95: interval(r.rates),
    upper: median(r.bounds),
    shopRevenue: median(r.support),
    factoryRevenue: median(r.factory),
    shopInvestment: median(r.costs),
    shopMajority: share(r.major),
    topShop: 1 - r.top.tower / trials,
  });
  return {
    id: l.id,
    counts: b.counts,
    gross: b.gross,
    firstNonTower: first.map((v) => v / trials),
    changedKind: share(changed),
    budgets: rows.map((r) => ({
      budget: r.budget,
      normal: summarize(r.normal),
      shared: summarize(r.shared),
      pairedGain: median(ratio(r.shared.rates, r.normal.rates)),
      pairedLower: median(ratio(r.shared.rates, r.normal.bounds)),
      pairedUpper: median(ratio(r.shared.bounds, r.normal.rates)),
    })),
  };
}
const all = [...picks, ...extra];
assert.equal(new Set(all.map((l) => l.id)).size, all.length);
const saved = all.filter((l) => !check || shortlist.includes(l.id)).map(study);
const pure = budgets.map((b) => optimalPure(b));
for (const budget of budgets) {
  const rows = saved.flatMap((l) => l.budgets.filter((r) => r.budget === budget).map((r) => ({ ...r, id: l.id })));
  const p = pure.find((x) => x.budget === budget);
  for (const k of ['normal', 'shared']) {
    rows.sort((a, b) => b[k].rate - a[k].rate);
    console.log(
      budget,
      k,
      rows
        .slice(0, 6)
        .map(
          (r) =>
            r.id +
            ' ' +
            (r[k].rate / (p?.rate || 1e6)).toFixed(2) +
            ' (' +
            (r[k].shopRevenue * 100).toFixed(1) +
            '%)',
        )
        .join(' | '),
    );
  }
}
writeFileSync(
  new URL(check ? './holdout.json' : './results.json', import.meta.url),
  JSON.stringify({ trials, budgets, pure, saved }, (k, v) => (typeof v === 'number' ? +v.toPrecision(8) : v), 2) +
    '\n',
);

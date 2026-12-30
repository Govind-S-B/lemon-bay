// Exact budget benchmark for staffed, ordinary Corporate Towers on Lemon Bay's 44×44 field.
// From the project root: node balance/studies/pure.mjs > balance/studies/pure.json
// Pass integer budgets in dollars to override the defaults.
import assert from 'node:assert/strict';
import { act, catalog, investment, LIMIT, MAX_LEVEL, newCompany, production, quote } from '../baseline/economy.js';

const kind = 'tower';
const stride = catalog[kind].size;
const side = Math.floor((2 * LIMIT) / stride);
const countMax = side * side;
const state = newCompany(0);
assert.ok(act(state, 'place', 'vault', [-LIMIT + 2, -LIMIT + 2]));
state.coins = Number.MAX_SAFE_INTEGER;
const totals = [0];
const noLegendary = [1];
for (let i = 0; i < countMax; i++) {
  const { price, chance } = quote(state, kind);
  const center = (j) => LIMIT - (side - j - 0.5) * stride;
  const plot = [center(i % side), center(Math.floor(i / side))];
  const id = act(state, 'build', kind, plot, { random: () => 0.99999 });
  assert.ok(id && act(state, 'hire', id));
  totals.push(totals[i] + price + catalog[kind].hire);
  assert.equal(totals.at(-1), Number.MAX_SAFE_INTEGER - state.coins);
  noLegendary.push(noLegendary[i] * (1 - chance));
}

// One common denominator makes all rates exact integers. All costs are whole dollars.
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const levels = Array.from({ length: MAX_LEVEL }, (_, i) => {
  const { batch, period } = production(kind, i + 1);
  const n = BigInt(batch) * 1000n,
    d = BigInt(period),
    g = gcd(n, d);
  return { level: i + 1, cost: BigInt(investment(kind, 1, i).cost), n: n / g, d: d / g };
});
const scale = levels.reduce((a, { d }) => (a * d) / gcd(a, d), 1n);
for (const point of levels) point.rate = point.n * (scale / point.d);

// Upper convex envelope for each allowed maximum level. Relaxing the whole-Tower
// constraint allows a mix of two adjacent vertices for any average upgrade budget.
const hulls = [[]];
for (const point of levels) {
  const hull = hulls.at(-1).slice();
  while (hull.length >= 2) {
    const a = hull.at(-2),
      b = hull.at(-1);
    if ((b.rate - a.rate) * (point.cost - b.cost) > (point.rate - b.rate) * (b.cost - a.cost)) break;
    hull.pop();
  }
  hull.push(point);
  hulls.push(hull);
}
function upper(count, cash, cap) {
  const n = BigInt(count),
    hull = hulls[cap];
  let a = hull[0];
  for (let i = 1; i < hull.length; i++) {
    const b = hull[i];
    if (cash < n * b.cost) {
      // The floor is a valid bound because all feasible scaled rates are integers.
      return n * a.rate + ((cash - n * a.cost) * (b.rate - a.rate)) / (b.cost - a.cost);
    }
    a = b;
  }
  return n * a.rate;
}
const byBound = (a, b) => (a.bound > b.bound ? -1 : a.bound < b.bound ? 1 : 0);
const dollarsPerSecond = (value) => Number(value) / Number(scale);

export function optimalPure(budget) {
  assert.ok(Number.isSafeInteger(budget) && budget >= 0);
  let best = 0n,
    spend = 0,
    picks = [];
  const current = [];
  // Any multiset has a nonincreasing ordering. Visit each possible next level,
  // prioritising branches with the best relaxed score and pruning only proved ties/losses.
  function visit(count, cash, cap, score) {
    if (count === 0) {
      if (score > best) {
        best = score;
        spend = budget - Number(cash);
        picks = current.slice();
      }
      return;
    }
    const options = [];
    for (const point of levels) {
      if (point.level > cap || point.cost > cash) break;
      const left = cash - point.cost;
      const rate = score + point.rate;
      const bound = rate + upper(count - 1, left, point.level);
      if (bound > best) options.push({ point, left, rate, bound });
    }
    for (const { point, left, rate, bound } of options.sort(byBound)) {
      if (bound <= best) break;
      current.push(point.level);
      visit(count - 1, left, point.level, rate);
      current.pop();
    }
  }
  const roots = [];
  for (let count = 1; count <= countMax && totals[count] <= budget; count++) {
    const cash = BigInt(budget - totals[count]);
    roots.push({ count, cash, bound: upper(count, cash, MAX_LEVEL) });
  }
  for (const { count, cash, bound } of roots.sort(byBound)) {
    if (bound <= best) break;
    visit(count, cash, MAX_LEVEL, 0n);
  }
  const counts = {};
  for (const level of picks) counts[level] = (counts[level] ?? 0) + 1;
  assert.equal(
    spend,
    picks.reduce((sum, l) => sum + Number(levels[l - 1].cost), totals[picks.length]),
  );
  assert.equal(
    best,
    picks.reduce((sum, l) => sum + levels[l - 1].rate, 0n),
  );
  return {
    budget,
    spent: spend,
    towers: picks.length,
    countsByLevel: counts,
    rate: dollarsPerSecond(best),
    upperBound: dollarsPerSecond(roots[0]?.bound ?? 0n),
    noLegendary: noLegendary[picks.length],
  };
}

export const budgets = [100e6, 1e9, totals[countMax], 3e9, 10e9, 100e9, 1e12, 1e15];
function crossCheck(rows) {
  // Small-budget exhaustive enumeration, with the opposite ordering and no bound.
  const cases = [0, 984999, 985000, 985001, 1269999, 1270000, 1270001];
  for (let i = 1; i <= 90; i++) cases.push(123457 * i);
  for (const cash of cases) {
    let best = 0;
    function enumerate(n, min, left, rate) {
      if (!n) {
        best = Math.max(best, rate);
        return;
      }
      for (let l = min; l <= MAX_LEVEL; l++) {
        const cost = investment(kind, 1, l - 1).cost;
        if (cost > left) break;
        enumerate(n - 1, l, left - cost, rate + production(kind, l).rate);
      }
    }
    for (let n = 1; n <= countMax && totals[n] <= cash; n++) enumerate(n, 1, cash - totals[n], 0);
    assert.ok(Math.abs(best - optimalPure(cash).rate) < 1e-6);
  }
  for (const row of rows) {
    const game = newCompany(0);
    assert.ok(act(game, 'place', 'vault', state.sites.vault.plot));
    game.coins = row.budget;
    const plots = Object.values(state.sites)
      .filter((s) => s.kind === kind)
      .map((s) => s.plot);
    let rate = 0;
    for (const [level, n] of Object.entries(row.countsByLevel)) {
      for (let i = 0; i < n; i++) {
        const id = act(game, 'build', kind, plots.shift(), { random: () => 0.99999 });
        assert.ok(id && act(game, 'hire', id));
        for (let l = 1; l < Number(level); l++) assert.ok(act(game, 'invest', id, 1));
        rate += production(kind, game.sites[id].level).rate;
      }
    }
    assert.equal(row.budget - game.coins, row.spent);
    assert.ok(Math.abs(rate - row.rate) < 1e-5);
  }
  console.error(`Checked ${cases.length} budgets by enumeration and replayed ${rows.length} portfolios.`);
}
if (import.meta.main) {
  const overrides = process.argv
    .slice(2)
    .filter((arg) => arg !== '--check')
    .map(Number);
  const rows = (overrides.length ? overrides : budgets).map(optimalPure);
  if (process.argv.includes('--check')) crossCheck(rows);
  console.log(JSON.stringify(rows, null, 2));
}

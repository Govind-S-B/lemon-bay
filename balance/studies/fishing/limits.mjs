// An analytical tail check, including reachable minimum and maximum lottery counts.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { catalog, shops, LIMIT, investment, newCompany, act } from '../../baseline/economy.js';
import { legendaryChance, legendaryTiers, perks, MAX_HALVINGS, ODDS_STEP } from '../../baseline/perks.js';
import { compile, near } from '../../layouts.mjs';
const end = MAX_HALVINGS * ODDS_STEP;
const boost = 1 + perks.luckyLemon.percent / 100;
const top = legendaryTiers.find((t) => t.multiplier === 100).percent / 100;
const villages = JSON.parse(readFileSync(new URL('../challengers/mixes.json', import.meta.url)));
const b = compile(villages.find((l) => l.id === 'red-split-all-40-spread-16'));
const paid = (k) => b.nodes.filter((n) => n.kind === k && n.price);
const draft = b.nodes.find((n) => n.kind === 'tower' && near(n, b.nodes[0]));

// Verify a legal placement order with ALL paid constructions initially near Lucky.
// The final Tower occupies the same plot used for testing every prior purchase.
const s = newCompany(0);
s.coins = 5e15;
assert.ok(act(s, 'place', 'vault', b.hall));
assert.ok(act(s, 'build', 'press', b.nodes[0].plot));
const all = [...b.nodes.filter((n) => n.price && n !== draft), draft];
for (const n of all) {
  const pos = draft.plot.map((v) => v + (catalog[n.kind].size === 4 ? 0.5 : 0));
  assert.ok(near({ kind: n.kind, plot: pos }, b.nodes[0]));
  const id = act(s, 'build', n.kind, pos, { random: () => 0 });
  assert.ok(id && s.sites[id].perks.legendary === 100);
  if (n !== draft) assert.ok(act(s, 'place', id, n.plot));
  assert.ok(act(s, 'hire', id));
}

// Expected number of first-draw and replacement attempts to fill every paid
// slot with the target. Quotes rise only after a target hit is retained.
function fill(k, tier) {
  const series = paid(k).map((n) => n.price);
  let state = new Float64Array(series.length + 1);
  state[0] = 1;
  let attempts = 0,
    cash = 0;
  for (let i = 0; i < end; i++) {
    const q = tier * legendaryChance(k, i, boost);
    const next = new Float64Array(state.length);
    for (let a = 0; a < series.length; a++) {
      attempts += state[a];
      cash += state[a] * series[a];
      next[a] += state[a] * (1 - q);
      next[a + 1] += state[a] * q;
    }
    state = next;
  }
  const floor = tier * legendaryChance(k, end, boost);
  for (let a = 0; a < series.length; a++) {
    attempts += (state[a] * (series.length - a)) / floor;
    cash += (state[a] * series.slice(a).reduce((x, y) => x + y, 0)) / floor;
  }
  return { attempts, cash, daysAt5s: (attempts * 5) / 86400 };
}

// For any model in which only a new peak of simultaneous shops gives a
// fresh drop, count even the theoretical overflow attempts from a whole map.
function bounds(k) {
  const slots = paid(k);
  const n = slots.length;
  const side = catalog[k].size;
  const maximum = Math.floor((2 * LIMIT) / side) ** 2 - +(side <= 4) - +(k === 'press');
  const p = (i) => legendaryChance(k, i, boost);
  const floor = p(end);
  const tail = Math.max(0, n - end);
  const old = Array.from({ length: n }, (_, i) => p(i)).reduce((x, y) => x + y, 0);
  const surplus = Array.from({ length: maximum - n }, (_, i) => p(i + n));
  const extra = surplus.reduce((x, y) => x + y, 0);
  const continued =
    Array.from({ length: Math.max(0, end - n) }, (_, i) => p(i + n)).reduce((x, y) => x + y, 0) +
    ((2 * ODDS_STEP - (tail % ODDS_STEP)) * floor) / 2 ** Math.floor(tail / ODDS_STEP);
  return {
    kind: k,
    n,
    maximum,
    old,
    highWaterExtraBound: extra,
    continuousExtraBound: continued,
    floor,
    price: slots.at(-1).price,
    cashPerSuccess: slots.at(-1).price / floor,
    to40: investment(k, 1, 39).cost,
    allLegend: fill(k, 1),
    allTop: fill(k, top),
  };
}
const series = shops.map(bounds);
const sum = (f) => series.reduce((s, d) => s + f(d), 0);
const total = {
  paid: sum((x) => x.n),
  maxOpportunities: sum((x) => x.maximum),
  expectedFirst: sum((x) => x.old),
  extraHighWater: sum((x) => x.highWaterExtraBound),
  extraContinued: sum((x) => x.continuousExtraBound),
  to40: b.nodes.reduce((s, n) => s + investment(n.kind, 1, 39).cost, 0),
  staff: b.nodes.reduce((s, n) => s + n.hire, 0),
};
for (const key of ['allLegend', 'allTop']) {
  const attempts = sum((x) => x[key].attempts);
  total[key] = { attempts, cashBeforeDiscounts: sum((x) => x[key].cash), daysAt5s: (attempts * 5) / 86400 };
}
const path = new URL('limits.json', import.meta.url);
const out =
  JSON.stringify({ total, series }, (_, v) => (typeof v === 'number' ? +v.toPrecision(10) : v), 2) + '\n';
if (process.env.CHECK) assert.equal(readFileSync(path, 'utf8'), out);
else writeFileSync(path, out);
console.log(total);
console.table(
  series.map((x) => ({
    kind: x.kind,
    held: x.n,
    extra: x.highWaterExtraBound,
    bonus: x.continuousExtraBound,
    floor: x.floor,
    price: x.price,
    allLegend: x.allLegend.attempts,
    allTop: x.allTop.attempts,
  })),
);

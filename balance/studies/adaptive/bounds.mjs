// Deterministic bounds with no Monte Carlo and no assumption about the quality
// of the 64-Tower search. All runs commit to their Tower count before drawing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { act, catalog, LIMIT, newCompany, production, shops } from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';
import { legendaryChance, perks } from '../../baseline/perks.js';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)));
const town = newCompany(0);
town.coins = 1e15;
assert(act(town, 'place', 'vault', [-20, -20]));
const side = catalog.tower.size,
  width = 2 * LIMIT;
const free = width ** 2 - 64 * side ** 2 - catalog.vault.size ** 2;
assert.equal(side, 5);
assert.equal(side, catalog.factory.size);
assert.equal(Math.floor(width / side) ** 2, 64);
assert.equal(free, 320);
const luck = 1 + perks.luckyLemon.percent / 100;
const tierExtra = perks.legendary.tiers.reduce((v, t) => v + ((t.multiplier - 1) * t.percent) / 100, 0);
const bestLegend = (kind, n) => 1 + tierExtra * legendaryChance(kind, n, luck);
const towerRate = production('tower').rate;
const lunch = perks.lunchRush;
const boost = lunch.percent / 100;
const fringe = shops
  .filter((k) => catalog[k].size < side)
  .map((k) => {
    // Upper bound even if any eligible sales bonus is always active.
    // Supermarkets cannot receive Local Supply with all 64 large slots occupied.
    const bonus = k === 'press' ? perks.lemonadeRow.percent / 100 : lunch.kinds.includes(k) ? boost : 0;
    return { k, density: (production(k).rate * bestLegend(k, 0) * (1 + bonus)) / catalog[k].size ** 2 };
  })
  .sort((a, b) => b.density - a.density);
assert.equal(fringe[0].k, 'market');
const towerBase =
  towerRate * Array.from({ length: 64 }, (_, i) => bestLegend('tower', i)).reduce((v, x) => v + x, 0);
const smallUpper = fringe[0].density * free;
function upper(q, b) {
  return towerBase * (1 + boost) * (1 + q * (b ** fringe.length - 1)) + smallUpper;
}
function pmf(n, p) {
  let mass = [1];
  for (let i = 0; i < n; i++)
    mass = Array.from({ length: i + 2 }, (_, k) => (mass[k] || 0) * (1 - p) + (mass[k - 1] || 0) * p);
  return mass;
}
const near = (a, b) => {
  const h = (catalog[a.kind].size + catalog[b.kind].size) / 2;
  return Math.hypot(...a.plot.map((x, i) => Math.max(0, Math.abs(x - b.plot[i]) - h))) <= COMBO_RANGE;
};
const layout = read('layouts.json').find((m) => m.id === 'adaptive-59');
const q = 0.4,
  b = 1.5;
const known = layout.sites.filter((a) => a.kind === 'tower').slice(0, -1);
const support = layout.sites.filter((a) => a.kind !== 'tower');
for (const a of layout.sites) assert(act(town, 'build', a.kind, a.plot, { random: () => 0.99 }));
const prime = known.filter((t) => new Set(support.filter((s) => near(s, t)).map((s) => s.kind)).size === 6);
assert.equal(prime.length, 25);
const sponsorCount = pmf(known.length, q).reduce((v, p, k) => v + p * Math.min(k, prime.length), 0);
const lunchChance = 1 - lunch.kinds.reduce((v, k) => v * (1 - lunch.odds[k] / 100), 1);
const lower =
  towerRate * (59 + prime.length * boost * lunchChance + sponsorCount * (b ** 6 - 1) * (1 + boost * lunchChance));
console.log({ smallUpper, sponsorCount, lunchChance, lower, upper: upper(q, b), ratio: lower / upper(q, b) });
assert(lower > upper(q, b));

// Use all known slot types and lunch coverage, but still ignore Legendary and
// any support production bonuses. Reassign solely by sponsorship to a list
// ordered before seeing any draws. This is another attainable lower bound.
function lowerBySlot(plan, q, b) {
  const t = plan.sites.filter((s) => s.kind === 'tower'),
    other = plan.sites.filter((s) => s.kind !== 'tower');
  const state = newCompany(0);
  state.coins = 1e15;
  assert(act(state, 'place', 'vault', [-20, -20]));
  for (const s of plan.sites) assert(act(state, 'build', s.kind, s.plot, { random: () => 0.99 }));
  const slots = t.map((a) => {
    const types = other.filter((s) => near(a, s)).map((s) => s.kind);
    const miss = types.reduce((v, k) => v * (1 - (lunch.odds[k] || 0) / 100), 1);
    const normal = 1 + boost * (1 - miss);
    return { normal, extra: normal * (b ** new Set(types).size - 1) };
  });
  const end = slots.pop(),
    weights = pmf(slots.length, q);
  slots.sort((a, b) => b.extra - a.extra);
  const expected = slots.reduce(
    (v, s, i) => v + s.normal + s.extra * weights.slice(i + 1).reduce((x, y) => x + y, 0),
    0,
  );
  return (
    towerRate * (expected + end.normal + q * end.extra) + other.reduce((v, s) => v + production(s.kind).rate, 0)
  );
}
const pool = [...read('layouts.json'), ...read('policy-layouts.json'), ...read('../frontier/layouts.json')];
for (const row of read('results.json').policies) {
  const { sponsorOdds: q, perType: b } = row;
  const plan = pool.find((a) => a.id === row.comparison.mixed);
  const floor = lowerBySlot(plan, q, b),
    ceiling = upper(q, b);
  console.log(plan.id, { floor, ceiling, ratio: floor / ceiling });
}

// Stronger constructive policy. Observe Lunch rolls, choose at most one
// same-kind shop swap using preset expected scores, then sort the known
// sponsors. No individual Legendary bonus or support bonus is counted.
function enumerateLunch(plan, q, b) {
  const towers = plan.sites.filter((t) => t.kind === 'tower');
  const support = plan.sites.filter((t) => t.kind !== 'tower');
  const places = support.filter((t) => lunch.kinds.includes(t.kind));
  const k = places.length;
  assert(k <= 12);
  const slots = towers.map((t) => {
    const d = new Set(support.filter((a) => near(a, t)).map((a) => a.kind)).size;
    const area = places.reduce((mask, a, i) => mask | (near(a, t) ? 1 << i : 0), 0);
    return { area, extra: b ** d - 1 };
  });
  const last = slots.pop();
  const mass = pmf(slots.length, q);
  const survival = slots.map((_, i) => mass.slice(i + 1).reduce((v, x) => v + x, 0));
  const speed = (t, m) => (t.area & m ? 1 + boost : 1);
  const values = Array.from({ length: 1 << k }, (_, m) => {
    const normal = slots.reduce((v, t) => v + speed(t, m), 0);
    const gains = slots.map((t) => t.extra * speed(t, m)).sort((a, b) => b - a);
    return normal + gains.reduce((v, x, i) => v + x * survival[i], 0) + (1 + q * last.extra) * speed(last, m);
  });
  let expected = 0,
    probability = 0;
  for (let m = 0; m < 1 << k; m++) {
    let p = 1,
      best = values[m];
    for (let i = 0; i < k; i++) {
      const chance = lunch.odds[places[i].kind] / 100;
      const hit = m & (1 << i);
      p *= hit ? chance : 1 - chance;
      if (!hit) continue;
      for (let j = 0; j < k; j++)
        if (places[i].kind === places[j].kind && !(m & (1 << j)))
          best = Math.max(best, values[m ^ (1 << i) ^ (1 << j)]);
    }
    expected += p * best;
    probability += p;
  }
  assert(Math.abs(probability - 1) < 1e-10);
  return { masks: 1 << k, floor: towerRate * expected + support.reduce((v, s) => v + production(s.kind).rate, 0) };
}
for (const row of read('results.json').policies.filter((p) => p.sponsorOdds < 1)) {
  const { sponsorOdds: q, perType: b } = row;
  const plan = pool.find((a) => a.id === row.comparison.mixed);
  const { masks, floor } = enumerateLunch(plan, q, b),
    ceiling = upper(q, b);
  assert(floor >= lowerBySlot(plan, q, b));
  console.log('Using observed Lunch rolls', plan.id, { masks, floor, ceiling, ratio: floor / ceiling });
}

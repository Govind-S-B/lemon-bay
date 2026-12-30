// Run with node balance/studies/alternatives/study.mjs.
// Hold all perks except Sponsorship at zero to isolate the level incentive.
import assert from 'node:assert/strict';
import {
  act,
  catalog,
  investment,
  MAX_LEVEL,
  newCompany,
  production,
  quote,
  shops,
} from '../../baseline/economy.js';
import { layouts, near } from './blocks.mjs';

const tower = (n) => (n === 0 ? 0 : production('tower', n).rate);
const kinds = shops.filter((k) => k !== 'tower');
const six = (n) => kinds.map(() => n);
const total = (xs) => xs.reduce((a, b) => a + b, 0);
const base = 1.5,
  probability = 0.4;
const fold = (t, counts) => tower(t) * base ** counts;
const plain = (t, hs) => fold(t, hs.length);
const gate = (t, hs) => fold(t, hs.filter((h) => h >= t).length);
const fraction = (t, hs) => hs.reduce((r, h) => r * (1 + 0.5 * Math.min(1, h / t)), tower(t));
// Let h[j] be the best nearby level of a distinct supporting kind.
// At depth i, exactly the kinds with h[j] >= i cover that increment.
// Sort these heights to collapse the per-level calculation into <=6 terms.
const layers = (t, hs) =>
  tower(t) + total(hs.toSorted((a, b) => b - a).map((h, j) => (base - 1) * base ** j * tower(Math.min(h, t))));
const naive = (t, hs) =>
  total(Array.from({ length: t }, (_, k) => (tower(k + 1) - tower(k)) * base ** hs.filter((h) => h > k).length));
const additive = (t, hs) => tower(t) + total(hs.map((h) => tower(Math.min(h, t))));
const supportBase = total(kinds.map((k) => production(k).rate));
const productionWeight = ((base ** 6 - 1) * tower(1)) / supportBase;
const gross = (t, hs) => tower(t) + productionWeight * total(hs.map((h, j) => production(kinds[j], h).rate));
const models = { plain, gate, fraction, layers, additive, gross };

function binomial(n) {
  let p = [1];
  for (let i = 0; i < n; i++)
    p = Array.from({ length: i + 2 }, (_, k) => (p[k] || 0) * (1 - probability) + (p[k - 1] || 0) * probability);
  assert.ok(Math.abs(1 - total(p)) < 1e-12);
  return p;
}

function compared(sites, nMax, t, h, model) {
  const towers = sites.filter((s) => s.kind === 'tower'),
    supports = sites.filter((s) => s.kind !== 'tower');
  for (const s of towers) assert.equal(new Set(supports.filter((o) => near(s, o)).map((o) => o.kind)).size, 6);
  const n = towers.length,
    mass = binomial(n);
  const supportIncome = total(supports.map((s) => production(s.kind, h).rate));
  const ratio = (k) => ((n - k) * tower(t) + k * model(t, six(h)) + supportIncome) / (nMax * tower(t));
  const need = mass.findIndex((_, k) => ratio(k) > 1);
  return {
    expected: ratio(n * probability),
    median: ratio(mass.findIndex((_, k) => total(mass.slice(0, k + 1)) >= 0.5)),
    toWin: need,
    winChance: need < 0 ? 0 : total(mass.slice(need)),
  };
}

function cost(sites, t, h) {
  const state = newCompany(0);
  state.coins = 1e15;
  assert.ok(act(state, 'place', 'vault', [-20, -20]));
  let construction = 0,
    staff = 0,
    towers = 0,
    supports = 0;
  for (const { kind, plot } of sites) {
    construction += quote(state, kind).price;
    assert.ok(act(state, 'build', kind, plot, { random: () => 0.99 }));
    staff += catalog[kind].hire;
    if (kind === 'tower') towers += investment(kind, 1, t - 1).cost;
    else supports += investment(kind, 1, h - 1).cost;
  }
  return { construction, staff, towers, supports, all: construction + staff + towers + supports };
}

const cap = Array.from({ length: 64 }, (_, i) => ({
  kind: 'tower',
  plot: [-15.5 + 5 * (i % 8), -15.5 + 5 * Math.floor(i / 8)],
}));
const block = layouts[0].sites,
  field = layouts[1].sites;
const records = [];
for (const [name, model] of Object.entries(models)) {
  const transitions = Array.from({ length: MAX_LEVEL - 1 }, (_, i) => {
    const n = i + 1,
      levels = six(n);
    return { from: n, retain: model(n + 1, levels) / model(n, levels) };
  });
  const min = transitions.toSorted((a, b) => a.retain - b.retain)[0];
  records.push({
    name,
    declines: transitions.filter((a) => a.retain < 1).length,
    ...min,
    match20: model(20, six(20)) / tower(20),
    token: model(20, six(1)) / tower(20),
    match20to21: model(21, six(20)) / model(20, six(20)),
  });
}
console.table(records);
for (let n = 1; n <= MAX_LEVEL; n++)
  for (let h = 1; h <= MAX_LEVEL; h++) {
    for (const heights of [six(h), [h, 1, 2, 12, 22, 40], [1, 7, h], []]) {
      assert.ok(Math.abs(layers(n, heights) - naive(n, heights)) < 1e-5);
      if (n < MAX_LEVEL) assert.ok(layers(n + 1, heights) > layers(n, heights));
    }
  }
console.log(
  'Direct neighbour income calibration for plain maximum:',
  productionWeight,
  'Factory share:',
  production('factory').rate / supportBase,
);
console.log('Six types in 17x15 vs nine Towers level 1:', compared(block, 9, 1, 1, plain));
console.log('Full field vs 64 Towers at matching levels:', compared(field, 64, 1, 1, plain));
console.table(
  [1, 5, 10, 14, 15, 18, 19, 20].flatMap((h) =>
    [layers, additive].map((model) => ({
      t: 20,
      h,
      model: model.name,
      sponsor: model(20, six(h)) / tower(20),
      ...compared(field, 64, 20, h, model),
    })),
  ),
);
console.table(
  [1, 5, 10, 15, 20, 25, 30, 35, 40].map((t) => {
    const v = cost(field, t, t),
      full = cost(cap, t, t);
    const match = Array.from({ length: t }, (_, i) => i + 1).find(
      (h) => compared(field, 64, t, h, layers).expected > 1,
    );
    return {
      t,
      mixed: v.all,
      pure: full.all,
      relative: v.all / full.all,
      supportUpgradeCost: v.supports,
      relativeUpgrades: v.towers ? v.supports / v.towers : null,
      minimumLevel: match,
    };
  }),
);
console.log(
  '20 to 21, all others at 20:',
  tower(20),
  tower(21),
  layers(20, six(20)),
  layers(21, six(20)),
  gate(21, six(20)),
);

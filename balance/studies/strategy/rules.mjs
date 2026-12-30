// Shared assumptions and legal footprints for the price-based Vault variant.
import assert from 'node:assert/strict';
import { catalog, production, investment, shops } from '../../baseline/economy.js';
import { readLayouts } from '../../layouts.mjs';
const step = 8 ** 0.2;
const seconds = 16 * 3600;
const base = (k) => production(k, 40).rate;
const weights = [0, 10, 15, 25];
const stages = [-1, 0, 1, 2, 3, 4];
const cap = (t) => seconds * base('tower') * step ** t;
const gain = (n) => 8 ** Math.floor(n / 5) * (1 + (n % 5) / 40);
const unlocked = (k, d, t) =>
  1 + Math.floor(t + Math.log(base('tower') / (base(k) * (1 - d / 100))) / Math.log(step) + 1e-9);
const price = (k, d, n) => seconds * base(k) * (1 - d / 100) * step ** (n - 1);
for (const k of shops)
  for (const d of weights)
    for (const t of stages) {
      const n = unlocked(k, d, t);
      assert.ok(n >= 0 && price(k, d, n) <= cap(t) * (1 + 1e-12) && price(k, d, n + 1) > cap(t));
      assert.equal(unlocked(k, d, t + 5), n + 5);
      assert.equal(gain(n + 5), 8 * gain(n));
      assert.ok(price(k, d, 1) > investment(k, 39, 1, d).cost);
      assert.ok(investment(k, 39, 1, d).cost <= cap(-1));
    }
const factor = base('tower') / production('tower').rate;
const packed = (id, n, kind) => {
  const size = catalog[kind(0, 0)].size;
  const sites = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (!i && !j) continue; // Hall
      const k = kind(i, j);
      assert.equal(catalog[k].size, size);
      sites.push({ kind: k, plot: [22 - (n - i - 0.5) * size, 22 - (n - j - 0.5) * size] });
    }
  return { id, sites };
};
const small = (k, helper, m) => {
  const id = k + '-' + helper + '-' + m,
    sites = [];
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 14; j++) {
      if (!i && !j) continue;
      const dx = i % m,
        dz = j % m;
      if (dx >= m - 2 && dz >= m - 2 && i - dx + m <= 14 && j - dz + m <= 14) {
        if (dx !== m - 1 || dz !== m - 1) continue;
        const h = catalog[helper].size / 2;
        sites.push({ kind: helper, plot: [-20 + 3 * (i - 1) + h, -20 + 3 * (j - 1) + h] });
      } else sites.push({ kind: k, plot: [-18.5 + 3 * i, -18.5 + 3 * j] });
    }
  return { id, sites };
};
const all = readLayouts();
function blend(rows) {
  const sites = all.find((l) => l.id === 'alt-core36').sites.filter((s) => s.plot[1] <= -5 + 15 * (rows - 1));
  const hall = { kind: 'vault', plot: [-20, -20] };
  for (let i = 0; i < 42; i++)
    for (let j = 0; j < 42; j++) {
      const plot = [-20.5 + i, -20.5 + j];
      if (
        [hall, ...sites].every((s) =>
          s.plot.some((v, a) => Math.abs(v - plot[a]) >= (3 + catalog[s.kind].size) / 2),
        )
      )
        sites.push({ kind: 'press', plot });
    }
  return { id: 'blend-' + rows, sites };
}
const layouts = [
  ...[
    'pure-64',
    'suggested',
    'alt-core36',
    'max-64',
    'frontier-40',
    ...Array.from({ length: 9 }, (_, i) => 'frontier-' + (44 + i)),
    'frontier-56',
  ].map((id) => all.find((s) => s.id === id)),
  blend(1),
  blend(2),
  blend(3),
  packed('lemonade', 14, () => 'press'),
  packed('newspaper', 14, () => 'news'),
  packed('lunch-street', 11, (x, y) => ((x + y) % 2 ? 'pizza' : 'coffee')),
  packed('cafes', 11, (x, y) => (x % 3 ? 'coffee' : 'pizza')),
  packed('pizzerias', 11, (x, y) => (x % 3 ? 'pizza' : 'coffee')),
  packed('grocers', 11, () => 'market'),
  ...[4, 7].flatMap((m) => [small('press', 'market', m), small('news', 'tower', m)]),
];
const pct = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
const quantile = (arr, q = 0.5) => [...arr].sort((a, b) => a - b)[Math.floor(arr.length * q)];
const classRank = (counts, trials) =>
  Object.entries(counts)
    .map(([k, v]) => [k, pct(v / trials, 4)])
    .sort((a, b) => b[1] - a[1]);
const seed = (id) => [...id].reduce((x, c) => Math.imul(x ^ c.charCodeAt(0), 16777619), 0x811c9dc5);

// Reject stale comparisons if another search replaces a candidate mid-study.
const inventory = seed(JSON.stringify(layouts));
const model = { gain, unlocked, price, cap, factor };
export {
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
  model,
};

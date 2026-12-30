import { near, readLayouts } from '../../layouts.mjs';
import { randomStream } from '../../rolls.mjs';
import { shops, catalog } from '../../baseline/economy.js';
const rng = randomStream(9307);
const pick = (n) => Math.floor(n * rng());
export const alternatives = [];
const register = (id, sites) => alternatives.push({ id: 'red-' + id, title: id.replaceAll('-', ' '), sites });
const core = readLayouts().find((x) => x.id === 'alt-core36').sites;
function fit(k, x, y) {
  const r = catalog[k].size / 2;
  return { kind: k, plot: [x + r - 22, y + r - 22] };
}
function fill(sites, k) {
  const vault = { kind: 'vault', plot: [-20, -20] },
    w = catalog[k].size;
  for (let y = 0; y <= 44 - w; y++)
    for (let x = 0; x <= 44 - w; x++) {
      const a = fit(k, x, y);
      if (
        [vault, ...sites].every((b) =>
          a.plot.some((v, d) => Math.abs(v - b.plot[d]) >= (w + catalog[b.kind].size) / 2),
        )
      )
        sites.push(a);
    }
  return sites;
}
for (const k of ['press', 'news', 'coffee', 'pizza'])
  for (const strategy of [1, 2, 3, 4]) {
    let j = 0;
    const keep = core.filter((s) => s.kind !== 'tower' || j++ % 4 < strategy);
    register('court-' + strategy + '-' + k, fill(keep, k));
  }
// Place one Tower in each of sixteen 10×10 blocks.
// Also test nine larger 14×14 blocks with room for all six supporting kinds.
for (const n of [3, 4])
  for (const k of ['press', 'coffee', 'news']) {
    let sites = [];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const side = n === 3 ? 14 : 10;
        const v = x * side + (n === 3 ? 2 : 4),
          w = y * side + (n === 3 ? 2 : 4);
        const p =
          n === 3
            ? [
                [0, 0, 'tower'],
                [5, 0, 'factory'],
                [10, 0, 'market'],
                [0, 5, 'coffee'],
                [5, 5, 'pizza'],
                [0, 9, 'news'],
                [5, 9, 'press'],
              ]
            : [
                [0, 0, 'tower'],
                [5, 0, 'factory'],
                [0, 5, y % 2 ? 'coffee' : 'market'],
                [5, 5, x % 2 ? 'pizza' : 'news'],
              ];
        for (const [a, b, kind] of p) {
          const loc = fit(kind, v + a, w + b);
          if (v + a < 4 && w + b < 4) continue;
          sites.push(loc);
        }
      }
    register('hub-' + n + '-' + k, fill(sites, k));
  }
// Static row geometries, optimized by assigning businesses to their own footprint size.
const shapes = [
  [4, 5, 3, 3, 5, 4, 3, 5, 3, 4, 5],
  [4, 5, 3, 5, 4, 5, 3, 5, 4, 3, 3],
  [4, 5, 3, 5, 4, 5, 3, 5, 3, 3, 4],
  [4, 3, 5, 3, 4, 3, 5, 3, 5, 3, 3, 3],
  [4, 5, 4, 3, 5, 5, 4, 5, 5, 4],
  [4, 5, 4, 5, 4, 5, 3, 5, 4, 5],
];
const weights = {
  all: [1.5, 1.4, 0.99, 1.25, 1, 1.3, 1.3],
  lemon: [2.8, 1, 0.9, 1, 1, 1.05, 1.25],
  news: [1.35, 2.3, 0.8, 0.8, 1, 1.2, 1],
  coffee: [1.25, 1.35, 1, 2.5, 1.4, 1, 1],
  pizza: [0.88, 1, 2.5, 1, 1, 1.2, 1.85],
};
function rowPlan(shape, mode, p, b) {
  const w = weights[mode],
    sites = [],
    groups = { 3: [], 4: [], 5: [] };
  let y = 0;
  for (const h of shape) {
    let x = y ? 0 : 4;
    const pattern =
      h === 5
        ? mode === 'lemon'
          ? [5, 3, 3, 5, 5, 3, 3, 5, 5, 4, 3]
          : [5, 5, 5, 5, 4, 5, 5, 5, 5]
        : h === 4
          ? Array.from({ length: y ? 11 : 10 }, () => 4)
          : Array.from({ length: 14 }, () => 3);
    if (h === 3) x = 1;
    for (const size of pattern) {
      const kind =
        size === 3
          ? rng() < 0.68
            ? 'press'
            : 'news'
          : size === 4
            ? shops[2 + pick(3)]
            : rng() < 0.68
              ? 'tower'
              : 'factory';
      groups[size].push(sites.length);
      sites.push(fit(kind, x, y + pick(1 + h - size)));
      x += size;
    }
    if (x > 44) throw Error('x=' + x);
    y += h;
  }
  if (y !== 44) throw Error('y=' + y);
  const adj = sites.map((a) => sites.flatMap((c, i) => (a !== c && near(a, c) ? [i] : [])));
  const n = sites.length,
    kind = sites.map((a) => shops.indexOf(a.kind));
  const mult = Array.from({ length: 128 }, (_, i) => b ** (i.toString(2).split('1').length - 1));

  const coverage = new Float64Array(n),
    lack = new Float64Array(n),
    g = groups[5];
  const towers = [];
  function score() {
    let v = 0;
    towers.length = 0;
    coverage.fill(1);
    lack.fill(1);
    for (const i of g)
      if (kind[i] === 6) {
        let m = 0;
        for (const j of adj[i]) m |= 1 << kind[j];
        const fac = mult[m & 63] - 1;
        v += w[6] * (1 + p * fac);
        towers.push([i, fac]);
      }
    towers.sort((a, b) => b[1] - a[1]);
    for (const [i, fac] of towers) {
      for (const j of adj[i]) {
        coverage[j] += lack[j] * fac * p;
        lack[j] *= 1 - p;
      }
    }
    for (let i = 0; i < n; i++) if (kind[i] !== 6) v += w[kind[i]] * coverage[i];
    return v;
  }
  let value = score(),
    best = value,
    winner = kind.slice();
  const iter = 12000;
  for (let t = 0; t < iter; t++) {
    const i = pick(n),
      k = catalog[sites[i].kind].size,
      group = groups[k];
    const j = rng() < 0.5 ? i : group[pick(group.length)];
    const a = kind[i],
      b = kind[j];
    kind[i] = j === i ? (k === 3 ? 1 - a : k === 4 ? 2 + ((a - 1 + pick(2)) % 3) : 11 - a) : b;
    if (j !== i) kind[j] = a;
    if (kind[i] === a) continue;
    const next = score();
    if (next >= value || rng() < Math.exp((next - value) / (4 * Math.exp((-5 * t) / iter)))) {
      value = next;
      if (next > best) {
        winner = kind.slice();
        best = next;
      }
    } else {
      kind[i] = a;
      kind[j] = b;
    }
  }
  return sites.map((s, i) => ({ ...s, kind: shops[winner[i]] }));
}
for (const [j, shape] of shapes.entries())
  for (const mode of Object.keys(weights))
    for (const [p, b] of [
      [0.4, 1.5],
      [1, 1.31],
    ]) {
      const sites = rowPlan(shape, mode, p, b);
      register('row-' + j + '-' + mode + '-' + Math.round(p * 100), sites);
    }
if (import.meta.main) console.log(alternatives.length + ' candidate plans');

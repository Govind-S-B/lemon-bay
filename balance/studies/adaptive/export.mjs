import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { catalog, shops, newCompany, act } from '../../baseline/economy.js';
import { COMBO_RANGE } from '../../baseline/combos.js';

const alternate = process.argv.includes('--alternate');
const layouts = [];
const packs = alternate
  ? [
      [65, 1.38, [48, 50, 51, 52, 53, 54, 55, 56, 57, 58, 64]],
      [100, 1.31, [44, 46, 48, 50, 52, 54, 64]],
    ]
  : [[40, 1.5, [52, 54, 56, 57, 58, 59, 60, 61, 62, 63, 64]]];
for (const [q, b, counts] of packs)
  for (const n of counts) {
    const saved = readFileSync(new URL(`${process.argv[2]}/${q}-${n}.txt`, import.meta.url), 'utf8')
      .trim()
      .split('\n');
    const [requested, , count] = saved.shift().split(' ').map(Number);
    assert.equal(n, requested);
    const sites = saved.map((line) => {
      const [k, x, z] = line.split(' ').map(Number);
      const kind = shops[k];
      const h = -22 + catalog[kind].size / 2;
      return { kind, plot: [x + h, z + h] };
    });
    assert.equal(sites.length, count);
    const near = (a, b) => {
      const h = (catalog[a.kind].size + catalog[b.kind].size) / 2;
      return Math.hypot(...a.plot.map((x, i) => Math.max(0, Math.abs(x - b.plot[i]) - h))) <= COMBO_RANGE;
    };
    const value = new Map();
    const histogram = Array(7).fill(0);
    for (const a of sites) {
      if (a.kind !== 'tower') continue;
      const types = sites.filter((b) => b.kind !== 'tower' && near(a, b)).map((b) => b.kind);
      const d = new Set(types).size;
      histogram[d]++;
      const miss = types.reduce((m, t) => m * (t === 'pizza' ? 0.65 : t === 'coffee' ? 0.75 : 1), 1);
      value.set(a, (1 + (q / 100) * (b ** d - 1)) * (1.25 - 0.25 * miss));
    }
    assert.equal(n, value.size);
    // Make the free stand the one with the most useful Tower coverage.
    for (const a of sites)
      if (a.kind === 'press')
        value.set(
          a,
          sites.reduce((v, t) => v + (t.kind === 'tower' && near(a, t) ? value.get(t) : 0), 0),
        );
    sites.sort(
      (a, b) => shops.indexOf(a.kind) - shops.indexOf(b.kind) || (value.get(b) || 0) - (value.get(a) || 0),
    );
    assert.equal(sites[0].kind, 'press');
    const s = newCompany(0);
    s.coins = 1e15;
    assert(act(s, 'place', 'vault', [-20, -20]));
    for (const a of sites) assert(act(s, 'build', a.kind, a.plot, { random: () => 0.99 }));
    console.log(n, histogram.join('/'));
    layouts.push({
      id: alternate ? 'adaptive-q' + q + '-' + n : n === 64 ? 'adaptive-max-64' : 'adaptive-' + n,
      title: n + ' Towers with clustered support',
      sites,
    });
  }
const out = new URL(alternate ? 'policy-layouts.json' : 'layouts.json', import.meta.url);
if (process.env.CHECK) {
  const prior = JSON.parse(readFileSync(out));
  assert.equal(prior.length, layouts.length);
  layouts.forEach((l, i) => assert(JSON.stringify(l) === JSON.stringify(prior[i]), l.id));
} else writeFileSync(out, '[\n' + layouts.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n');
